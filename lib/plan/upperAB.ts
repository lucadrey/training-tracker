import type { Plan } from "./types";

const WARMUP = ["Band Pull-Aparts 2x15", "Schulterkreisen", "10 Liegestütze"];

/** Luca's Upper A/B plan – default plan for a new account. */
export const UPPER_AB: Plan = {
  program: "upper_ab",
  name: "Upper A/B",
  version: 1,
  unit: "kg",
  rules: {
    topSetRir: { min: 0, max: 1 },
    failureOnlyOn: ["isolation", "machine"],
    progression: { type: "double", incrementCompoundKg: 2.5, incrementIsolationKg: { min: 1, max: 2 } },
    deloadEveryWeeks: { min: 5, max: 6 },
    deload: { noFailure: true, noTechniques: true },
  },
  reentryPhases: [
    { week: 1, loadPct: 85, setsFactor: 0.67, rir: { min: 2, max: 3 }, techniques: false },
    { week: 2, loadPct: 95, setsFactor: 1.0, rir: { min: 1, max: 2 }, techniques: "last_set_only" },
    { week: 3, loadPct: 100, setsFactor: 1.0, rir: null, techniques: true },
  ],
  days: [
    {
      id: "upper_a",
      name: "Upper A – Heavy Day",
      durationMin: 55,
      warmup: WARMUP,
      exercises: [
        {
          id: "weighted_dips", name: "Dips mit Gewicht", order: 1, superset: null,
          category: "compound", loadType: "added", restSec: { min: 120, max: 180 }, appCategory: "push",
          warmupSets: [{ reps: 8, load: 0 }, { reps: 5, load: 20 }, { reps: 3, load: 40 }, { reps: 1, load: 50 }],
          sets: [
            { type: "top", reps: { min: 3, max: 5 }, load: 60, technique: null },
            { type: "backoff", amrap: true, load: 50, technique: null },
            { type: "backoff", amrap: true, load: 50, technique: null },
          ],
          progression: { trigger: "top_set_reps", targetReps: 5, incrementKg: 2.5 },
        },
        {
          id: "weighted_pullups", name: "Klimmzüge mit Gewicht", order: 2, superset: null,
          category: "compound", loadType: "added", restSec: { min: 120, max: 180 }, appCategory: "pull",
          warmupSets: [{ reps: 6, load: 0 }, { reps: 4, load: 15 }, { reps: 2, load: 25 }],
          sets: [
            { type: "top", reps: { min: 3, max: 5 }, load: 32.5, technique: null },
            { type: "backoff", amrap: true, load: 27.5, technique: null },
            { type: "backoff", amrap: true, load: 27.5, technique: null },
          ],
          progression: { trigger: "top_set_reps", targetReps: 5, incrementKg: 2.5 },
        },
        {
          id: "incline_db_press", name: "Schrägbank-KH-Drücken", order: 3, superset: "A3",
          category: "compound", loadType: "absolute", restSec: 60, appCategory: "push",
          warmupSets: [{ reps: 10, load: null }],
          sets: [
            { type: "working", reps: { min: 8, max: 10 }, load: null, technique: null },
            { type: "working", reps: { min: 8, max: 10 }, load: null, technique: "rest_pause" },
          ],
        },
        {
          id: "cable_row", name: "Kabelrudern", order: 4, superset: "A3",
          category: "machine", loadType: "absolute", restSec: 60, appCategory: "pull",
          sets: [
            { type: "working", reps: { min: 10, max: 12 }, load: null, technique: null },
            { type: "working", reps: { min: 10, max: 12 }, load: null, technique: "drop_set", dropPct: 30 },
          ],
        },
        {
          id: "incline_curl", name: "Incline Curl", order: 5, superset: "A4",
          category: "isolation", loadType: "absolute", restSec: 45, appCategory: "isolation",
          sets: [
            { type: "working", reps: { min: 10, max: 12 }, load: null, technique: null },
            { type: "working", reps: { min: 10, max: 12 }, load: null, technique: null },
            { type: "working", reps: { min: 10, max: 12 }, load: null, technique: "drop_set" },
          ],
        },
        {
          id: "overhead_triceps_cable", name: "Overhead-Trizeps (Kabel)", order: 6, superset: "A4",
          category: "isolation", loadType: "absolute", restSec: 45, appCategory: "isolation",
          sets: [
            { type: "working", reps: { min: 10, max: 12 }, load: null, technique: null },
            { type: "working", reps: { min: 10, max: 12 }, load: null, technique: null },
            { type: "working", reps: { min: 10, max: 12 }, load: null, technique: "drop_set" },
          ],
        },
        {
          id: "lateral_raise", name: "Seitheben", order: 7, superset: null,
          category: "isolation", loadType: "absolute", restSec: 45, appCategory: "isolation",
          sets: [
            { type: "working", reps: { min: 15, max: 20 }, load: null, technique: null },
            { type: "working", reps: { min: 15, max: 20 }, load: null, technique: null },
            { type: "working", reps: { min: 15, max: 20 }, load: null, technique: "myo_reps", myoRounds: 3, myoReps: 5 },
          ],
        },
      ],
    },
    {
      id: "upper_b",
      name: "Upper B – Pump Day",
      durationMin: 55,
      warmup: WARMUP,
      exercises: [
        {
          id: "bench_press", name: "Bankdrücken", order: 1, superset: null,
          category: "compound", loadType: "absolute", restSec: { min: 120, max: 180 }, appCategory: "push",
          warmupSets: [{ reps: 10, load: 40 }, { reps: 5, load: 60 }, { reps: 3, load: 80 }, { reps: 1, load: 90 }],
          sets: [
            { type: "top", reps: { min: 5, max: 8 }, load: null, technique: null },
            { type: "backoff", amrap: true, load: null, loadPctOfTop: 85, technique: null },
            { type: "backoff", amrap: true, load: null, loadPctOfTop: 85, technique: null },
          ],
          progression: { trigger: "top_set_reps", targetReps: 8, incrementKg: 2.5 },
        },
        {
          id: "bw_pullups", name: "Klimmzüge KG o. Latzug", order: 2, superset: null,
          category: "compound", loadType: "bodyweight_or_absolute", restSec: 90, appCategory: "pull",
          sets: [
            { type: "working", amrap: true, load: 0, technique: null },
            { type: "working", amrap: true, load: 0, technique: null },
            { type: "working", amrap: true, load: 0, technique: "rest_pause" },
          ],
        },
        {
          id: "bw_dips", name: "Dips KG o. Brustpresse", order: 3, superset: "B3",
          category: "compound", loadType: "bodyweight_or_absolute", restSec: 60, appCategory: "push",
          sets: [
            { type: "working", amrap: true, load: 0, technique: null },
            { type: "working", amrap: true, load: 0, technique: null },
          ],
        },
        {
          id: "db_row_single", name: "KH-Rudern einarmig", order: 4, superset: "B3",
          category: "compound", loadType: "absolute", perSide: true, restSec: 60, appCategory: "pull",
          sets: [
            { type: "working", reps: { min: 10, max: 12 }, load: null, technique: null },
            { type: "working", reps: { min: 10, max: 12 }, load: null, technique: null },
          ],
        },
        {
          id: "lateral_raise", name: "Seitheben", order: 5, superset: null,
          category: "isolation", loadType: "absolute", restSec: 45, appCategory: "isolation",
          sets: [
            { type: "working", reps: { min: 15, max: 20 }, load: null, technique: null },
            { type: "working", reps: { min: 15, max: 20 }, load: null, technique: null },
            { type: "working", reps: { min: 15, max: 20 }, load: null, technique: "mechanical_drop", dropSequence: ["cable", "dumbbell", "partials"] },
          ],
        },
        {
          id: "ez_curl", name: "SZ-Curl", order: 6, superset: "B5",
          category: "isolation", loadType: "absolute", restSec: 0, appCategory: "isolation",
          sets: [
            { type: "working", reps: { min: 8, max: 12 }, load: null, technique: null },
            { type: "working", reps: { min: 8, max: 12 }, load: null, technique: null },
            { type: "working", reps: { min: 8, max: 12 }, load: null, technique: "21s" },
          ],
        },
        {
          id: "skullcrusher", name: "Skullcrusher", order: 7, superset: "B5",
          category: "isolation", loadType: "absolute", restSec: 60, appCategory: "isolation",
          sets: [
            { type: "working", reps: { min: 10, max: 12 }, load: null, technique: null },
            { type: "working", reps: { min: 10, max: 12 }, load: null, technique: null },
            { type: "working", reps: { min: 10, max: 12 }, load: null, technique: "drop_set" },
          ],
        },
        {
          id: "ab_wheel", name: "Ab Wheel", order: 8, superset: null, optional: true,
          category: "isolation", loadType: "bodyweight", restSec: 60, appCategory: "core", measure: "reps_only",
          sets: [
            { type: "working", amrap: true, load: null, technique: null },
            { type: "working", amrap: true, load: null, technique: null },
          ],
        },
      ],
    },
  ],
};
