import { LogIn, Orbit } from "lucide-react";
import type { FormEvent } from "react";
import { api } from "./api";
import { LanguageSelect } from "./language-select";
import { useMessages } from "./messages-context";
import type { CalendarState } from "./use-calendar";

interface LoginFormProps {
  calendar: CalendarState;
  demoPassword: string | null;
}

export function LoginForm({ calendar, demoPassword }: LoginFormProps) {
  const messages = useMessages();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void calendar.perform(() => api.logIn(String(form.get("login")), String(form.get("password"))));
  }

  return (
    <main className="login">
      <form className="panel login-card" onSubmit={submit}>
        <header className="brand">
          <span className="brand-icon">
            <Orbit size={22} />
          </span>
          <div>
            <h1>Family Orbit</h1>
            <p>{messages.tagline}</p>
          </div>
        </header>

        {demoPassword && (
          <p className="notice">
            {messages.demoHint} <code>{demoPassword}</code>
          </p>
        )}

        <label className="field">
          {messages.name}
          <input name="login" autoComplete="username" autoCapitalize="none" required />
        </label>
        <label className="field">
          {messages.password}
          <input name="password" type="password" autoComplete="current-password" required />
        </label>

        {calendar.error && (
          <p className="notice error" role="alert">
            {messages.errors[calendar.error]}
          </p>
        )}
        <button className="primary-button" type="submit" disabled={calendar.isBusy}>
          <LogIn size={18} />
          {messages.login}
        </button>
        <LanguageSelect />
      </form>
    </main>
  );
}
