from typing import NamedTuple


class SignupErrorInfo(NamedTuple):
    reason: str
    field: str | None
