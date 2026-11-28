// src/lib/supabase/client.ts
// One shared Supabase client for the browser. Phase 6 (login) will reuse it.
// Only PUBLIC_ variables are used here. NEVER put the service_role/secret key in this project.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.PUBLIC_SUPABASE_URL as string | undefined;
const key = import.meta.env.PUBLIC_SUPABASE_ANON_KEY as string | undefined;

export const supabase = url && key ? createClient(url, key) : null;