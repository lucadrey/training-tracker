import { requireUser } from "@/lib/supabase/server";
import { ensureActivePlan } from "@/lib/plan/store";
import { PlanEditor } from "@/components/plan/PlanEditor";

export const dynamic = "force-dynamic";

export default async function PlanPage() {
  const { supabase } = await requireUser();
  const row = await ensureActivePlan(supabase);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="h1">Trainingsplan</h1>
        <p className="text-sm text-muted">Tag antippen zum Bearbeiten, ▶ zum direkten Start.</p>
      </div>
      {row ? <PlanEditor row={row} /> : <p className="card text-danger">Plan konnte nicht geladen werden.</p>}
    </div>
  );
}
