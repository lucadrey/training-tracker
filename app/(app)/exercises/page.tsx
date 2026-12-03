import { requireUser } from "@/lib/supabase/server";
import { getExercises } from "@/lib/queries";
import { ExerciseManager } from "@/components/ExerciseManager";

export const dynamic = "force-dynamic";

export default async function ExercisesPage() {
  const { supabase } = await requireUser();
  const exercises = await getExercises(supabase, true);
  return <ExerciseManager exercises={exercises} />;
}
