"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const supabase = createClient();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setBusy(false);
    if (error) setError(error.message);
    else setStep("code");
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: "email",
    });
    setBusy(false);
    if (error) setError("Code ungültig oder abgelaufen.");
    else {
      router.replace("/");
      router.refresh();
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4">
      <div>
        <h1 className="h1">Training</h1>
        <p className="text-muted">Anmelden per E-Mail</p>
      </div>

      {step === "email" ? (
        <form onSubmit={sendLink} className="flex flex-col gap-3">
          <label className="label" htmlFor="email">E-Mail</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button className="btn-primary" disabled={busy}>
            {busy ? "Sende …" : "Login-Link senden"}
          </button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="flex flex-col gap-3">
          <p className="text-sm text-muted">
            E-Mail an <span className="text-fg">{email}</span> ist unterwegs. Entweder auf den Link
            tippen – oder (in der Home-Bildschirm-App) den Code aus der Mail hier eingeben.
          </p>
          <label className="label" htmlFor="code">Code</label>
          <input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            className="input text-center text-2xl tracking-[0.4em]"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            maxLength={10}
          />
          <button className="btn-primary" disabled={busy || code.length < 6}>
            {busy ? "Prüfe …" : "Anmelden"}
          </button>
          <button type="button" className="btn-secondary" onClick={() => setStep("email")}>
            Andere E-Mail
          </button>
        </form>
      )}

      {error && <p className="text-sm text-danger">{error}</p>}
    </main>
  );
}
