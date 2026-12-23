// =============================================================================
// KONFIGURASI SUPABASE & WHATSAPP BUSINESS — SIM ZEROTWIN
// =============================================================================
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

export const SUPABASE_URL = 'https://hqpkhxwlasnczdyctpcb.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_qnawGdqkUb2-voLRnYrZHw_yhynlob8';
export const STORAGE_BUCKET = 'product-images';

// Ganti dengan nomor WhatsApp Business Anda (awali dengan 62, tanpa tanda + atau spasi)
export const WHATSAPP_NUMBER = '62895339584699';

export const isConfigured =
  SUPABASE_URL.startsWith('https://') &&
  !SUPABASE_URL.includes('GANTI_DENGAN') &&
  !SUPABASE_ANON_KEY.includes('GANTI_DENGAN') &&
  SUPABASE_ANON_KEY.length > 20;

export const supabase = isConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;
