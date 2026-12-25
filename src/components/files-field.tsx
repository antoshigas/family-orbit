import { Paperclip } from "lucide-react";
import type { ErrorCode } from "@/calendar/errors";
import { ALLOWED_FILE_TYPES, MAX_FILE_SIZE, MAX_FILES_PER_EVENT } from "@/calendar/limits";
import type { FileInfo } from "@/calendar/types";
import { useMessages } from "./messages-context";

interface FilesFieldProps {
  /** Files that are already stored with the event. */
  existing: FileInfo[];
  /** Files that are uploaded when the event is saved. */
  added: File[];
  onRemoveExisting(id: string): void;
  onAddedChange(files: File[]): void;
  onProblem(code: ErrorCode): void;
}

export function FilesField({ existing, added, onRemoveExisting, onAddedChange, onProblem }: FilesFieldProps) {
  const messages = useMessages();

  function add(files: File[]) {
    const problem = findProblem(files, existing.length + added.length);
    if (problem) onProblem(problem);
    else onAddedChange([...added, ...files]);
  }

  return (
    <fieldset className="field">
      <legend>{messages.files}</legend>
      <p className="hint">{messages.filesHint}</p>
      <ul className="files">
        {existing.map((file) => (
          <FileRow key={file.id} file={file} onRemove={() => onRemoveExisting(file.id)} />
        ))}
        {added.map((file) => (
          <FileRow
            key={`${file.name}-${file.size}-${file.lastModified}`}
            file={file}
            onRemove={() => onAddedChange(added.filter((other) => other !== file))}
          />
        ))}
      </ul>
      <label className="secondary-button file-button">
        <Paperclip size={16} aria-hidden="true" />
        {messages.addFile}
        <input
          type="file"
          multiple
          accept={ALLOWED_FILE_TYPES.join(",")}
          onChange={(event) => {
            add(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
      </label>
    </fieldset>
  );
}

function FileRow({ file, onRemove }: { file: Pick<File, "name" | "size">; onRemove(): void }) {
  const messages = useMessages();
  return (
    <li>
      <span>{file.name}</span>
      <small>{messages.formatFileSize(file.size)}</small>
      <button type="button" className="text-button" onClick={onRemove}>
        {messages.removeFile}
      </button>
    </li>
  );
}

function findProblem(files: File[], existingCount: number): ErrorCode | null {
  if (existingCount + files.length > MAX_FILES_PER_EVENT) return "tooManyFiles";
  if (files.some((file) => file.size > MAX_FILE_SIZE)) return "fileTooLarge";
  if (files.some((file) => !ALLOWED_FILE_TYPES.includes(file.type))) return "fileTypeNotAllowed";
  return null;
}
