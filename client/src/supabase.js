import { createClient } from "@supabase/supabase-js";

// Publishable key: safe in the browser. Access is enforced by RLS (supabase/migrations).
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_KEY,
  { auth: { persistSession: true, autoRefreshToken: true } }
);
