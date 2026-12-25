import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { addDays, type DateKey } from "@/calendar/dates";
import { eventsOn } from "@/calendar/sorting";
import type { CalendarEvent, CalendarSnapshot } from "@/calendar/types";
import { EditableEventCard, EventCard } from "./event-card";
import { EventForm } from "./event-form";
import { IconButton } from "./icon-button";
import { useMessages } from "./messages-context";
import { PanelHeading } from "./panel-heading";
import type { CalendarState } from "./use-calendar";
import { useSwipe } from "./use-swipe";

/** The event in the form, "new" for an empty form, or null while no form is open. */
export type Editing = CalendarEvent | "new" | null;

interface DayPanelProps {
  date: DateKey;
  snapshot: CalendarSnapshot;
  calendar: CalendarState;
  editing: Editing;
  onEdit(editing: Editing): void;
  onSelect(date: DateKey): void;
  onClose(): void;
}

export function DayPanel({ date, snapshot, calendar, editing, onEdit, onSelect, onClose }: DayPanelProps) {
  const messages = useMessages();
  const swipe = useSwipe((direction) => onSelect(addDays(date, direction)));
  const events = eventsOn(snapshot.events, date);
  const isWritable = date >= snapshot.firstWritableDate;

  if (editing) {
    return (
      <aside className="panel day-panel">
        <EventForm
          event={editing === "new" ? null : editing}
          date={date}
          snapshot={snapshot}
          calendar={calendar}
          onClose={() => onEdit(null)}
          onSaved={(savedDate) => {
            onEdit(null);
            onSelect(savedDate);
          }}
        />
      </aside>
    );
  }

  return (
    <aside className="panel day-panel" aria-label={messages.formatLongDay(date)} {...swipe}>
      <header>
        <PanelHeading>{messages.formatLongDay(date)}</PanelHeading>
        <IconButton label={messages.previousDay} onClick={() => onSelect(addDays(date, -1))}>
          <ChevronLeft size={18} />
        </IconButton>
        <IconButton label={messages.nextDay} onClick={() => onSelect(addDays(date, 1))}>
          <ChevronRight size={18} />
        </IconButton>
        <IconButton label={messages.close} onClick={onClose}>
          <X size={18} />
        </IconButton>
      </header>

      <div className="event-list">
        {events.length === 0 && <p className="empty">{messages.noEvents}</p>}
        {events.map((event) =>
          isWritable ? (
            <EditableEventCard
              key={event.id}
              event={event}
              date={date}
              members={snapshot.members}
              calendar={calendar}
              onEdit={() => onEdit(event)}
            />
          ) : (
            <EventCard key={event.id} event={event} members={snapshot.members} />
          ),
        )}
      </div>

      {isWritable ? (
        <button className="primary-button" type="button" onClick={() => onEdit("new")}>
          <Plus size={18} />
          {messages.addEvent}
        </button>
      ) : (
        <p className="notice">{messages.closedDay}</p>
      )}
    </aside>
  );
}
