import { createClient } from '@supabase/supabase-js';

// Replace these values with your own Supabase project URL and publishable key
const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://nwitmbknbmwlsjbcabyc.supabase.co';
const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_dVHAhTmZYRzv9ruWhxqYlw_vOtdMn_x';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

export default supabase;
