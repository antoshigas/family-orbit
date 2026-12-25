export const MAX_TITLE_LENGTH = 120;
export const MAX_NOTE_LENGTH = 300;
export const MAX_REPEAT_COUNT = 99;
export const MAX_FILES_PER_EVENT = 4;
export const MAX_FILE_SIZE = 2 * 1024 * 1024;

export const ALLOWED_FILE_TYPES: readonly string[] = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "image/jpeg",
  "image/png",
  "image/webp",
];
