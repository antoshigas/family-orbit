import { Check, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import type { DateKey } from "@/calendar/dates";
import type { ErrorCode } from "@/calendar/errors";
import { MAX_NOTE_LENGTH, MAX_TITLE_LENGTH } from "@/calendar/limits";
import type { CalendarEvent, CalendarSnapshot, EventDetails } from "@/calendar/types";
import { api } from "./api";
import { FilesField } from "./files-field";
import { IconButton } from "./icon-button";
import { memberStyle } from "./member-pill";
import { useMessages } from "./messages-context";
import { PanelHeading } from "./panel-heading";
import { RepeatField } from "./repeat-field";
import type { CalendarState } from "./use-calendar";

interface EventFormProps {
  /** The event to edit, or null to create a new one. */
  event: CalendarEvent | null;
  date: DateKey;
  snapshot: CalendarSnapshot;
  calendar: CalendarState;
  onSaved(date: DateKey): void;
  onClose(): void;
}

export function EventForm({ event, date, snapshot, calendar, onSaved, onClose }: EventFormProps) {
  const messages = useMessages();
  const [stored, setStored] = useState(event);
  const [details, setDetails] = useState(() => initialDetails(event, date, snapshot.account.id));
  const [removedFileIds, setRemovedFileIds] = useState<string[]>([]);
  const [addedFiles, setAddedFiles] = useState<File[]>([]);
  const [fileProblem, setFileProblem] = useState<ErrorCode | null>(null);
  const change = (changes: Partial<EventDetails>) => setDetails((current) => ({ ...current, ...changes }));
  const canBePrivate = details.ownerId === snapshot.account.id && (!stored || stored.createdBy === snapshot.account.id);

  /** Remembers every finished step, so that saving again after a failed upload does not repeat them. */
  async function save() {
    const base = calendar.error === "changedByOthers" ? latestVersion() : stored;
    let current = base ? await api.updateEvent(base, details) : await api.createEvent(details);
    setStored(current);

    for (const fileId of removedFileIds.filter((id) => current.files.some((file) => file.id === id))) {
      current = await api.removeFile(current.id, fileId);
      setStored(current);
    }
    for (const file of addedFiles) {
      current = await api.addFile(current.id, file);
      setStored(current);
      setAddedFiles((files) => files.filter((other) => other !== file));
    }
  }

  /** After a conflict the user has been told, so saving again replaces the other change. */
  function latestVersion() {
    return snapshot.events.find((candidate) => candidate.id === stored?.id) ?? stored;
  }

  async function submit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    if (await calendar.perform(save)) onSaved(event?.repeat ? date : details.date);
  }

  return (
    <form className="event-form" onSubmit={submit}>
      <header>
        <PanelHeading>{event ? messages.editEvent : messages.addEvent}</PanelHeading>
        <IconButton label={messages.close} onClick={onClose}>
          <X size={18} />
        </IconButton>
      </header>

      <label className="field">
        {messages.title}
        <input
          value={details.title}
          maxLength={MAX_TITLE_LENGTH}
          required
          onChange={(input) => change({ title: input.target.value })}
        />
      </label>

      <fieldset className="field">
        <legend>{messages.person}</legend>
        <div className="member-options">
          {snapshot.members.map((member) => (
            <label key={member.id} style={memberStyle(member)}>
              <input
                type="radio"
                name="owner"
                checked={details.ownerId === member.id}
                onChange={() => change({ ownerId: member.id, isPrivate: false })}
              />
              {member.name}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="inline-fields">
        <label className="field">
          {messages.date}
          <input
            type="date"
            min={event?.repeat ? undefined : snapshot.firstWritableDate}
            value={details.date}
            required
            onChange={(input) => change({ date: input.target.value })}
          />
        </label>
        <label className="field">
          {messages.time}
          <input type="time" value={details.time} onChange={(input) => change({ time: input.target.value })} />
        </label>
      </div>

      <RepeatField value={details.repeat} startDate={details.date} onChange={(repeat) => change({ repeat })} />
      {event?.repeat && <p className="hint">{messages.repeatEditHint}</p>}

      <label className="field">
        {messages.note}
        <textarea
          value={details.note}
          maxLength={MAX_NOTE_LENGTH}
          rows={3}
          onChange={(input) => change({ note: input.target.value })}
        />
      </label>

      {canBePrivate && (
        <label className="checkbox">
          <input
            type="checkbox"
            checked={details.isPrivate}
            onChange={(input) => change({ isPrivate: input.target.checked })}
          />
          {messages.privateEvent}
        </label>
      )}

      <FilesField
        existing={stored?.files.filter((file) => !removedFileIds.includes(file.id)) ?? []}
        added={addedFiles}
        onRemoveExisting={(id) => setRemovedFileIds((ids) => [...ids, id])}
        onAddedChange={(files) => {
          setAddedFiles(files);
          setFileProblem(null);
        }}
        onProblem={setFileProblem}
      />

      {fileProblem && (
        <p className="notice error" role="alert">
          {messages.errors[fileProblem]}
        </p>
      )}
      <button className="primary-button" type="submit" disabled={calendar.isBusy}>
        <Check size={18} />
        {messages.save}
      </button>
    </form>
  );
}

function initialDetails(event: CalendarEvent | null, date: DateKey, accountId: string): EventDetails {
  if (!event) return { date, time: "", ownerId: accountId, title: "", note: "", isPrivate: false, repeat: null };
  const { time, ownerId, title, note, isPrivate, repeat } = event;
  return { date: event.date, time, ownerId, title, note, isPrivate, repeat };
}
