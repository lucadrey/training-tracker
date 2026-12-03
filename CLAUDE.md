# Projekt: Training & Health Tracker

Persönliche, mobile-first Web-App, um Krafttraining und Läufe zu loggen, Fortschritt auszuwerten und später Gesundheitsdaten (Amazfit Helio Strap → Apple Health) sowie Laufprognosen zu integrieren.

Single-User-App für mich (Luca). Kein Startup, aber sauber genug gebaut, dass ich sie im Lebenslauf / auf GitHub zeigen kann.

---

## Arbeitsweise für Claude Code

- **Nur Phase 1 bauen**, bis ich explizit Phase 2 freigebe. Architektur trotzdem so anlegen, dass Phase 2/3 ohne Umbau andocken.
- Vor größeren Entscheidungen (neue Library, Schemaänderung, Abweichung vom Stack) **kurz fragen**.
- In kleinen, lauffähigen Schritten arbeiten; nach jedem Schritt kurz sagen, was ich testen soll.
- Ich bin kein Profi-Entwickler: Setup-Schritte, die ich selbst machen muss (Accounts, Env-Variablen, Deployment), **Schritt für Schritt** erklären.
- Alle Berechnungen (e1RM, Pace, Prognosen, Ampel) als **reine Funktionen** in `lib/calc/` mit Unit-Tests.
- Code, Variablen, Commits: Englisch. **UI-Texte: Deutsch.**
- README mit Setup-Anleitung aktuell halten.

---

## Tech-Stack (kostenlos)

| Bereich | Wahl |
|---|---|
| Framework | Next.js (App Router) + TypeScript |
| Styling | Tailwind CSS, Dark Mode als Standard |
| Charts | Recharts |
| Datenbank & Auth | Supabase (Free Tier), Postgres, Row Level Security |
| Hosting | Vercel (Free Tier) |
| Mobile | PWA (Manifest + Icons), auf iPhone zum Home-Bildschirm hinzufügbar |
| Tests | Vitest für `lib/calc/` |

Keine KI-Anbindung in Phase 1–3. Claude-API ist nur eine spätere Option (Phase 4).

---

## Kontext: mein Training

- Ziel: Hybrid-Athlet: Ausdauer + Schnellkraft, Muskelmasse im Oberkörper halten
- Laufziel: Halbmarathon **1:40** im Oktober 2027 (aktuelle PB 1:49:44, Okt 2026)
- 2–3× Gym pro Woche (Push / Pull / Legs als getrennte Tage), 2–3 Läufe pro Woche
- Laufeinheiten: lockere Läufe (Zone 2), lange Läufe, **Norwegian 4×4** (VO2max), gelegentlich Tempo
- Hauptübungen: gewichtete Klimmzüge, gewichtete Dips, Kniebeuge, rumänisches Kreuzheben, Bankdrücken, Bizepscurls, Kettlebell Press / Push Press, Plank Drag, Plyos (Box Jumps, Sprünge)

---

## Phase 1: Training loggen & Fortschritt sehen (JETZT BAUEN)

### Features

1. **Workout starten**: Typ wählen (Kraft / Lauf / Plyo / Sonstiges), Datum default heute.
2. **Kraft-Logging, extrem schnell am Handy**:
   - Übung aus Liste wählen (Suche + zuletzt genutzte oben)
   - Sätze mit Wiederholungen + Gewicht; **Werte der letzten Einheit dieser Übung vorausgefüllt**
   - Ein Satz soll in < 10 Sekunden eingetragen sein (große Buttons, +/- Stepper)
   - Optional RPE pro Satz
3. **Lauf-Logging** (manuell): Distanz, Dauer, Ø-Puls, Max-Puls, Lauftyp (locker / lang / 4×4 / Tempo / Wettkampf), Notiz. Pace automatisch berechnet.
4. **Übungsverwaltung**: Übungen anlegen/bearbeiten mit Kategorie und Messart.
5. **Fortschritt pro Übung**: Verlauf von geschätztem 1RM und bestem Satz, Tabelle der letzten Einheiten.
6. **Laufübersicht**: Wochenkilometer (Balken), Pace-Verlauf nach Lauftyp, **Pace bei Puls** (Effizienz) für lockere Läufe.
7. **Dashboard (Startseite)**: Einheiten diese Woche, Wochenkilometer, letzte 3 Workouts, Button „Workout starten".
8. **Einstellungen**: Körpergewicht, HFmax, Ruhepuls, Rennziel (Distanz, Zielzeit, Datum).
9. **CSV-Export** aller Daten (meine Daten gehören mir).

### Seed-Daten

Die Übungen aus „Kontext: mein Training" als Startliste anlegen.

---

## Datenmodell

