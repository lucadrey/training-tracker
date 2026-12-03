import { requireUser } from "@/lib/supabase/server";
import { getWorkoutList } from "@/lib/queries";
import { WorkoutCard } from "@/components/WorkoutCard";
import { weekStart } from "@/lib/calc";
import { formatDateDe } from "@/lib/labels";
import { getActivePlan } from "@/lib/plan/store";

export const dynamic = "force-dynamic";

export default async function WorkoutsPage() {
  const { supabase } = await requireUser();
  const [workouts, plan] = await Promise.all([getWorkoutList(supabase, { limit: 200 }), getActivePlan(supabase)]);
  const dayNames = Object.fromEntries((plan?.plan.days ?? []).map((d) => [d.id, d.name]));

  const groups = new Map<string, typeof workouts>();
  for (const w of workouts) {
    const key = weekStart(w.date);
    groups.set(key, [...(groups.get(key) ?? []), w]);
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="h1">Verlauf</h1>
      {workouts.length === 0 && <p className="card text-muted">Noch keine Workouts.</p>}
      {[...groups].map(([week, list]) => (
        <section key={week} className="flex flex-col gap-2">
          <h2 className="text-xs uppercase tracking-wide text-muted">
            Woche ab {formatDateDe(week, { day: "2-digit", month: "2-digit", year: "numeric" })}
          </h2>
          {list.map((w) => (
            <WorkoutCard key={w.id} w={w} dayNames={dayNames} />
          ))}
        </section>
      ))}
    </div>
  );
}
