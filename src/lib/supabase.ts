import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const syncConfigured = Boolean(url && key);

let client: SupabaseClient | undefined;
export function supabase() {
  if (!url || !key) throw new Error("Supabase sync is not configured");
  // Only the publishable or legacy anon key belongs in the browser.
  return client ??= createClient(url, key, {
    auth: { flowType: "pkce", storageKey: "ibd-journal-auth-v1" },
  });
}
