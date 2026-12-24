import { supabase, STORAGE_BUCKET } from '../supabase-config.js';
import { getAppSettings, clearSettingsCache, applyBrandToElements } from '../settings-loader.js';
import { escapeHtml, showToast } from '../utils.js';

export async function renderPengaturan(container, { role }) {
  if (role !== 'owner') {
    container.innerHTML = `<div class="p-8 bg-rose-50 rounded-2xl text-rose-700 text-sm font-semibold">Halaman Pengaturan Website hanya dapat diakses oleh Owner.</div>`;
    return;
  }

  container.innerHTML = `<div class="py-12 text-center text-sm text-slate-500">Memuat Pengaturan Website...</div>`;
  const s = await getAppSettings(true);

  container.innerHTML = `
    <div class="mb-6">
      <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Pengaturan Website &amp; Template WhatsApp</h1>
      <p class="text-xs text-slate-500 mt-0.5">Ubah nama brand, logo website, nomor WhatsApp Admin, dan semua template pesan WhatsApp langsung tanpa mengedit kode.</p>
    </div>

    <form id="form-settings" class="space-y-6 max-w-4xl">
      <!-- Identitas Brand & Logo -->
      <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h2 class="font-bold text-sm text-slate-900">Identitas Brand &amp; Logo Website</h2>
        <div class="flex flex-col sm:flex-row gap-5 items-start">
          <div class="w-20 h-20 rounded-2xl bg-slate-900 text-white font-extrabold text-2xl flex items-center justify-center overflow-hidden shrink-0 border border-slate-200">
            ${s.logo_url ? `<img id="preview-logo" src="${escapeHtml(s.logo_url)}" class="w-full h-full object-cover" />` : `<span id="preview-logo-fallback">Z</span>`}
          </div>
          <div class="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Nama Website / Brand</label>
              <input name="brand_name" required value="${escapeHtml(s.brand_name)}" class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Nomor WhatsApp Admin (628...)</label>
              <input name="whatsapp_number" required value="${escapeHtml(s.whatsapp_number)}" class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-xs font-semibold text-slate-700 mb-1">Tagline Website</label>
              <input name="brand_tagline" value="${escapeHtml(s.brand_tagline)}" class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-xs font-semibold text-slate-700 mb-1">Upload Logo Baru (PNG/JPG/WebP, opsional)</label>
              <input name="logo_file" type="file" accept="image/*" class="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs bg-slate-50" />
            </div>
          </div>
        </div>
      </div>

      <!-- Template WhatsApp -->
      <div class="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div>
          <h2 class="font-bold text-sm text-slate-900">Semua Template Pesan WhatsApp</h2>
          <p class="text-[11px] text-slate-500 mt-1">
            Variabel otomatis yang bisa dipakai:
            <code class="px-1.5 py-0.5 rounded bg-slate-100">{nama}</code>
            <code class="px-1.5 py-0.5 rounded bg-slate-100">{no_order}</code>
            <code class="px-1.5 py-0.5 rounded bg-slate-100">{daftar_item}</code>
            <code class="px-1.5 py-0.5 rounded bg-slate-100">{total}</code>
            <code class="px-1.5 py-0.5 rounded bg-slate-100">{metode}</code>
            <code class="px-1.5 py-0.5 rounded bg-slate-100">{alamat}</code>
            <code class="px-1.5 py-0.5 rounded bg-slate-100">{no_wa}</code>
            <code class="px-1.5 py-0.5 rounded bg-slate-100">{kurir}</code>
            <code class="px-1.5 py-0.5 rounded bg-slate-100">{resi}</code>
            <code class="px-1.5 py-0.5 rounded bg-slate-100">{brand}</code>
          </p>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">1. Template Checkout Katalog Publik</label>
          <textarea name="wa_tpl_checkout" rows="5" class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono">${escapeHtml(s.wa_tpl_checkout)}</textarea>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">2. Template Follow-Up Tagihan / Konfirmasi Bayar</label>
          <textarea name="wa_tpl_tagih" rows="3" class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono">${escapeHtml(s.wa_tpl_tagih)}</textarea>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">3. Template Kirim Nomor Resi</label>
          <textarea name="wa_tpl_resi" rows="3" class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono">${escapeHtml(s.wa_tpl_resi)}</textarea>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">4. Template Promo / Repeat Customer (CRM)</label>
          <textarea name="wa_tpl_promo" rows="3" class="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono">${escapeHtml(s.wa_tpl_promo)}</textarea>
        </div>
      </div>

      <button id="btn-save-settings" type="submit" class="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm px-6 py-2.5 transition shadow-sm">
        Simpan Pengaturan Website
      </button>
    </form>
  `;

  container.querySelector('#form-settings').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = container.querySelector('#btn-save-settings');
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';

    const fd = new FormData(e.target);
    let logoUrl = s.logo_url || '';
    const logoFile = fd.get('logo_file');
    if (logoFile && logoFile.size > 0) {
      const ext = logoFile.name.split('.').pop();
      const path = `branding/logo-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from(STORAGE_BUCKET).upload(path, logoFile, { upsert: true });
      if (upErr) {
        btn.disabled = false;
        btn.textContent = 'Simpan Pengaturan Website';
        return showToast('Gagal upload logo: ' + upErr.message, 'error');
      }
      logoUrl = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl;
    }

    const payload = {
      id: 'default',
      brand_name: fd.get('brand_name').trim(),
      brand_tagline: fd.get('brand_tagline').trim(),
      whatsapp_number: fd.get('whatsapp_number').replace(/[^0-9]/g, ''),
      logo_url: logoUrl || null,
      wa_tpl_checkout: fd.get('wa_tpl_checkout'),
      wa_tpl_tagih: fd.get('wa_tpl_tagih'),
      wa_tpl_resi: fd.get('wa_tpl_resi'),
      wa_tpl_promo: fd.get('wa_tpl_promo'),
    };

    const { error } = await supabase.from('app_settings').upsert(payload, { onConflict: 'id' });
    btn.disabled = false;
    btn.textContent = 'Simpan Pengaturan Website';

    if (error) return showToast('Gagal menyimpan pengaturan: ' + error.message, 'error');

    clearSettingsCache();
    const updated = await getAppSettings(true);
    applyBrandToElements(updated);
    document.title = updated.brand_name || 'SIM ZEROTWIN';
    showToast('Pengaturan website & template WA berhasil diperbarui!', 'success');
    renderPengaturan(container, { role });
  });
}
