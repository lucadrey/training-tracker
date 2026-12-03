/**
 * Supabase project URL without trailing slashes or API paths. The dashboard
 * also shows e.g. "https://xyz.supabase.co/rest/v1/" – pasting that into the
 * env variable breaks auth ("Invalid path specified in request URL").
 */
export function normalizeSupabaseUrl(raw: string | undefined): string {
  return (raw ?? "")
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/(rest|auth|storage|realtime|functions|graphql)\/v1$/i, "")
    .replace(/\/+$/, "");
}

// NEXT_PUBLIC_* must be referenced literally so Next.js inlines them in the browser bundle
export const SUPABASE_URL = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
export const SUPABASE_ANON_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
