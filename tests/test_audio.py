"""Tests for find_hype_moments() with synthetic audio data."""

import struct
import wave
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

from tests.conftest import make_wav


def test_find_hype_moments_detects_loud_sections(tmp_path, monkeypatch):
    """Create a WAV with quiet and loud sections, verify loud ones are detected."""
    from spidey_cutter import find_hype_moments

    sample_rate = 8000
    quiet_val = 100       # very quiet
    loud_val = 10000      # very loud

    # 10 seconds of quiet, 5 seconds of loud, 10 seconds of quiet
    samples = (
        [quiet_val] * (sample_rate * 10) +
        [loud_val] * (sample_rate * 5) +
        [quiet_val] * (sample_rate * 10)
    )

    wav_path = tmp_path / "test.wav"
    make_wav(wav_path, samples, sample_rate)

    # Mock ffmpeg extraction to just copy our pre-made WAV
    def mock_run(cmd):
        """Instead of running ffmpeg, copy our test WAV to the output path."""
        # The last argument to ffmpeg is the output path
        out_path = cmd[-1]
        import shutil
        shutil.copy(str(wav_path), out_path)
        result = MagicMock()
        result.returncode = 0
        return result

    monkeypatch.setattr("spidey_cutter.run", mock_run)

    hits = find_hype_moments("dummy_video.mkv")

    # The loud section is at seconds 10-14, so we expect at least one hit in that range
    assert len(hits) > 0
    assert any(9 <= t <= 15 for t in hits), f"Expected hit near second 10-14, got {hits}"


def test_find_hype_moments_empty_audio(tmp_path, monkeypatch):
    """When ffmpeg fails, should return empty list."""
    def mock_run(cmd):
        result = MagicMock()
        result.returncode = 1
        return result

    monkeypatch.setattr("spidey_cutter.run", mock_run)
    from spidey_cutter import find_hype_moments

    hits = find_hype_moments("dummy.mkv")
    assert hits == []


def test_find_hype_moments_all_quiet(tmp_path, monkeypatch):
    """Uniform quiet audio should produce no hype moments."""
    from spidey_cutter import find_hype_moments

    sample_rate = 8000
    # 10 seconds of uniform quiet
    samples = [100] * (sample_rate * 10)

    wav_path = tmp_path / "quiet.wav"
    make_wav(wav_path, samples, sample_rate)

    def mock_run(cmd):
        out_path = cmd[-1]
        import shutil
        shutil.copy(str(wav_path), out_path)
        result = MagicMock()
        result.returncode = 0
        return result

    monkeypatch.setattr("spidey_cutter.run", mock_run)

    hits = find_hype_moments("dummy.mkv")
    assert hits == []


def test_find_hype_moments_progress_callback(tmp_path, monkeypatch):
    """Verify on_progress is called during audio analysis."""
    from spidey_cutter import find_hype_moments

    sample_rate = 8000
    samples = [100] * (sample_rate * 60)  # 60 seconds to trigger progress callbacks

    wav_path = tmp_path / "long.wav"
    make_wav(wav_path, samples, sample_rate)

    def mock_run(cmd):
        out_path = cmd[-1]
        import shutil
        shutil.copy(str(wav_path), out_path)
        result = MagicMock()
        result.returncode = 0
        return result

    monkeypatch.setattr("spidey_cutter.run", mock_run)

    progress_calls = []
    def on_progress(phase, current, total, detail):
        progress_calls.append((phase, current, total, detail))

    find_hype_moments("dummy.mkv", on_progress=on_progress)
    # Should have at least one progress call (the final one + periodic ones)
    assert len(progress_calls) >= 1
    assert all(call[0] == "audio" for call in progress_calls)
