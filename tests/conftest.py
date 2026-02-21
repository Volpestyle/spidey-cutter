"""Shared fixtures for the test suite."""

import struct
import tempfile
import wave
from pathlib import Path
from unittest.mock import patch

import pytest


@pytest.fixture
def tmp_dir(tmp_path):
    """Provide a temporary directory as a Path object."""
    return tmp_path


@pytest.fixture
def mock_config(tmp_path, monkeypatch):
    """Monkeypatch spidey_cutter paths so tests never touch real files."""
    clips = tmp_path / "clips"
    clips.mkdir()
    output = clips / "auto-highlights"
    output.mkdir()

    monkeypatch.setattr("spidey_cutter.CLIPS_DIR", str(clips))
    monkeypatch.setattr("spidey_cutter.OUTPUT_DIR", str(output))
    monkeypatch.setattr("spidey_cutter.FFMPEG", "ffmpeg")
    monkeypatch.setattr("spidey_cutter.FFPROBE", "ffprobe")

    return {"clips": clips, "output": output}


def make_wav(path: Path, samples: list[int], sample_rate: int = 8000):
    """Create a minimal 16-bit mono WAV file from a list of sample values."""
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(struct.pack(f"{len(samples)}h", *samples))
