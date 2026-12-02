import os

from agent_lab import create_app

from landscapes.core.container import Container
from landscapes.site import mount_site, public_site_mount

# The website's build (frontend/): set by the image, as a Vault-loaded config can't carry it.
site_directory = os.getenv("SITE_DIRECTORY", "frontend/dist/frontend/browser")

# An explicit scan_packages list replaces agent_lab's DEFAULT_SCAN_PACKAGES:
# only this project's agents, MCP tools, and prompts are discovered — none of
# the framework's built-in examples. Add "agent_lab.services.agent_types" or
# "agent_lab.interface.mcp" here if you want the built-ins back.
app = create_app(
    container=Container(),
    scan_packages=[
        "landscapes.agents",
        "landscapes.mcp",
    ],
    extra_routers=[public_site_mount(site_directory)],
)

# The website (frontend/), after the API routes so that they take precedence.
mount_site(app, site_directory)
