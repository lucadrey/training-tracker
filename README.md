# Training & Health Tracker

Persönliche, mobile-first Web-App (PWA) zum Loggen von Krafttraining und Läufen – mit Trainingsplan, automatischer Progression, Fortschrittsgraphen, Laufübersicht und CSV-Export.

**Stack:** Next.js 15 (App Router, TypeScript) · Tailwind CSS 4 · Recharts · Supabase (Postgres, Auth, RLS) · Vercel · Vitest

## Features

- **Trainingsplan** (Standard: Upper A/B): Ein Tipp auf „▶ Upper B starten“ legt das Workout an – alle Übungen mit **berechneten Zielgewichten**
  - Double Progression: Top-Satz erreicht → +2,5 kg; alle Arbeitssätze am oberen Ende → +Steigerung
  - Back-off-Sätze: % vom Top-Satz oder fester Abstand
  - Supersätze wechseln automatisch, Pausentimer, Aufwärmsätze zum Abhaken, Intensitätstechniken (Rest-Pause, Drop-Set, Myo-Reps, 21er …)
  - Modi: Normal · Deload · Wiedereinstieg Woche 1–3 (85 / 95 / 100 %, weniger Sätze), Hinweis wenn Deload fällig
  - Im Training pro Übung **⋯**: Sätze ±, Übung tauschen oder streichen – nur heute oder dauerhaft im Plan
  - Plan in der App bearbeiten (Tage, Übungen, Sätze, Regeln) oder als **JSON** exportieren / einfügen
- Freies Kraft-Logging: Übungssuche, große ± Stepper, Werte der letzten Einheit vorausgefüllt, optional RPE
- Lauf-Logging: Distanz, Dauer, Ø-/Max-Puls, Lauftyp – Pace, Effizienz und Pulszone live
- Fortschritt pro Übung (e1RM nach Epley; bei Klimmzügen/Dips inkl. Körpergewicht), Laufübersicht (Wochen-km, Pace nach Typ, Pace bei Puls)
- **Analyse**-Reiter: Übung wählen → e1RM / Max. Gewicht / Volumen / Wdh. im Verlauf, Veränderung über 4 Wochen, Bestleistungen, Plateau-Hinweis; Sätze pro Woche nach Kategorie, Trainingsfrequenz
- „🏃 Lauf eintragen“ auf der Startseite: Läufe manuell erfassen (Zeit, Distanz, Puls) – keine Health-Datenanbindung
- CSV-Export pro Tabelle + Plan als JSON
- Login mit E-Mail + Passwort (funktioniert in der Home-Bildschirm-App), Magic Link als Fallback im Browser

## Projektstruktur

```
app/(app)/          Seiten mit Navigation (Start, Plan, Workout, Verlauf, Läufe, Übungen, Einstellungen)
app/login, app/auth Login + Magic-Link-Callback
app/api/export      CSV-/JSON-Export
components/         UI (PlanLogger, PlanEditor, Stepper, Charts …)
lib/calc/           Reine Berechnungsfunktionen + Unit-Tests (e1RM, Pace, Plan-Progression …)
lib/plan/           Plan-Format (types.ts), Standardplan (upperAB.ts), Laden/Speichern/Starten (store.ts)
lib/supabase/       Supabase-Clients (Browser, Server, Middleware)
supabase/migrations Datenbankschema inkl. RLS und Seed-Übungen
supabase/templates  E-Mail-Template (nur lokal / mit eigenem SMTP)
```

---

## Setup von null

### 0. Voraussetzungen

