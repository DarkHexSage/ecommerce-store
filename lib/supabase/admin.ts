import { createClient as createSupabaseClient } from '@supabase/supabase-js';

// ADMIN CLIENT — bypasses Row Level Security entirely.
// Only ever import this inside server-only code: API routes / route
// handlers (app/api/**) that run on the server. NEVER import this in a
// Client Component or anything bundled for the browser — the service role
// key must never reach the client.
export function createAdminClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}
