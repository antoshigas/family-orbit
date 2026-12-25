import { EyeOff, Repeat2 } from "lucide-react";
import { type DateKey, type MonthKey, monthOf, monthViewDays } from "@/calendar/dates";
import { eventsOn } from "@/calendar/sorting";
import type { CalendarEvent, CalendarSnapshot, Member } from "@/calendar/types";
import { memberStyle } from "./member-pill";
import { useMessages } from "./messages-context";

const VISIBLE_EVENTS = 2;

export function dayCellId(date: DateKey): string {
  return `day-${date}`;
}

interface MonthViewProps {
  month: MonthKey;
  snapshot: CalendarSnapshot;
  selectedDate: DateKey | null;
  onSelect(date: DateKey): void;
}

export function MonthView({ month, snapshot, selectedDate, onSelect }: MonthViewProps) {
  const messages = useMessages();

  return (
    <>
      <div className="weekdays" aria-hidden="true">
        {messages.weekdays.map((weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
      </div>
      <div className="month" key={month}>
        {monthViewDays(month).map((date) => (
          <DayCell
            key={date}
            date={date}
            isOutside={monthOf(date) !== month}
            isSelected={date === selectedDate}
            snapshot={snapshot}
            onSelect={onSelect}
          />
        ))}
      </div>
    </>
  );
}

interface DayCellProps extends Pick<MonthViewProps, "snapshot" | "onSelect"> {
  date: DateKey;
  isOutside: boolean;
  isSelected: boolean;
}

function DayCell({ date, isOutside, isSelected, snapshot, onSelect }: DayCellProps) {
  const messages = useMessages();
  const events = eventsOn(snapshot.events, date);
  const isToday = date === snapshot.today;
  const classNames = [
    "day",
    isOutside && "outside",
    isToday && "today",
    isSelected && "selected",
    date < snapshot.firstWritableDate && "closed",
  ];

  return (
    <button
      type="button"
      id={dayCellId(date)}
      className={classNames.filter(Boolean).join(" ")}
      aria-label={[messages.formatLongDay(date), ...events.map((event) => describe(event, snapshot))].join(", ")}
      aria-current={isToday ? "date" : undefined}
      aria-pressed={isSelected}
      onClick={() => onSelect(date)}
    >
      <time className="day-number" dateTime={date}>
        {Number(date.slice(8))}
      </time>
      {events.slice(0, VISIBLE_EVENTS).map((event) => (
        <EventChip key={event.id} event={event} snapshot={snapshot} />
      ))}
      {events.length > VISIBLE_EVENTS && (
        <span className="more-events">{messages.more(events.length - VISIBLE_EVENTS)}</span>
      )}
      <span className="event-dots" aria-hidden="true">
        {events.slice(0, 4).map((event) => (
          <i key={event.id} style={memberStyle(ownerOf(event, snapshot))} />
        ))}
      </span>
    </button>
  );
}

function describe(event: CalendarEvent, snapshot: CalendarSnapshot): string {
  return [event.time, event.title, ownerOf(event, snapshot)?.name].filter(Boolean).join(" ");
}

function ownerOf(event: CalendarEvent, snapshot: CalendarSnapshot): Member | undefined {
  return snapshot.members.find((member) => member.id === event.ownerId);
}

function EventChip({ event, snapshot }: { event: CalendarEvent; snapshot: CalendarSnapshot }) {
  return (
    <span className="event-chip" style={memberStyle(ownerOf(event, snapshot))}>
      {event.time && <b>{event.time}</b>}
      <span className="event-chip-title">{event.title}</span>
      {event.repeat && <Repeat2 size={11} aria-hidden="true" />}
      {event.isPrivate && <EyeOff size={11} aria-hidden="true" />}
    </span>
  );
}
