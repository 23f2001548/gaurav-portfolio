import json
from pathlib import Path

import pytest

from profile_store import ProfileError, load_profile

PROFILE_PATH = Path(__file__).resolve().parents[1] / "data" / "profile.json"


def test_loads_real_profile():
    c = load_profile(PROFILE_PATH)
    assert c.name == "Gaurav Jha"
    assert c.education[0].cgpa is None
    assert "CGPA" in c.not_provided
    assert c.experience == []
    assert "work experience" in c.not_provided


def test_invalid_profile_raises_profile_error(tmp_path):
    bad = tmp_path / "p.json"
    bad.write_text('{"name": "X"}')
    with pytest.raises(ProfileError):
        load_profile(bad)


def test_profile_dump_is_parseable():
    dumped = load_profile(PROFILE_PATH).model_dump_json()
    assert json.loads(dumped)["links"]["linkedin"].startswith("https://")
