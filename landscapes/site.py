"""Serves the website (the static build of frontend/) from the app.

Mounted at "/" after create_app(), so the API (including FastAPI's own /docs) takes
precedence. Unlike agent_lab's optional SPA fallback, missing pages get a real 404 status,
with the not-found page in the visitor's language, so search engines never index them.
"""

import logging
import os
import re
from pathlib import Path

from agent_lab import RouterMount
from fastapi import APIRouter, FastAPI
from starlette.exceptions import HTTPException
from starlette.responses import FileResponse, RedirectResponse, Response
from starlette.staticfiles import StaticFiles
from starlette.types import Scope

logger = logging.getLogger(__name__)

# Build output whose file name changes with its content: cacheable for a year.
HASHED = re.compile(
    r"(^|/)(chunk|main|polyfills|styles)-\w{8}\.(js|css)$|^media/.+-[A-Z0-9]{8}\.\w+$"
)


class SiteFiles(StaticFiles):
    def __init__(self, directory: Path):
        super().__init__(directory=directory, html=True)
        # Locales with their own not-found page (<locale>/404.html); English is at the root.
        self.locales = {page.parent.name for page in directory.glob("*/404.html")}

    async def get_response(self, path: str, scope: Scope) -> Response:
        response = await super().get_response(path, scope)
        if isinstance(response, RedirectResponse):
            # "/guide/tutorial" -> "/guide/tutorial/": permanent, as page URLs end with "/".
            response.status_code = 301
        elif response.status_code == 404:
            accept = dict(scope["headers"]).get(b"accept", b"").decode()
            if "text/html" not in accept:
                # API clients get the usual JSON error, not a web page.
                raise HTTPException(status_code=404)
            locale = path.split("/", 1)[0]
            if locale in self.locales:
                response = FileResponse(
                    os.path.join(self.directory, locale, "404.html"), status_code=404
                )
        response.headers["Cache-Control"] = cache_control(path, response)
        return response


def cache_control(path: str, response: Response) -> str:
    if HASHED.search(path):
        return "public, max-age=31536000, immutable"
    html = response.headers.get("content-type", "").startswith("text/html")
    if response.status_code < 300 and not html:
        # Images, videos, world.json: cached for a day to save bandwidth.
        return "public, max-age=86400"
    # Pages revalidate on every visit, so a deploy never leaves them pointing at
    # build files it removed; redirects and errors are not kept either.
    return "no-cache"


def public_site_mount(directory: str) -> RouterMount:
    """Lets visitors reach the site's pages without a token, for create_app(extra_routers=).

    The router is empty: the mount only adds the build's top-level entries to the auth
    exclude list (create_app's hook for it), so every other path, the API's included,
    still needs one.
    """
    path = Path(directory)
    if not (path / "index.html").is_file():
        return RouterMount(APIRouter(), "", ["site"])
    # Anchored at both ends, so they hold whether the middleware matches a pattern
    # against the start of the path or against all of it (fastapi-keycloak-middleware 2).
    patterns = ["/$"] + [
        f"/{re.escape(entry.name)}" + ("(/.*)?$" if entry.is_dir() else "$")
        for entry in path.iterdir()
    ]
    return RouterMount(APIRouter(), "", ["site"], auth_exclude_patterns=patterns)


def mount_site(app: FastAPI, directory: str | None) -> None:
    """Serves the built site from `directory` at "/", if configured and built."""
    if not directory:
        return
    path = Path(directory)
    if not (path / "index.html").is_file():
        logger.warning(
            "Website not served: no build found in %s (run `npm run build:site` in frontend/)",
            path,
        )
        return
    app.mount("/", SiteFiles(path), name="site")
