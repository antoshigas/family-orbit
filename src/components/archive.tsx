import type { CalendarSnapshot } from "@/calendar/types";
import { EventCard } from "./event-card";
import { useMessages } from "./messages-context";

export function Archive({ snapshot }: { snapshot: CalendarSnapshot }) {
  const messages = useMessages();
  const events = [...snapshot.deletedEvents].sort((left, right) =>
    String(right.deletedAt).localeCompare(String(left.deletedAt)),
  );

  return (
    <section className="archive">
      <h2>{messages.archive}</h2>
      {events.length === 0 && <p className="empty">{messages.archiveEmpty}</p>}
      {events.map((event) => (
        <div key={event.id}>
          <h3>{messages.formatLongDay(event.date)}</h3>
          <EventCard event={event} members={snapshot.members} />
        </div>
      ))}
    </section>
  );
}
