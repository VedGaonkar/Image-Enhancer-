from __future__ import annotations

from fastapi import HTTPException, status


class ResolveError(Exception):
    def __init__(
        self,
        code: str,
        message: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        detail: str | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code
        self.detail = detail


class ModelUnavailableError(ResolveError):
    def __init__(self, model_id: str, reason: str) -> None:
        super().__init__(
            code="MODEL_UNAVAILABLE",
            message=f"AI model '{model_id}' is unavailable: {reason}",
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=reason,
        )


class InvalidImageError(ResolveError):
    def __init__(self, message: str) -> None:
        super().__init__(
            code="INVALID_IMAGE",
            message=message,
            status_code=status.HTTP_400_BAD_REQUEST,
        )


def to_http_exception(err: ResolveError) -> HTTPException:
    return HTTPException(
        status_code=err.status_code,
        detail={
            "code": err.code,
            "message": err.message,
            "detail": err.detail,
        },
    )
