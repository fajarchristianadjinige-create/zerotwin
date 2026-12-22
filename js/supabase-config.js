// =============================================================================
// KONFIGURASI SUPABASE
// Ganti kedua nilai di bawah ini dengan Project URL dan Anon Public Key
// dari Supabase Dashboard -> Settings -> API.
// =============================================================================
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

export const SUPABASE_URL = 'https://mtmnnzrvzqqyzebdctvz.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_XbuT5odzgus6uPR8tjHQUQ_RZ9hMY5J';
export const STORAGE_BUCKET = 'product-images';

export const isConfigured =
  SUPABASE_URL.startsWith('https://mtmnnzrvzqqyzebdctvz.supabase.co') &&
  !SUPABASE_URL.includes('sb_publishable_XbuT5odzgus6uPR8tjHQUQ_RZ9hMY5J') &&
  !SUPABASE_ANON_KEY.includes('sb_publishable_XbuT5odzgus6uPR8tjHQUQ_RZ9hMY5J') &&
  SUPABASE_ANON_KEY.length > 20;

export const supabase = isConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;