class AppError(Exception):
    """An error whose `code` the frontend turns into a Marathi (or English) message; `message` is the English fallback."""

    def __init__(self, code: str, message: str, status: int = 400, field: str = ""):
        super().__init__(message)
        self.code, self.message, self.status, self.field = code, message, status, field
