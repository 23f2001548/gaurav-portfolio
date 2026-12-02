"""Runtime configuration. Plain Pydantic model (no pydantic-settings dependency):
defaults are read from the environment when a Settings is constructed, and any
field can be overridden by keyword so tests never need to touch os.environ."""
import os
from pathlib import Path

from pydantic import BaseModel, Field, SecretStr, field_validator

from profile_store import DEFAULT_PROFILE_PATH

DEFAULT_MODEL = "openai/gpt-oss-20b"
DEFAULT_ORIGINS = "https://gauravjha.tech,https://www.gauravjha.tech,http://localhost:5173"


def _origins_from_env() -> list[str]:
    raw = os.environ.get("ALLOWED_ORIGINS", DEFAULT_ORIGINS)
    return [o.strip() for o in raw.split(",") if o.strip()]


class Settings(BaseModel):
    # SecretStr: repr() and logging of Settings show '**********', never the key.
    GROQ_API_KEY: SecretStr = Field(
        default_factory=lambda: SecretStr(os.environ.get("GROQ_API_KEY", ""))
    )
    GROQ_MODEL: str = Field(default_factory=lambda: os.environ.get("GROQ_MODEL", DEFAULT_MODEL))
    ALLOWED_ORIGINS: list[str] = Field(default_factory=_origins_from_env, validate_default=True)
    PROFILE_PATH: Path = Field(
        default_factory=lambda: Path(os.environ.get("PROFILE_PATH", DEFAULT_PROFILE_PATH))
    )

    # How many reverse proxies sit in front of the app and append to
    # X-Forwarded-For. The client IP is the Nth entry from the right; entries to
    # its left are client-controlled and never trusted. 0 ignores the header.
    TRUSTED_PROXY_HOPS: int = Field(
        default_factory=lambda: int(os.environ.get("TRUSTED_PROXY_HOPS", "1")), ge=0
    )

    @field_validator("ALLOWED_ORIGINS")
    @classmethod
    def _no_wildcard_origin(cls, origins: list[str]) -> list[str]:
        # An open CORS policy would let any site spend the metered LLM quota.
        if any("*" in o for o in origins):
            raise ValueError("ALLOWED_ORIGINS must list explicit origins; '*' is not allowed")
        return origins
