export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function fail(status, code, message) {
  throw new ApiError(status, code, message);
}

export function safeMessage(error) {
  if (error instanceof ApiError) return { status: error.status, code: error.code, message: error.message };
  if (error && typeof error === 'object' && 'code' in error && error.code === 409) {
    return { status: 409, code: 'CONFLICT', message: 'A record with the same unique value already exists.' };
  }
  return { status: 500, code: 'INTERNAL_ERROR', message: 'The request could not be completed.' };
}
