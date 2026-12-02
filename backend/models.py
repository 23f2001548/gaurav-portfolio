from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Education(_Strict):
    institution: str
    degree: str
    period: str
    cgpa: float | None
    coursework: list[str]


class Skills(_Strict):
    languages: list[str]
    data_science_ml: list[str]
    web_development: list[str]
    databases_backend: list[str]
    tools: list[str]


class ProjectLinks(_Strict):
    github: str | None = None
    live: str | None = None
    model: str | None = None


class Project(_Strict):
    name: str
    description: str
    tech: list[str]
    highlights: list[str]
    links: ProjectLinks


class Experience(_Strict):
    title: str
    organization: str
    period: str
    highlights: list[str]


class Certification(_Strict):
    title: str
    issuer: str
    grade: str
    issued: str


class Links(_Strict):
    email: str | None = None
    linkedin: str | None = None
    github: str | None = None
    kaggle: str | None = None
    leetcode: str | None = None
    geeksforgeeks: str | None = None


class Candidate(_Strict):
    name: str
    headline: str
    location: str
    summary: str
    education: list[Education]
    skills: Skills
    projects: list[Project]
    experience: list[Experience]
    certifications: list[Certification]
    links: Links
    not_provided: list[str]


MAX_MESSAGE_CHARS = 4000
MAX_JOB_DESCRIPTION_CHARS = 8000
# Bounds memory: pydantic materialises the whole list before history is trimmed.
MAX_MESSAGES = 100


class ChatMessage(_Strict):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=MAX_MESSAGE_CHARS)


class ChatRequest(_Strict):
    messages: list[ChatMessage] = Field(min_length=1, max_length=MAX_MESSAGES)
    job_description: str | None = Field(default=None, max_length=MAX_JOB_DESCRIPTION_CHARS)


class MatchRequest(_Strict):
    job_description: str = Field(max_length=MAX_JOB_DESCRIPTION_CHARS)

    @field_validator("job_description")
    @classmethod
    def _not_blank(cls, v: str) -> str:
        # build_system_prompt treats whitespace-only as absent; matching nothing
        # against the profile would be a meaningless (and billed) call.
        if not v.strip():
            raise ValueError("job_description must not be blank")
        return v


class MatchResult(BaseModel):
    """Parses LLM output, so it deliberately does NOT inherit _Strict: models
    routinely add unrequested keys (summary, notes) and rejecting those would
    turn a usable answer into a retry and then a 502. Unknown keys are ignored
    (pydantic's default); the typed fields below remain strictly validated."""

    fit_score: int = Field(ge=0, le=100)
    verdict: Literal["strong", "moderate", "weak"]
    matched_skills: list[str]
    missing_skills: list[str]
    strengths: list[str]
    interview_recommendation: Literal["yes", "no"]
    reasoning: str
