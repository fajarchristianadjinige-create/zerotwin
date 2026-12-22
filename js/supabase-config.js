// =============================================================================
// KONFIGURASI SUPABASE
// Ganti kedua nilai di bawah ini dengan Project URL dan Anon Public Key
// dari Supabase Dashboard -> Settings -> API.
// =============================================================================
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

export const SUPABASE_URL = 'GANTI_DENGAN_SUPABASE_URL';
export const SUPABASE_ANON_KEY = 'GANTI_DENGAN_SUPABASE_ANON_KEY';
export const STORAGE_BUCKET = 'product-images';

export const isConfigured =
  SUPABASE_URL.startsWith('https://') &&
  !SUPABASE_URL.includes('GANTI_DENGAN') &&
  !SUPABASE_ANON_KEY.includes('GANTI_DENGAN') &&
  SUPABASE_ANON_KEY.length > 20;

export const supabase = isConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;