```
user_settings
  user_id (PK, FK auth.users)
  body_weight_kg, hr_max, hr_rest
  goal_distance_km, goal_time_s, goal_date

exercises
  id, user_id, name
  category: push | pull | legs | core | plyo | isolation | other
  measure: weight_reps | bodyweight_plus_weight | reps_only | time | distance
  archived (bool)

workouts
  id, user_id, date, type: strength | run | plyo | other
  duration_min, rpe, notes, created_at

sets
  id, workout_id, exercise_id, set_index
  reps, weight_kg, duration_s, rpe

runs
  workout_id (PK/FK), distance_km, duration_s
  avg_hr, max_hr
  run_type: easy | long | interval_4x4 | tempo | race | other

run_intervals            -- vorbereitet für Phase 3, in Phase 1 optional
  id, run_id, idx, duration_s, avg_hr

daily_health             -- Tabelle schon anlegen, befüllt ab Phase 2
  user_id, date (PK zusammen)
  hrv_ms, resting_hr, sleep_min, source, raw (jsonb)
```

RLS: Jede Tabelle nur für `auth.uid() = user_id` lesbar/schreibbar.

**Wichtig bei `bodyweight_plus_weight`** (Klimmzüge, Dips): Für das e1RM **Körpergewicht + Zusatzgewicht** rechnen, in der UI aber das Zusatzgewicht anzeigen.

---

## Berechnungen (`lib/calc/`)

| Funktion | Formel / Logik |
|---|---|
| `e1rm(weight, reps)` | Epley: `w × (1 + reps/30)`; nur für reps ≤ 12 sinnvoll, sonst kennzeichnen |
| `pace(distanceKm, durationS)` | s/km, Anzeige mm:ss |
| `efficiency(distanceKm, durationS, avgHr)` | Geschwindigkeit (m/min) ÷ Ø-Puls. Steigt der Wert bei lockeren Läufen, wird die Ausdauer besser |
| `weeklyVolume(sets)` | Sätze pro Kategorie und Woche |
| `hrZones(hrMax)` | Z1 < 60 %, Z2 60–75 %, Z3 75–85 %, Z4 85–92 %, Z5 > 92 % HFmax |

---

## Phase 2: Helio-Daten (ERST NACH FREIGABE)

**Datenweg:** Helio Strap → Zepp-App → **Apple Health** → iOS-Kurzbefehl (täglich morgens automatisiert) → `POST /api/ingest/health` → `daily_health`.

- Endpoint mit Bearer-Token aus Env-Variable `INGEST_SECRET` absichern.
- Payload: `{ date, hrv_ms, resting_hr, sleep_min }`, Upsert pro Datum.
- Anleitung für den Kurzbefehl in `docs/ios-shortcut.md` (Schritt für Schritt, Aktionen „Health-Beispiele suchen" → „Inhalte von URL abrufen").
- **Achtung:** Apple Health speichert HRV als **SDNN**, nicht RMSSD. Werte sind nur mit sich selbst vergleichbar, nicht mit Zepp-Anzeige oder Literaturwerten. Im UI so kennzeichnen.

**Health-Seite:**
- HRV und Ruhepuls: Tageswerte + **gleitender 7-Tage-Schnitt** + Baseline (Ø der letzten 60 Tage)
- Schlafdauer als Balken, Ziellinie 8 h
- **Morgen-Ampel** auf dem Dashboard:
  - 🟢 HRV-7d im Normalbereich (≥ Baseline − 0,5 SD) und Ruhepuls ≤ Baseline + 5
  - 🟡 eins von beiden auffällig → „Training ja, aber locker"
  - 🔴 beides auffällig an ≥ 2 Tagen in Folge → „Ruhetag"
  - Ampel erst anzeigen, wenn ≥ 14 Tage Daten vorhanden sind; vorher „Baseline wird aufgebaut".

---

## Phase 3: Prognosen & Tipps (ERST NACH FREIGABE)

- **Halbmarathon-Prognose** aus den besten Läufen der letzten 6 Wochen (≥ 5 km, Typ tempo/race/long):
  - Riegel: `T2 = T1 × (D2/D1)^1.06`
  - zusätzlich VDOT nach Daniels; Spanne aus beiden anzeigen
  - Verlauf der Prognose über Zeit + Abstand zum Ziel (1:40)
- **4×4-Auswertung:** Pro Intervall Ø-Puls in % HFmax; Ziel 85–95 %. Anzeige, ob Einheit „im Zielbereich" war.
- **Regelbasierte Tipps** (kein KI), z. B.:
  - Lockere Läufe zu schnell (Ø-Puls > 75 % HFmax) → Hinweis
  - Wochenkilometer +> 10 % gegenüber 4-Wochen-Schnitt → Belastungswarnung
  - Übung seit 4 Einheiten ohne e1RM-Steigerung → Plateau-Hinweis
  - Ampel rot + Intervall geplant → Hinweis „heute locker"

## Phase 4 (optional, später)

Wöchentliche Zusammenfassung als Text über die Claude-API.

---

## Definition of Done Phase 1

- [ ] Läuft lokal und auf Vercel, Login per Supabase (Magic Link)
- [ ] Am iPhone als PWA installierbar, Logging per Daumen bedienbar
- [ ] Kraft- und Lauf-Workouts anlegen, bearbeiten, löschen
- [ ] Fortschrittsgraph pro Übung + Laufübersicht funktioniert
- [ ] Unit-Tests für alle `lib/calc/`-Funktionen grün
- [ ] CSV-Export funktioniert
- [ ] README erklärt Setup von null
