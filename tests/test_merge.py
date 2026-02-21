"""Tests for merge_timestamps()."""

from spidey_cutter import merge_timestamps


def test_empty_list():
    assert merge_timestamps([], gap=45, padding=15, duration=600) == []


def test_single_timestamp():
    result = merge_timestamps([100.0], gap=45, padding=15, duration=600)
    assert result == [(85.0, 115.0)]


def test_two_timestamps_within_gap_merge():
    result = merge_timestamps([100.0, 130.0], gap=45, padding=15, duration=600)
    # 100-130 gap is 30s < 45s → single cluster, padded to (85, 145)
    assert result == [(85.0, 145.0)]


def test_two_timestamps_beyond_gap_stay_separate():
    result = merge_timestamps([100.0, 200.0], gap=45, padding=15, duration=600)
    # 100 and 200 gap is 100s > 45s → two clusters
    assert result == [(85.0, 115.0), (185.0, 215.0)]


def test_padding_clamped_to_zero():
    result = merge_timestamps([5.0], gap=45, padding=15, duration=600)
    assert result[0][0] == 0.0


def test_padding_clamped_to_duration():
    result = merge_timestamps([595.0], gap=45, padding=15, duration=600)
    assert result[0][1] == 600.0


def test_overlapping_padded_regions_merge():
    # Two clusters that don't merge by gap but their padded regions overlap
    # [50, 70] with gap=10 → two clusters, padding=20 → (30,90) and (50,90) → merged
    result = merge_timestamps([50.0, 70.0], gap=10, padding=20, duration=200)
    assert result == [(30.0, 90.0)]


def test_unsorted_input():
    result = merge_timestamps([200.0, 100.0], gap=45, padding=15, duration=600)
    assert result == [(85.0, 115.0), (185.0, 215.0)]


def test_duplicate_timestamps():
    result = merge_timestamps([100.0, 100.0, 100.0], gap=45, padding=15, duration=600)
    assert result == [(85.0, 115.0)]
