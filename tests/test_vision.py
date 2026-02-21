"""Tests for vision analysis functions with mocked API clients."""

import os
import tempfile
from unittest.mock import MagicMock, patch

import pytest

from spidey_cutter import (
    analyze_frame_claude,
    analyze_frame_gemini,
    analyze_frame_ollama,
    _safe_analyze_frame,
)


@pytest.fixture
def fake_frame(tmp_path):
    """Create a minimal fake JPEG file."""
    p = tmp_path / "frame.jpg"
    p.write_bytes(b"\xff\xd8\xff\xe0" + b"\x00" * 100)  # minimal JPEG header
    return str(p)


# ── _safe_analyze_frame ─────────────────────────────────────────────────


def test_safe_analyze_success():
    fn = MagicMock(return_value={"score": 8, "type": "kill", "reason": "elim"})
    result = _safe_analyze_frame(fn, "arg1")
    assert result["score"] == 8
    fn.assert_called_once_with("arg1")


def test_safe_analyze_retries_once_then_succeeds():
    fn = MagicMock(side_effect=[ConnectionError("timeout"), {"score": 5, "type": "action", "reason": "ok"}])
    with patch("spidey_cutter._time.sleep"):
        result = _safe_analyze_frame(fn, "arg1", retries=1)
    assert result["score"] == 5
    assert fn.call_count == 2


def test_safe_analyze_exhausts_retries():
    fn = MagicMock(side_effect=ConnectionError("down"))
    with patch("spidey_cutter._time.sleep"):
        result = _safe_analyze_frame(fn, "arg1", retries=1)
    assert result["type"] == "error"
    assert "ConnectionError" in result["reason"]


# ── analyze_frame_claude ────────────────────────────────────────────────


def test_claude_success(fake_frame):
    mock_client = MagicMock()
    mock_client.messages.create.return_value.content = [
        MagicMock(text='{"score": 9, "type": "kill", "reason": "elimination marker"}')
    ]
    result = analyze_frame_claude(mock_client, fake_frame)
    assert result["score"] == 9
    assert result["type"] == "kill"


def test_claude_api_error_returns_fallback(fake_frame):
    mock_client = MagicMock()
    mock_client.messages.create.side_effect = RuntimeError("auth failed")
    with patch("spidey_cutter._time.sleep"):
        result = analyze_frame_claude(mock_client, fake_frame)
    assert result["type"] == "error"
    assert "RuntimeError" in result["reason"]


# ── analyze_frame_gemini ────────────────────────────────────────────────


def test_gemini_success(fake_frame):
    mock_client = MagicMock()
    mock_client.models.generate_content.return_value.text = \
        '{"score": 7, "type": "action", "reason": "mid-air"}'
    with patch.dict("sys.modules", {"google.genai": MagicMock(), "google.genai.types": MagicMock()}):
        result = analyze_frame_gemini(mock_client, fake_frame)
    assert result["score"] == 7


def test_gemini_api_error_returns_fallback(fake_frame):
    mock_client = MagicMock()
    mock_client.models.generate_content.side_effect = ConnectionError("rate limited")
    with patch("spidey_cutter._time.sleep"):
        with patch.dict("sys.modules", {"google.genai": MagicMock(), "google.genai.types": MagicMock()}):
            result = analyze_frame_gemini(mock_client, fake_frame)
    assert result["type"] == "error"


# ── analyze_frame_ollama ────────────────────────────────────────────────


def test_ollama_success(fake_frame):
    mock_ollama = MagicMock()
    mock_ollama.chat.return_value = {
        "message": {"content": '{"score": 6, "type": "clutch", "reason": "low hp"}'}
    }
    with patch.dict("sys.modules", {"ollama": mock_ollama}):
        result = analyze_frame_ollama("qwen2.5vl:7b", fake_frame)
    assert result["score"] == 6


def test_ollama_api_error_returns_fallback(fake_frame):
    mock_ollama = MagicMock()
    mock_ollama.chat.side_effect = ConnectionError("ollama not running")
    with patch("spidey_cutter._time.sleep"):
        with patch.dict("sys.modules", {"ollama": mock_ollama}):
            result = analyze_frame_ollama("qwen2.5vl:7b", fake_frame)
    assert result["type"] == "error"


def test_file_not_found():
    """Graceful fallback when frame file doesn't exist."""
    mock_client = MagicMock()
    with patch("spidey_cutter._time.sleep"):
        result = analyze_frame_claude(mock_client, "/nonexistent/frame.jpg")
    assert result["type"] == "error"
    assert "FileNotFoundError" in result["reason"] or "No such file" in result["reason"]
