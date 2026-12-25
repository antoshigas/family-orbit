export const ERROR_STATUS = {
  invalidInput: 400,
  titleMissing: 400,
  repeatEndsTooEarly: 400,
  dateClosed: 400,
  repeatNeedsEnd: 400,
  tooManyFiles: 400,
  fileTooLarge: 400,
  fileTypeNotAllowed: 400,
  loginRequired: 401,
  wrongCredentials: 401,
  notFound: 404,
  changedByOthers: 409,
  tooManyAttempts: 429,
  unexpected: 500,
  demoFull: 503,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

export class CalendarError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
    this.name = "CalendarError";
  }
}
