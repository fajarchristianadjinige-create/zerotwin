// =============================================================================
// KONFIGURASI SUPABASE — SUDAH TERHUBUNG KE PROYEK ANDA
// Menggunakan Supabase Project URL & Publishable Key (aman di frontend selama RLS aktif).
// =============================================================================
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

export const SUPABASE_URL = 'https://mtmnnzrvzqqyzebdctvz.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_XbuT5odzgus6uPR8tjHQUQ_RZ9hMY5J';
export const STORAGE_BUCKET = 'product-images';

export const isConfigured =
  SUPABASE_URL.startsWith('https://') &&
  !SUPABASE_URL.includes('GANTI_DENGAN') &&
  !SUPABASE_ANON_KEY.includes('GANTI_DENGAN') &&
  SUPABASE_ANON_KEY.length > 20;

export const supabase = isConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;
