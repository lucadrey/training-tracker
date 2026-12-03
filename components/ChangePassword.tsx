"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function ChangePassword() {
  const [pw, setPw] = useState("");
  const [status, setStatus] = useState<"idle" | "busy" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) return setError("Mindestens 8 Zeichen.");
    setStatus("busy");
    setError(null);
    const { error } = await createClient().auth.updateUser({ password: pw });
    if (error) {
      setError(error.message);
      setStatus("idle");
    } else {
      setStatus("saved");
      setPw("");
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-2">
      <label className="label" htmlFor="newpw">Neues Passwort</label>
      <input
        id="newpw"
        type="password"
        autoComplete="new-password"
        className="input"
        value={pw}
        onChange={(e) => {
          setPw(e.target.value);
          setStatus("idle");
        }}
      />
      <button className="btn-secondary" disabled={status === "busy" || !pw}>
        {status === "busy" ? "Speichere …" : status === "saved" ? "Passwort geändert ✓" : "Passwort ändern"}
      </button>
      {error && <p className="text-sm text-danger">{error}</p>}
    </form>
  );
}
