"""Fretlab – serves the guitar scale trainer web app.

Run with:  uv run main.py            (http://localhost:8000)
Phone on the same Wi-Fi:  uv run main.py --host 0.0.0.0
"""

import argparse
from pathlib import Path

import uvicorn
from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles

STATIC_DIR = Path(__file__).parent / "static"

app = FastAPI(title="Fretlab", docs_url=None, redoc_url=None)


@app.middleware("http")
async def revalidate_static(request: Request, call_next):
    """Make browsers check for updated files on every load.

    Without a Cache-Control header browsers may reuse stale JS/CSS for a while,
    so a new version of the app could half-load. Unchanged files still come back
    as a cheap 304 thanks to the ETag StaticFiles sends.
    """
    response = await call_next(request)
    response.headers.setdefault("Cache-Control", "no-cache")
    return response


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}


# Mounted last so API routes above take precedence; html=True serves index.html at "/".
app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")


def main() -> None:
    parser = argparse.ArgumentParser(description="Serve the Fretlab guitar scale trainer.")
    parser.add_argument("--host", default="127.0.0.1", help="use 0.0.0.0 to reach it from your phone")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--reload", action="store_true", help="auto-reload on code changes")
    args = parser.parse_args()
    uvicorn.run("main:app", host=args.host, port=args.port, reload=args.reload)


if __name__ == "__main__":
    main()
