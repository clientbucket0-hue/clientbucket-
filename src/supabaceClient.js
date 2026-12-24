import { createClient } from '@supabase/supabase-js';

const DEFAULT_SUPABASE_URL = 'https://nwitmbknbmwlsjbcabyc.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_dVHAhTmZYRzv9ruWhxqYlw_vOtdMn_x';

function normalizeEnvValue(raw) {
  if (typeof raw !== 'string') return '';
  let value = raw.trim();
  while (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'")) ||
    (value.startsWith('(') && value.endsWith(')'))
  ) {
    value = value.slice(1, -1).trim();
  }
  return value;
}

function resolveSupabaseUrl(raw) {
  const cleaned = normalizeEnvValue(raw);
  if (!cleaned) return DEFAULT_SUPABASE_URL;

  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
  } catch {
    // Fall back to default URL when the env value is malformed.
  }

  return DEFAULT_SUPABASE_URL;
}

// Uses VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (or VITE_SUPABASE_PUBLISHABLE_KEY)
// when configured in the environment.
const SUPABASE_URL = resolveSupabaseUrl(import.meta.env.VITE_SUPABASE_URL);
const SUPABASE_KEY =
  normalizeEnvValue(
    import.meta.env.VITE_SUPABASE_ANON_KEY ||
      import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  ) || DEFAULT_SUPABASE_KEY;

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

export default supabase;
