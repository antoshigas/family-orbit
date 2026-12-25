import { EyeOff, Pencil, Repeat2, Trash2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { DateKey } from "@/calendar/dates";
import type { CalendarEvent, Member } from "@/calendar/types";
import { api } from "./api";
import { FileList } from "./file-list";
import { HistoryList } from "./history-list";
import { IconButton } from "./icon-button";
import { MemberPill } from "./member-pill";
import { useMessages } from "./messages-context";
import type { CalendarState } from "./use-calendar";

interface EventCardProps {
  event: CalendarEvent;
  members: Member[];
  actions?: ReactNode;
  children?: ReactNode;
}

export function EventCard({ event, members, actions, children }: EventCardProps) {
  const messages = useMessages();

  return (
    <article className="event-card">
      <header>
        <time>{event.time || messages.allDay}</time>
        <MemberPill member={members.find((member) => member.id === event.ownerId)} />
        {actions}
      </header>
      <h3>{event.title}</h3>
      {event.note && <p className="event-note">{event.note}</p>}
      {event.repeat && (
        <p className="tag">
          <Repeat2 size={13} aria-hidden="true" /> {messages.formatRepeat(event.repeat)}
        </p>
      )}
      {event.isPrivate && (
        <p className="tag">
          <EyeOff size={13} aria-hidden="true" /> {messages.private}
        </p>
      )}
      {event.files.length > 0 && <FileList eventId={event.id} files={event.files} />}
      {children}
      <HistoryList event={event} members={members} />
    </article>
  );
}

interface EditableEventCardProps {
  event: CalendarEvent;
  date: DateKey;
  members: Member[];
  calendar: CalendarState;
  onEdit(): void;
}

export function EditableEventCard({ event, date, members, calendar, onEdit }: EditableEventCardProps) {
  const messages = useMessages();
  const [isDeleting, setIsDeleting] = useState(false);

  const actions = (
    <span className="card-actions">
      <IconButton label={messages.editEvent} onClick={onEdit}>
        <Pencil size={16} />
      </IconButton>
      <IconButton label={messages.delete} className="danger" onClick={() => setIsDeleting(true)}>
        <Trash2 size={16} />
      </IconButton>
    </span>
  );

  return (
    <EventCard event={event} members={members} actions={actions}>
      {isDeleting && (
        <div className="delete-question" role="group" aria-label={messages.delete}>
          <p>{event.repeat ? messages.deleteRepeatQuestion : messages.deleteQuestion}</p>
          {event.repeat && (
            <button
              type="button"
              className="danger-button"
              disabled={calendar.isBusy}
              onClick={() => calendar.perform(() => api.skipOccurrence(event.id, date))}
            >
              {messages.deleteOccurrence}
            </button>
          )}
          <button
            type="button"
            className="danger-button"
            disabled={calendar.isBusy}
            onClick={() => calendar.perform(() => api.deleteEvent(event.id))}
          >
            {event.repeat ? messages.deleteAll : messages.delete}
          </button>
          <button type="button" className="secondary-button" onClick={() => setIsDeleting(false)}>
            {messages.cancel}
          </button>
        </div>
      )}
    </EventCard>
  );
}
