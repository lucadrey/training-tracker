import { requireUser } from "@/lib/supabase/server";
import { getSettings } from "@/lib/queries";
import { SettingsForm } from "@/components/SettingsForm";
import { LogoutButton } from "@/components/LogoutButton";
import { ChangePassword } from "@/components/ChangePassword";
import { EXPORT_TABLES } from "@/lib/export";

export const dynamic = "force-dynamic";

const EXPORT_LABEL: Record<(typeof EXPORT_TABLES)[number], string> = {
  workouts: "Workouts",
  sets: "Sätze",
  runs: "Läufe",
  exercises: "Übungen",
  user_settings: "Einstellungen",
};

export default async function SettingsPage() {
  const { supabase, user } = await requireUser();
  const settings = await getSettings(supabase);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="h1">Einstellungen</h1>
      <SettingsForm settings={settings} userId={user.id} />

      <section className="card flex flex-col gap-2">
        <h2 className="h2">Daten exportieren (CSV)</h2>
        <p className="text-sm text-muted">Eine Datei pro Tabelle, Sätze und Läufe mit Datum und Übungsname.</p>
        <div className="grid grid-cols-2 gap-2">
          {EXPORT_TABLES.map((t) => (
            <a key={t} href={`/api/export?table=${t}`} className="btn-secondary" download>
              {EXPORT_LABEL[t]}
            </a>
          ))}
          <a href="/api/export?table=plan" className="btn-secondary" download>
            Trainingsplan (JSON)
          </a>
        </div>
      </section>

      <section className="card flex flex-col gap-2">
        <p className="text-sm text-muted">Angemeldet als {user.email}</p>
        <ChangePassword />
        <LogoutButton />
      </section>
    </div>
  );
}
