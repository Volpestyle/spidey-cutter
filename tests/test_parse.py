"""Tests for _parse_vision_response() and normalize_vision_result()."""

import pytest

from spidey_cutter import _parse_vision_response, normalize_vision_result


# ── _parse_vision_response ──────────────────────────────────────────────


def test_parse_valid_json():
    result = _parse_vision_response('{"score": 8, "type": "kill", "reason": "got em"}')
    assert result == {"score": 8, "type": "kill", "reason": "got em"}


def test_parse_markdown_fenced_json():
    text = '```json\n{"score": 5, "type": "clutch", "reason": "low hp"}\n```'
    result = _parse_vision_response(text)
    assert result["score"] == 5
    assert result["type"] == "clutch"


def test_parse_invalid_json_raises():
    with pytest.raises(Exception):
        _parse_vision_response("not json at all")


def test_parse_whitespace_padded():
    result = _parse_vision_response('  \n{"score": 3, "type": "nothing", "reason": "idle"}\n  ')
    assert result["score"] == 3


# ── normalize_vision_result ─────────────────────────────────────────────


def test_normalize_valid():
    result = normalize_vision_result({"score": 7, "type": "action", "reason": "mid-air attack"})
    assert result == {"score": 7.0, "type": "action", "reason": "mid-air attack"}


def test_normalize_clamps_high_score():
    result = normalize_vision_result({"score": 15})
    assert result["score"] == 10.0


def test_normalize_clamps_negative_score():
    result = normalize_vision_result({"score": -3})
    assert result["score"] == 0.0


def test_normalize_missing_fields():
    result = normalize_vision_result({})
    assert result["score"] == 0.0
    assert result["type"] == "nothing"
    assert result["reason"] == "n/a"


def test_normalize_non_dict_input():
    result = normalize_vision_result("garbage")
    assert result["score"] == 0.0
    assert result["type"] == "nothing"


def test_normalize_string_score():
    result = normalize_vision_result({"score": "8", "type": "kill", "reason": "elim"})
    assert result["score"] == 8.0


def test_normalize_unparseable_score():
    result = normalize_vision_result({"score": "abc"})
    assert result["score"] == 0.0


def test_normalize_none_type():
    result = normalize_vision_result({"score": 5, "type": None, "reason": None})
    assert result["type"] == "nothing"
    assert result["reason"] == "n/a"
