import { useState } from "react";
import type { DateKey } from "@/calendar/dates";
import { MAX_REPEAT_COUNT } from "@/calendar/limits";
import { REPEAT_UNITS, type Repeat, type RepeatUnit } from "@/calendar/recurrence";
import { useMessages } from "./messages-context";

const PRESETS = ["never", ...REPEAT_UNITS, "interval", "cycle"] as const;
type Preset = (typeof PRESETS)[number];

interface RepeatFieldProps {
  value: Repeat | null;
  startDate: DateKey;
  onChange(repeat: Repeat | null): void;
}

export function RepeatField({ value, startDate, onChange }: RepeatFieldProps) {
  const messages = useMessages();
  const preset = presetOf(value);

  return (
    <fieldset className="field">
      <legend>{messages.repeat}</legend>
      <select
        aria-label={messages.repeat}
        value={preset}
        onChange={(event) => onChange(repeatFor(event.target.value as Preset, value?.until ?? null))}
      >
        {PRESETS.map((option) => (
          <option key={option} value={option}>
            {messages.repeatPresets[option]}
          </option>
        ))}
      </select>

      {value && preset === "interval" && (
        <div className="inline-fields">
          <CountInput
            label={messages.every}
            min={2}
            value={value.interval}
            onChange={(interval) => onChange({ ...value, interval })}
          />
          <UnitSelect repeat={value} count={value.interval} onChange={onChange} />
        </div>
      )}

      {value?.cycle && (
        <div className="inline-fields">
          <CountInput
            label={messages.cycleOn}
            value={value.cycle.on}
            onChange={(on) => onChange({ ...value, cycle: { on, off: value.cycle?.off ?? 1 } })}
          />
          <CountInput
            label={messages.cycleOff}
            value={value.cycle.off}
            onChange={(off) => onChange({ ...value, cycle: { on: value.cycle?.on ?? 1, off } })}
          />
          <UnitSelect repeat={value} count={value.cycle.off} onChange={onChange} />
        </div>
      )}

      {value && (
        <label className="field">
          {messages.repeatUntil}
          <input
            type="date"
            min={startDate}
            value={value.until ?? ""}
            onChange={(event) => onChange({ ...value, until: event.target.value || null })}
          />
        </label>
      )}
    </fieldset>
  );
}

interface CountInputProps {
  label: string;
  value: number;
  min?: number;
  onChange(value: number): void;
}

function CountInput({ label, value, min = 1, onChange }: CountInputProps) {
  const [text, setText] = useState(String(value));

  /** Half-typed numbers stay in the field and are not reported. */
  function change(newText: string) {
    setText(newText);
    const count = Number(newText);
    if (Number.isInteger(count) && count >= min && count <= MAX_REPEAT_COUNT) onChange(count);
  }

  return (
    <label className="field">
      {label}
      <input
        type="number"
        min={min}
        max={MAX_REPEAT_COUNT}
        value={text}
        required
        onChange={(event) => change(event.target.value)}
        onBlur={() => setText(String(value))}
      />
    </label>
  );
}

interface UnitSelectProps {
  repeat: Repeat;
  count: number;
  onChange(repeat: Repeat): void;
}

function UnitSelect({ repeat, count, onChange }: UnitSelectProps) {
  const messages = useMessages();
  return (
    <select
      aria-label={messages.unit}
      value={repeat.unit}
      onChange={(event) => onChange({ ...repeat, unit: event.target.value as RepeatUnit })}
    >
      {REPEAT_UNITS.map((unit) => (
        <option key={unit} value={unit}>
          {messages.unitName(unit, count)}
        </option>
      ))}
    </select>
  );
}

function presetOf(repeat: Repeat | null): Preset {
  if (!repeat) return "never";
  if (repeat.cycle) return "cycle";
  return repeat.interval > 1 ? "interval" : repeat.unit;
}

function repeatFor(preset: Preset, until: DateKey | null): Repeat | null {
  switch (preset) {
    case "never":
      return null;
    case "interval":
      return { unit: "week", interval: 2, until, cycle: null };
    case "cycle":
      return { unit: "day", interval: 1, until, cycle: { on: 5, off: 2 } };
    default:
      return { unit: preset, interval: 1, until, cycle: null };
  }
}
