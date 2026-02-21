"""FastAPI app — Spidey Cutter Web UI backend."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from backend.routers import videos, analysis, clips

app = FastAPI(title="Spidey Cutter", version="1.0.0")

# CORS for Vite dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(videos.router)
app.include_router(analysis.router)
app.include_router(clips.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
