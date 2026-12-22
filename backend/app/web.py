"""Serves the built website (frontend/dist) from the API process, so one server is enough for a deployment.
During development Vite serves the pages instead."""
import gzip
from functools import lru_cache
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, Response

DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
TEXT = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json"}
OTHER = {".glb": "model/gltf-binary", ".webp": "image/webp", ".woff2": "font/woff2", ".mp4": "video/mp4"}
PAGE = {
    "Content-Security-Policy": "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; "
                               "img-src 'self' data: blob: https://tile.openstreetmap.org; media-src 'self' blob:; connect-src 'self' blob: data: ws: wss:; "
                               "worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
    "Permissions-Policy": "camera=(self), microphone=(self), geolocation=(self), screen-wake-lock=(self)",
    "Referrer-Policy": "strict-origin-when-cross-origin",  # OpenStreetMap refuses map tiles without a referrer
}


@lru_cache(maxsize=256)
def packed(path: str, _mtime: float) -> bytes:
    return gzip.compress(Path(path).read_bytes(), 8)


def mount(app: FastAPI):
    if not (DIST / "index.html").is_file():
        return

    @app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def site(path: str, request: Request):
        if path == "api" or path.startswith("api/"):
            raise HTTPException(404, "Not found")
        f = (DIST / path).resolve()
        if not f.is_relative_to(DIST):
            raise HTTPException(404, "Not found")
        if not f.is_file():
            if Path(path).suffix:
                raise HTTPException(404, "Not found")
            f = DIST / "index.html"
        keep = "public, max-age=31536000, immutable" if f.parent.name == "assets" else "no-cache" if f.suffix == ".html" or f.name == "sw.js" else "public, max-age=3600"
        h = {"Cache-Control": keep, **(PAGE if f.suffix == ".html" else {})}
        kind = TEXT.get(f.suffix)
        if kind and "gzip" in request.headers.get("accept-encoding", ""):
            return Response(packed(str(f), f.stat().st_mtime), media_type=kind, headers={**h, "Content-Encoding": "gzip", "Vary": "Accept-Encoding"})
        return FileResponse(f, media_type=kind or OTHER.get(f.suffix), headers=h)
