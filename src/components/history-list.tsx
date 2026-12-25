import type { Repeat } from "@/calendar/recurrence";
import type { CalendarEvent, FieldChange, HistoryEntry, Member } from "@/calendar/types";
import type { Messages } from "@/i18n/messages";
import { FileList } from "./file-list";
import { useMessages } from "./messages-context";

interface HistoryListProps {
  event: CalendarEvent;
  members: Member[];
}

export function HistoryList({ event, members }: HistoryListProps) {
  const messages = useMessages();

  return (
    <details className="history">
      <summary>{messages.history}</summary>
      <ol>
        {event.history.map((entry) => (
          <li key={`${entry.at}-${entry.action}`}>
            <p>
              <b>{nameOf(entry.memberId, members, messages)}</b> · {describeEntry(entry, messages)}
            </p>
            <time dateTime={entry.at}>{messages.formatTimestamp(entry.at)}</time>
            {entry.changes?.map((change) => (
              <p key={change.field} className="change">
                {messages.fields[change.field]}: <del>{describeValue(change, "before", members, messages)}</del>{" "}
                <ins>{describeValue(change, "after", members, messages)}</ins>
              </p>
            ))}
          </li>
        ))}
      </ol>
      {event.removedFiles.length > 0 && (
        <>
          <h4>{messages.removedFiles}</h4>
          <FileList eventId={event.id} files={event.removedFiles} />
        </>
      )}
    </details>
  );
}

function describeEntry({ action, subject }: HistoryEntry, messages: Messages): string {
  const text = messages.historyActions[action];
  if (!subject) return text;
  return `${text}: ${action === "occurrenceSkipped" ? messages.formatShortDate(subject) : subject}`;
}

function describeValue(change: FieldChange, side: "before" | "after", members: Member[], messages: Messages): string {
  const value = change[side];
  switch (change.field) {
    case "date":
      return messages.formatShortDate(value as string);
    case "time":
      return (value as string) || messages.allDay;
    case "ownerId":
      return nameOf(value as string, members, messages);
    case "isPrivate":
      return value ? messages.yes : messages.no;
    case "repeat":
      return value ? messages.formatRepeat(value as Repeat) : messages.repeatPresets.never;
    default:
      return (value as string) || messages.empty;
  }
}

function nameOf(memberId: string, members: Member[], messages: Messages): string {
  return members.find((member) => member.id === memberId)?.name ?? messages.formerMember;
}
