"""Tests for FastAPI API endpoints."""

from unittest.mock import patch, MagicMock
from pathlib import Path

import pytest


@pytest.fixture
def client(tmp_path, monkeypatch):
    """Create a FastAPI test client with mocked config paths."""
    # Patch config paths before importing anything from backend
    clips = tmp_path / "clips"
    clips.mkdir()
    output = clips / "auto-highlights"
    output.mkdir()
    meta = clips / ".spidey"
    meta.mkdir()
    remux = meta / "remux-cache"
    remux.mkdir()
    thumb = meta / "thumbnails"
    thumb.mkdir()

    monkeypatch.setattr("backend.config.CLIPS_DIR", clips)
    monkeypatch.setattr("backend.config.OUTPUT_DIR", output)
    monkeypatch.setattr("backend.config.SPIDEY_META_DIR", meta)
    monkeypatch.setattr("backend.config.REMUX_CACHE_DIR", remux)
    monkeypatch.setattr("backend.config.THUMB_CACHE_DIR", thumb)

    from fastapi.testclient import TestClient
    from backend.main import app
    return TestClient(app)


def test_health(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_models(client):
    resp = client.get("/api/models")
    assert resp.status_code == 200
    data = resp.json()
    assert "ollama-7b" in data
    assert "gemini" in data
    assert "claude" in data
    assert data["ollama-7b"]["type"] == "ollama"
    assert data["claude"]["type"] == "cloud"


def test_cancel_nonexistent_job(client):
    resp = client.delete("/api/analysis/nonexistent")
    assert resp.status_code == 400


def test_list_videos_empty(client, tmp_path, monkeypatch):
    """With an empty CLIPS_DIR, videos list should be empty."""
    resp = client.get("/api/videos")
    assert resp.status_code == 200
    assert resp.json() == []


def test_list_videos_with_files(client, tmp_path, monkeypatch):
    """With MKV files in CLIPS_DIR, they should appear in the list."""
    clips = tmp_path / "clips"
    # Create a fake MKV file
    mkv = clips / "test-game.mkv"
    mkv.write_bytes(b"\x1a\x45\xdf\xa3" + b"\x00" * 100)

    monkeypatch.setattr("backend.services.video_service.CLIPS_DIR", clips)

    resp = client.get("/api/videos")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["filename"] == "test-game.mkv"


def test_get_highlights_empty(client, monkeypatch):
    """No saved highlights should return empty list."""
    monkeypatch.setattr(
        "backend.services.analysis_service.load_highlights",
        lambda vid: None,
    )
    resp = client.get("/api/videos/fakeid/highlights")
    assert resp.status_code == 200
    assert resp.json() == {"highlights": []}


def test_list_clips_empty(client, monkeypatch):
    """With no clips, should return empty list."""
    monkeypatch.setattr(
        "backend.services.clip_service.list_clips",
        lambda: [],
    )
    resp = client.get("/api/clips")
    assert resp.status_code == 200
    assert resp.json() == []
