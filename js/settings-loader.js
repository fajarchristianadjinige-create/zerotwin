import { supabase, DEFAULT_WHATSAPP_NUMBER } from './supabase-config.js';

export const DEFAULT_SETTINGS = {
  id: 'default',
  brand_name: 'ZEROTWIN',
  brand_tagline: 'UNPREDICTABLE — Back to Zero, Beyond Time',
  logo_url: '',
  whatsapp_number: DEFAULT_WHATSAPP_NUMBER,
  wa_tpl_checkout:
    'Halo Admin {brand}, saya sudah membuat pesanan dari katalog:\n\n{daftar_item}\n\nTotal: {total}\nMetode Bayar: {metode}\nNama: {nama}\nNo. WA: {no_wa}\nAlamat: {alamat}\n\nStatus: Menunggu Pembayaran. Mohon info konfirmasi pembayaran. Terima kasih!',
  wa_tpl_tagih:
    'Halo {nama}, mengingatkan kembali pesanan {brand} Anda ({no_order}) senilai {total} masih menunggu pembayaran. Mohon konfirmasi agar pesanan segera kami proses.',
  wa_tpl_resi:
    'Halo {nama}, pesanan {brand} Anda ({no_order}) telah dikirim melalui {kurir} dengan nomor resi: {resi}. Terima kasih sudah berbelanja!',
  wa_tpl_promo:
    'Halo {nama}, ada koleksi & penawaran terbaru dari {brand}! Yuk cek katalog kami sebelum ukuran favorit Anda habis.',
};

let cachedSettings = null;

export async function getAppSettings(forceRefresh = false) {
  if (cachedSettings && !forceRefresh) return cachedSettings;
  if (!supabase) return { ...DEFAULT_SETTINGS };
  const { data } = await supabase.from('app_settings').select('*').eq('id', 'default').maybeSingle();
  cachedSettings = { ...DEFAULT_SETTINGS, ...(data || {}) };
  return cachedSettings;
}

export function clearSettingsCache() {
  cachedSettings = null;
}

export function renderWaTemplate(template, vars = {}) {
  let out = String(template || '');
  Object.entries(vars).forEach(([k, v]) => {
    out = out.replaceAll(`{${k}}`, String(v ?? ''));
  });
  return out;
}

export function applyBrandToElements(settings) {
  const name = settings.brand_name || 'SIM ZEROTWIN';
  document.querySelectorAll('.js-brand-name').forEach((el) => { el.textContent = name; });
  document.querySelectorAll('.js-brand-tagline').forEach((el) => { el.textContent = settings.brand_tagline || ''; });
  document.querySelectorAll('.js-brand-logo').forEach((el) => {
    if (settings.logo_url) {
      el.innerHTML = `<img src="${settings.logo_url}" alt="${name}" class="w-full h-full object-cover rounded-xl" />`;
    } else {
      el.textContent = name.replace(/^SIM\s+/i, '').charAt(0).toUpperCase() || 'Z';
    }
  });
}
