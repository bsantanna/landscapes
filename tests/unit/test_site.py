"""The website is served with search-engine-correct statuses next to the API."""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from landscapes.site import mount_site, public_site_mount

HTML = {"accept": "text/html"}


@pytest.fixture
def client(tmp_path):
    for page, text in {
        "index.html": "home",
        "404.html": "not found",
        "guide/tutorial/index.html": "tutorial",
        "de/404.html": "nicht gefunden",
        "de/guide/tutorial/index.html": "Tutorial (de)",
        "main-ABCD1234.js": "",
        "worlds/w1/poster.webp": "image",
        "worlds/w1/world.json": "{}",
        "worlds/w1/world/index.html": "live world",
    }.items():
        (tmp_path / page).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / page).write_text(text)
    app = FastAPI()  # with FastAPI's own /docs, like create_app()
    mount_site(app, str(tmp_path))
    return TestClient(app, follow_redirects=False)


def test_pages_are_served_and_revalidated(client):
    response = client.get("/de/guide/tutorial/", headers=HTML)
    assert response.status_code == 200
    assert response.text == "Tutorial (de)"
    assert response.headers["cache-control"] == "no-cache"


def test_page_urls_redirect_permanently_to_their_trailing_slash(client):
    response = client.get("/guide/tutorial", headers=HTML)
    assert response.status_code == 301
    assert response.headers["location"].endswith("/guide/tutorial/")


def test_missing_pages_get_a_404_in_their_language(client):
    response = client.get("/de/nope/", headers=HTML)
    assert response.status_code == 404
    assert response.text == "nicht gefunden"
    english = client.get("/nope/", headers=HTML)
    assert english.status_code == 404
    assert english.text == "not found"


def test_api_clients_get_json_404s(client):
    response = client.get("/nope", headers={"accept": "application/json"})
    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}


def test_hashed_build_files_are_cached_for_a_year(client):
    response = client.get("/main-ABCD1234.js")
    assert response.headers["cache-control"] == "public, max-age=31536000, immutable"


def test_other_static_assets_are_cached_for_a_day(client):
    for path in ["/worlds/w1/poster.webp", "/worlds/w1/world.json"]:
        response = client.get(path)
        assert response.status_code == 200, path
        assert response.headers["cache-control"] == "public, max-age=86400", path


def test_html_pages_are_never_cached_for_a_day(client):
    for path in ["/", "/worlds/w1/world/", "/worlds/w1/world/index.html"]:
        response = client.get(path, headers=HTML)
        assert response.status_code == 200, path
        assert response.headers["cache-control"] == "no-cache", path


def test_redirects_and_not_found_pages_are_not_cached(client):
    assert (
        client.get("/guide/tutorial", headers=HTML).headers["cache-control"]
        == "no-cache"
    )
    assert client.get("/nope/", headers=HTML).headers["cache-control"] == "no-cache"


def test_api_routes_take_precedence(client):
    response = client.get("/docs", headers=HTML)
    assert response.status_code == 200
    assert "swagger" in response.text.lower()


def test_without_a_build_nothing_is_mounted(tmp_path):
    app = FastAPI()
    mount_site(app, str(tmp_path / "missing"))
    assert all(getattr(route, "name", None) != "site" for route in app.routes)


def test_pages_are_public_while_the_api_still_needs_a_token(tmp_path, monkeypatch):
    from fastapi_keycloak_middleware import (
        KeycloakConfiguration,
        setup_keycloak_middleware,
    )
    from fastapi_keycloak_middleware.keycloak_backend import KeycloakBackend

    # The real middleware, minus fetching the realm's signing key from Keycloak.
    monkeypatch.setattr(KeycloakBackend, "_get_public_key", lambda self: None)
    for page in ["index.html", "guide/tutorial/index.html", "main-ABCD1234.js"]:
        (tmp_path / page).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / page).write_text("page")
    app = FastAPI()
    app.get("/agents/list")(lambda: [])
    site = public_site_mount(str(tmp_path))
    setup_keycloak_middleware(
        app,
        keycloak_configuration=KeycloakConfiguration(
            url="http://keycloak", realm="r", client_id="c", client_secret="s"
        ),
        exclude_patterns=site.auth_exclude_patterns,
    )
    mount_site(app, str(tmp_path))
    client = TestClient(app, follow_redirects=False)

    for path in ["/", "/guide/tutorial/", "/main-ABCD1234.js"]:
        assert client.get(path, headers=HTML).status_code == 200, path
    for path in ["/agents/list", "/docs", "/guide-not-a-page"]:
        assert client.get(path, headers=HTML).status_code == 401, path


def test_without_a_build_no_path_is_public(tmp_path):
    assert public_site_mount(str(tmp_path / "missing")).auth_exclude_patterns == []
