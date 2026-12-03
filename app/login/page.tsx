"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Login with email + password (works inside the iOS home-screen app, no email
 * needed). Magic link stays available as a fallback for the browser.
 */
export default function LoginPage() {
  const supabase = createClient();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"password" | "link" | "sent">("password");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loginWithPassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      setError(
        error.message.toLowerCase().includes("invalid")
          ? "E-Mail oder Passwort falsch."
          : error.message,
      );
      return;
    }
    router.replace("/");
    router.refresh();
  }

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback`, shouldCreateUser: false },
    });
    setBusy(false);
    if (error) setError(error.message);
    else setMode("sent");
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4">
      <div>
        <h1 className="h1">Training</h1>
        <p className="text-muted">Anmelden</p>
      </div>

      {mode === "password" && (
        <form onSubmit={loginWithPassword} className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="email">E-Mail</label>
            <input id="email" type="email" autoComplete="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="password">Passwort</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button className="btn-primary" disabled={busy}>
            {busy ? "Prüfe …" : "Anmelden"}
          </button>
          <button type="button" className="text-sm text-muted underline" onClick={() => setMode("link")}>
            Passwort vergessen? Login-Link per Mail
          </button>
        </form>
      )}

      {mode === "link" && (
        <form onSubmit={sendLink} className="flex flex-col gap-3">
          <p className="text-sm text-muted">
            Du bekommst einen Login-Link per Mail. Öffne ihn im Browser (Safari) – in der Home-Bildschirm-App funktioniert nur
            der Passwort-Login.
          </p>
          <div>
            <label className="label" htmlFor="email2">E-Mail</label>
            <input id="email2" type="email" autoComplete="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <button className="btn-primary" disabled={busy}>
            {busy ? "Sende …" : "Login-Link senden"}
          </button>
          <button type="button" className="btn-secondary" onClick={() => setMode("password")}>
            Zurück zum Passwort
          </button>
        </form>
      )}

      {mode === "sent" && (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted">
            Mail an <span className="text-fg">{email}</span> ist unterwegs. Link antippen – danach kannst du unter
            Einstellungen ein neues Passwort setzen.
          </p>
          <button type="button" className="btn-secondary" onClick={() => setMode("password")}>
            Zurück
          </button>
        </div>
      )}

      {error && <p className="text-sm text-danger">{error}</p>}
    </main>
  );
}
