import { Archive as ArchiveIcon, CalendarDays, ChevronLeft, ChevronRight, LogOut, Orbit, X } from "lucide-react";
import { useEffect, useState } from "react";
import { addMonths, type DateKey, monthOf } from "@/calendar/dates";
import type { CalendarSnapshot } from "@/calendar/types";
import { api } from "./api";
import { Archive } from "./archive";
import { DayPanel, type Editing } from "./day-panel";
import { IconButton } from "./icon-button";
import { LanguageSelect } from "./language-select";
import { MemberPill } from "./member-pill";
import { useMessages } from "./messages-context";
import { dayCellId, MonthView } from "./month-view";
import type { CalendarState } from "./use-calendar";
import { useSwipe } from "./use-swipe";

interface CalendarScreenProps {
  calendar: CalendarState;
  snapshot: CalendarSnapshot;
  isDemo: boolean;
}

export function CalendarScreen({ calendar, snapshot, isDemo }: CalendarScreenProps) {
  const messages = useMessages();
  const [month, setMonth] = useState(() => monthOf(snapshot.today));
  const [selectedDate, setSelectedDate] = useState<DateKey | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const moveMonth = (months: number) => setMonth((current) => addMonths(current, months));
  const swipe = useSwipe(moveMonth);

  useMonthKeys(moveMonth);

  function select(date: DateKey) {
    setSelectedDate(date);
    setMonth(monthOf(date));
  }

  function closeDay() {
    setSelectedDate(null);
    if (selectedDate) requestAnimationFrame(() => document.getElementById(dayCellId(selectedDate))?.focus());
  }

  function edit(target: Editing) {
    calendar.dismissError();
    setEditing(target);
  }

  return (
    <main className={`screen ${selectedDate && !isArchiveOpen ? "with-day" : ""}`}>
      <section className="panel calendar-panel" inert={editing !== null}>
        <header className="topbar">
          <div className="brand">
            <span className="brand-icon">
              <Orbit size={22} />
            </span>
            <div>
              <h1>Family Orbit</h1>
              <p>{isDemo ? messages.demoTagline : messages.tagline}</p>
            </div>
          </div>
          <MemberPill member={snapshot.account} />
          <LanguageSelect />
          <IconButton
            label={isArchiveOpen ? messages.backToCalendar : messages.archive}
            onClick={() => setIsArchiveOpen((isOpen) => !isOpen)}
          >
            {isArchiveOpen ? <CalendarDays size={18} /> : <ArchiveIcon size={18} />}
          </IconButton>
          <IconButton label={messages.logout} disabled={calendar.isBusy} onClick={() => calendar.perform(api.logOut)}>
            <LogOut size={18} />
          </IconButton>
        </header>

        {isArchiveOpen ? (
          <Archive snapshot={snapshot} />
        ) : (
          <div className="calendar" {...swipe}>
            <nav className="month-nav">
              <h2>{messages.formatMonth(month)}</h2>
              <IconButton label={messages.previousMonth} onClick={() => moveMonth(-1)}>
                <ChevronLeft size={20} />
              </IconButton>
              <button type="button" className="secondary-button" onClick={() => select(snapshot.today)}>
                {messages.today}
              </button>
              <IconButton label={messages.nextMonth} onClick={() => moveMonth(1)}>
                <ChevronRight size={20} />
              </IconButton>
            </nav>
            <MonthView
              month={month}
              snapshot={snapshot}
              selectedDate={selectedDate}
              onSelect={(date) => (date === selectedDate ? closeDay() : select(date))}
            />
          </div>
        )}
      </section>

      {selectedDate && !isArchiveOpen && (
        <DayPanel
          key={selectedDate}
          date={selectedDate}
          snapshot={snapshot}
          calendar={calendar}
          onSelect={select}
          editing={editing}
          onEdit={edit}
          onClose={closeDay}
        />
      )}

      {calendar.error && (
        <div className="notice error toast" role="alert">
          {messages.errors[calendar.error]}
          <IconButton label={messages.close} onClick={calendar.dismissError}>
            <X size={16} />
          </IconButton>
        </div>
      )}
    </main>
  );
}

/** The arrow keys turn the pages of the calendar unless somebody is typing. */
function useMonthKeys(moveMonth: (months: number) => void): void {
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.target instanceof Element && event.target.closest("input, textarea, select")) return;
      if (event.key === "ArrowLeft") moveMonth(-1);
      if (event.key === "ArrowRight") moveMonth(1);
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  });
}