- [Node.js](https://nodejs.org) 20 oder neuer (`node -v` im Terminal prüfen)
- Accounts (alle kostenlos): [GitHub](https://github.com), [Supabase](https://supabase.com), [Vercel](https://vercel.com) (mit GitHub anmelden)

### 1. Code holen und installieren

```bash
git clone https://github.com/<dein-name>/training-tracker.git
cd training-tracker
npm install
```

### 2. Supabase-Projekt anlegen

1. [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**. Name z. B. `training`, Region **Frankfurt (eu-central-1)**, Datenbank-Passwort generieren und sicher ablegen. ~1 min warten.
2. **Schema einspielen:** Links **SQL Editor** → **New query** → Inhalt von `supabase/migrations/0001_init.sql` einfügen → **Run**. Danach **dasselbe mit `0002_training_plans.sql`, `0003_grants.sql` und `0004_plan_overrides.sql`** (in dieser Reihenfolge). Jeweils sollte „Success“ erscheinen.
3. **Schlüssel kopieren:** **Project Settings → API** (bzw. „API Keys“):
   - *Project URL* → `NEXT_PUBLIC_SUPABASE_URL`
   - *anon / public* (bzw. *publishable*) Key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. **Login-URLs:** **Authentication → URL Configuration**:
   - *Site URL*: erstmal `http://localhost:3000` (nach dem Deployment die Vercel-URL)
   - *Redirect URLs*: `http://localhost:3000/auth/callback` (später zusätzlich `https://<deine-app>.vercel.app/auth/callback`)
5. **Deinen Nutzer anlegen:** **Authentication → Users → Add user → Create new user**: E-Mail + Passwort eingeben, **Auto Confirm User** anhaken → *Create user*. Damit meldest du dich in der App an (funktioniert auch in der Home-Bildschirm-App auf dem iPhone, ohne Mail).
6. **Registrierung sperren:** **Authentication → Sign In / Providers → „Allow new users to sign up“ ausschalten** → Speichern. So kann sich niemand sonst anmelden. Zusätzlich schützt Row Level Security jede Zeile.

### 3. Env-Variablen lokal

```bash
cp .env.example .env.local
```

`.env.local` öffnen und die beiden Werte aus Schritt 2.3 eintragen. Die Datei wird **nicht** committet.

### 4. Starten

```bash
npm run dev
```

→ [http://localhost:3000](http://localhost:3000), mit E-Mail und Passwort aus Schritt 2.5 anmelden. Beim ersten Login werden Einstellungen, Startübungen und der Upper-A/B-Plan angelegt.

### 6. Deployment auf Vercel

1. Code auf GitHub pushen.
2. [vercel.com/new](https://vercel.com/new) → GitHub-Repo importieren (Next.js wird erkannt).
3. Unter **Environment Variables** die beiden Variablen aus `.env.local` eintragen → **Deploy**.
4. Vercel-URL in Supabase eintragen: *Site URL* = diese URL, *Redirect URLs* + `https://…vercel.app/auth/callback`.

Jeder Push auf `main` deployt danach automatisch.

### 7. Aufs iPhone

Vercel-URL in **Safari** öffnen → Teilen → **„Zum Home-Bildschirm“**. App starten → mit E-Mail und Passwort anmelden (einmalig, danach bleibst du eingeloggt).

---

## Trainingsplan anpassen

- **In der App:** Reiter **Plan** → Tag antippen → Übungen, Sätze, Wdh.-Bereiche, Startgewichte, Supersätze (gleiche Bezeichnung = abwechselnd), Pausen, Techniken ändern → **Plan speichern**.
- **Als JSON:** Plan → „Plan als JSON“ → *Aktuellen laden* zum Kopieren, oder einen neuen Plan einfügen → *Übernehmen* → speichern. Das Format steht in `lib/plan/types.ts`.
- Gewichte im Plan sind **Startwerte**. Sobald es Verlauf gibt, rechnet die App mit deinen echten letzten Werten.
- Wird eine Übung umbenannt, wird sie beim nächsten Start über den Namen neu zugeordnet (der Verlauf hängt am Übungsnamen).

## Entwicklung

```bash
npm run dev      # Dev-Server
npm test         # Unit-Tests
npm run lint     # ESLint
npm run build    # Produktions-Build
```

Optional mit Docker komplett lokal: `npx supabase start` spielt die Migrationen ein und nutzt das Mail-Template. Mails landen in Mailpit (http://127.0.0.1:54324). URL und `ANON_KEY` aus der Ausgabe in `.env.local` eintragen.

## Berechnungen (`lib/calc/`)

| Funktion | Logik |
|---|---|
| `e1rm`, `setE1rm` | Epley `w × (1 + reps/30)`, > 12 Wdh. als ungenau markiert; Körpergewicht + Zusatz bei Klimmzügen/Dips |
| `pace`, `efficiency`, `hrZones` | s/km · m/min ÷ Ø-Puls · Z1–Z5 nach % HFmax |
| `weeklyVolume`, `weeklyDistance` | Sätze pro Kategorie/Woche, km pro Woche |
| `targetsForExercise` | Zielsätze eines Plan-Tags: Progression, Back-off, Wiedereinstieg, Deload |
| `nextPlanDay`, `nextExerciseId` | Rotation der Trainingstage, Supersatz-Reihenfolge |
| `deloadStatus` | Wochen seit dem letzten Deload |
| `applyDayOverrides`, `removePlanExercise`, `setPlanSetCount`, `swapPlanExercise` | Anpassungen im Training (nur heute bzw. dauerhaft) |
| `sessionValue`, `trend`, `personalRecords`, `isPlateau`, `weeklyCategoryRows` | Analyse-Reiter |
| `validatePlan` | Prüft eingefügte JSON-Pläne, deutsche Fehlermeldungen |

## Roadmap

- **Phase 2:** Helio Strap → Apple Health → iOS-Kurzbefehl → `/api/ingest/health` (Tabelle `daily_health` existiert), Health-Seite, Morgen-Ampel
- **Phase 3:** HM-Prognose (Riegel + VDOT), 4×4-Auswertung (`run_intervals` existiert), regelbasierte Tipps
- **Phase 4 (optional):** Wochenzusammenfassung per Claude-API
