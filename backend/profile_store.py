from pathlib import Path

from pydantic import ValidationError

from models import Candidate

DEFAULT_PROFILE_PATH = Path(__file__).resolve().parent / "data" / "profile.json"


class ProfileError(Exception):
    """Raised when the candidate profile file is missing or invalid."""


def load_profile(path: Path) -> Candidate:
    try:
        raw = Path(path).read_text(encoding="utf-8")
    except OSError as exc:
        raise ProfileError(f"cannot read profile file {path}: {exc}") from exc
    try:
        return Candidate.model_validate_json(raw)
    except ValidationError as exc:
        details = "; ".join(
            f"{'.'.join(str(part) for part in err['loc']) or '<root>'}: {err['msg']}"
            for err in exc.errors()
        )
        raise ProfileError(f"invalid profile {path}: {details}") from exc
