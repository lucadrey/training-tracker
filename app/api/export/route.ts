import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { toCsv } from "@/lib/csv";
import { EXPORT_TABLES, type ExportTable } from "@/lib/export";
import { today } from "@/lib/calc";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const table = new URL(request.url).searchParams.get("table") as ExportTable | "plan" | null;
  if (table === "plan") {
    const { data } = await supabase.from("training_plans").select("plan").eq("active", true).maybeSingle();
    return new NextResponse(JSON.stringify(data?.plan ?? null, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="trainingsplan-${today()}.json"`,
      },
    });
  }
  if (!table || !EXPORT_TABLES.includes(table)) {
    return NextResponse.json({ error: "unknown table" }, { status: 400 });
  }

  let rows: Record<string, unknown>[] = [];
  let columns: string[] | undefined;

  if (table === "sets") {
    const { data, error } = await supabase
      .from("sets")
      .select("id, workout_id, set_index, set_type, technique, reps, weight_kg, duration_s, distance_m, rpe, workouts(date), exercises(name, measure)")
      .order("created_at");
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    rows = (data ?? []).map((s) => {
      const w = s.workouts as unknown as { date: string } | null;
      const e = s.exercises as unknown as { name: string; measure: string } | null;
      return { ...s, workouts: undefined, exercises: undefined, date: w?.date, exercise: e?.name, measure: e?.measure };
    });
    columns = ["date", "exercise", "measure", "set_index", "set_type", "technique", "reps", "weight_kg", "duration_s", "distance_m", "rpe", "workout_id", "id"];
  } else if (table === "runs") {
    const { data, error } = await supabase.from("runs").select("*, workouts(date, notes)");
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    rows = (data ?? [])
      .map((r) => {
        const w = r.workouts as unknown as { date: string; notes: string | null } | null;
        return { ...r, workouts: undefined, date: w?.date, notes: w?.notes };
      })
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
    columns = ["date", "run_type", "distance_km", "duration_s", "avg_hr", "max_hr", "notes", "workout_id"];
  } else {
    const order = table === "workouts" ? "date" : table === "exercises" ? "name" : "user_id";
    const { data, error } = await supabase.from(table).select("*").order(order);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    rows = (data ?? []).map((r) => {
      const { user_id: _uid, ...rest } = r as Record<string, unknown>;
      void _uid;
      return rest;
    });
  }

  // BOM so Excel opens umlauts correctly
  const body = "﻿" + toCsv(rows, columns);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="training-${table}-${today()}.csv"`,
    },
  });
}
