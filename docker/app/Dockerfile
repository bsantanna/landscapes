# The website: static output only, so it is built once on the build machine's own platform.
FROM --platform=$BUILDPLATFORM node:22-slim@sha256:4b150b48b4116e2a22f2c39cc27025fbf4f153e2078fd3b14d159fdb5c7279da AS site
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json /frontend/
RUN npx -y npm@11.21.1 ci --no-audit --no-fund
COPY frontend /frontend
RUN npm run build:site

FROM python:3.12-slim@sha256:b18b261e1b4974b4f321451ad5251ded85abb22c2b8b262da527dda1d031ab30

ENV SERVICE_NAME="Landscapes"
ENV SERVICE_VERSION=1.1.0
ENV PYTHONUNBUFFERED=1
ENV HOST=0.0.0.0
ENV PORT=8000
ENV WORKERS=1

WORKDIR /app

# If you add a WebAgentBase-derived agent (web crawling / voice transcription),
# add the ffmpeg static-binary COPY layer back — see agent-lab's own Dockerfile.
COPY pyproject.toml uv.lock /app/
RUN --mount=from=ghcr.io/astral-sh/uv:0.13.1@sha256:4a1f3666816dafadd20ceb71eac9a7d56d7ef30279f7d64048519ab901ada336,source=/uv,target=/bin/uv \
    uv sync --no-build --frozen --no-dev --no-install-project \
    && rm -rf /tmp/* /var/tmp/* \
    && groupadd -r app && useradd -r -g app -d /app app \
    && chown -R app:app /app

USER app
COPY landscapes /app/landscapes/
COPY config-docker.yml /app/
COPY --from=site /frontend/dist/frontend/browser /app/site/
ENV SITE_DIRECTORY=/app/site

CMD ["/bin/bash", "-c", "/app/.venv/bin/python -m uvicorn landscapes.main:app --host ${HOST} --port ${PORT} --workers ${WORKERS} --proxy-headers --forwarded-allow-ips \"${FORWARDED_ALLOW_IPS:-127.0.0.1}\""]
