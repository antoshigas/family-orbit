import { Download } from "lucide-react";
import type { FileInfo } from "@/calendar/types";
import { fileUrl } from "./api";
import { useMessages } from "./messages-context";

export function FileList({ eventId, files }: { eventId: string; files: FileInfo[] }) {
  const messages = useMessages();
  return (
    <ul className="files">
      {files.map((file) => (
        <li key={file.id}>
          <a href={fileUrl(eventId, file.id)} download>
            <Download size={14} aria-hidden="true" />
            <span>{file.name}</span>
            <small>{messages.formatFileSize(file.size)}</small>
          </a>
        </li>
      ))}
    </ul>
  );
}
