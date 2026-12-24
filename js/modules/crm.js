import { supabase } from '../supabase-config.js';
import { getAppSettings, renderWaTemplate } from '../settings-loader.js';
import { formatDate, normalizeWaPhone, escapeHtml, showToast, openEditModal } from '../utils.js';

export async function renderCRM(container, { role, userId }) {
  const isOwner = role === 'owner';
  container.innerHTML = `<div class="py-12 text-center text-sm text-slate-500">Memuat data Pelanggan &amp; CRM...</div>`;

  const [settings, { data: customers }, { data: logs }] = await Promise.all([
    getAppSettings(),
    supabase.from('customers').select('*').order('created_at', { ascending: false }),
    supabase.from('crm_interactions').select('*, customer:customers(full_name)').order('created_at', { ascending: false }).limit(40),
  ]);

  const custList = customers || [];
  const logList = logs || [];
  const repeatCount = custList.filter((c) => c.segment === 'repeat').length;
  const vipCount = custList.filter((c) => c.segment === 'vip').length;

  container.innerHTML = `
    <div class="mb-6">
      <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Pelanggan / CRM</h1>
      <p class="text-xs text-slate-500 mt-0.5">Kelola data pelanggan, preferensi, segmen loyalitas, follow-up WhatsApp dinamis, dan catatan interaksi.</p>
    </div>

    <div class="grid grid-cols-3 gap-4 mb-6">
      <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div class="text-xs text-slate-500 font-semibold">Total Pelanggan</div>
        <div class="text-2xl font-extrabold text-slate-900 mt-1">${custList.length}</div>
      </div>
      <div class="bg-white rounded-2xl border border-emerald-200 p-4 shadow-sm">
        <div class="text-xs text-emerald-700 font-semibold">Repeat Customer</div>
        <div class="text-2xl font-extrabold text-emerald-700 mt-1">${repeatCount}</div>
      </div>
      <div class="bg-white rounded-2xl border border-blue-200 p-4 shadow-sm">
        <div class="text-xs text-blue-700 font-semibold">VIP</div>
        <div class="text-2xl font-extrabold text-blue-700 mt-1">${vipCount}</div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
      <form id="form-add-cust" class="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-sm">
        <h2 class="font-bold text-sm text-slate-900">+ Tambah Pelanggan</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input name="full_name" required placeholder="Nama Lengkap" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <input name="phone" required placeholder="No. WhatsApp (08...)" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <input name="city" placeholder="Kota" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <select name="segment" class="rounded-xl border border-slate-200 px-3 py-2 text-xs">
            <option value="baru">Segmen: Baru</option>
            <option value="repeat">Segmen: Repeat</option>
            <option value="vip">Segmen: VIP</option>
          </select>
          <input name="preferences" placeholder="Preferensi ukuran/warna/model" class="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-2" />
        </div>
        <button type="submit" class="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2 transition">Simpan Pelanggan</button>
      </form>

      <form id="form-add-crm-log" class="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-sm">
        <h2 class="font-bold text-sm text-slate-900">+ Catat Log Follow-Up CRM</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select name="customer_id" required class="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-2">
            <option value="">-- Pilih Pelanggan --</option>
            ${custList.map((c) => `<option value="${c.id}">${escapeHtml(c.full_name)} (${escapeHtml(c.phone || '-')})</option>`).join('')}
          </select>
          <select name="interaction_type" class="rounded-xl border border-slate-200 px-3 py-2 text-xs">
            <option value="chat_wa">Chat WA</option>
            <option value="konfirmasi_bayar">Konfirmasi Bayar</option>
            <option value="follow_up_promo">Follow-Up Promo</option>
            <option value="komplain">Komplain</option>
            <option value="lainnya">Lainnya</option>
          </select>
          <input name="next_follow_up" type="date" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <input name="notes" required placeholder="Ringkasan hasil follow-up" class="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-2" />
        </div>
        <button type="submit" class="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 transition">Simpan Log</button>
      </form>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-6">
      <div class="px-5 py-3.5 border-b border-slate-100 font-bold text-sm">Direktori Pelanggan (${custList.length})</div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left">
          <thead class="bg-slate-50 text-slate-500 uppercase text-[10px]">
            <tr>
              <th class="px-4 py-2.5">Nama</th>
              <th class="px-4 py-2.5">No. WA</th>
              <th class="px-4 py-2.5">Kota</th>
              <th class="px-4 py-2.5">Preferensi</th>
              <th class="px-4 py-2.5">Segmen</th>
              <th class="px-4 py-2.5">Kirim Template WA</th>
              <th class="px-4 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${custList.map((c) => {
              const wa = normalizeWaPhone(c.phone);
              const vars = { nama: c.full_name, brand: settings.brand_name, no_order: '-', total: '-', kurir: '-', resi: '-' };
              const linkPromo = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(renderWaTemplate(settings.wa_tpl_promo, vars))}` : '#';
              const linkTagih = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(renderWaTemplate(settings.wa_tpl_tagih, vars))}` : '#';
              return `
                <tr>
                  <td class="px-4 py-2.5 font-bold text-slate-900">${escapeHtml(c.full_name)}</td>
                  <td class="px-4 py-2.5 font-mono">${escapeHtml(c.phone || '-')}</td>
                  <td class="px-4 py-2.5">${escapeHtml(c.city || '-')}</td>
                  <td class="px-4 py-2.5 text-slate-500">${escapeHtml(c.preferences || '-')}</td>
                  <td class="px-4 py-2.5">
                    <select data-seg-id="${c.id}" class="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold">
                      <option value="baru" ${c.segment === 'baru' ? 'selected' : ''}>Baru</option>
                      <option value="repeat" ${c.segment === 'repeat' ? 'selected' : ''}>Repeat</option>
                      <option value="vip" ${c.segment === 'vip' ? 'selected' : ''}>VIP</option>
                    </select>
                  </td>
                  <td class="px-4 py-2.5 whitespace-nowrap space-x-1.5">
                    ${wa ? `
                      <a href="${linkPromo}" target="_blank" rel="noopener" class="inline-block px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold hover:bg-emerald-100">Promo</a>
                      <a href="${linkTagih}" target="_blank" rel="noopener" class="inline-block px-2 py-1 rounded-lg bg-amber-50 text-amber-700 font-semibold hover:bg-amber-100">Tagih</a>
                    ` : '-'}
                  </td>
                  <td class="px-4 py-2.5 text-right whitespace-nowrap space-x-2"><button data-edit-cust="${c.id}" class="text-blue-600 hover:underline font-semibold">Edit</button>${isOwner ? `<button data-del-cust="${c.id}" class="text-rose-600 hover:underline font-semibold">Hapus</button>` : ''}</td>
                </tr>
              `;
            }).join('') || '<tr><td colspan="7" class="px-4 py-6 text-center text-slate-400">Belum ada pelanggan.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div class="px-5 py-3.5 border-b border-slate-100 font-bold text-sm">Log Interaksi Terbaru (${logList.length})</div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left">
          <thead class="bg-slate-50 text-slate-500 uppercase text-[10px]">
            <tr>
              <th class="px-4 py-2.5">Tanggal</th>
              <th class="px-4 py-2.5">Pelanggan</th>
              <th class="px-4 py-2.5">Jenis</th>
              <th class="px-4 py-2.5">Catatan</th>
              <th class="px-4 py-2.5">Follow-Up Berikutnya</th>
              ${isOwner ? '<th class="px-4 py-2.5 text-right">Aksi</th>' : ''}
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${logList.map((l) => `
              <tr>
                <td class="px-4 py-2.5 text-slate-500 whitespace-nowrap">${formatDate(l.created_at)}</td>
                <td class="px-4 py-2.5 font-semibold">${escapeHtml(l.customer?.full_name || '-')}</td>
                <td class="px-4 py-2.5 capitalize">${escapeHtml(String(l.interaction_type).replace(/_/g, ' '))}</td>
                <td class="px-4 py-2.5 text-slate-600">${escapeHtml(l.notes)}</td>
                <td class="px-4 py-2.5">${l.next_follow_up ? formatDate(l.next_follow_up) : '-'}</td>
                ${isOwner ? `<td class="px-4 py-2.5 text-right"><button data-del-log="${l.id}" class="text-rose-600 hover:underline font-semibold">Hapus</button></td>` : ''}
              </tr>
            `).join('') || '<tr><td colspan="6" class="px-4 py-6 text-center text-slate-400">Belum ada log follow-up.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;

  container.querySelector('#form-add-cust').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const { error } = await supabase.from('customers').insert({
      full_name: fd.get('full_name').trim(),
      phone: fd.get('phone').trim(),
      city: fd.get('city').trim() || null,
      segment: fd.get('segment'),
      preferences: fd.get('preferences').trim() || null,
    });
    if (error) return showToast('Gagal menambah pelanggan: ' + error.message, 'error');
    showToast('Pelanggan berhasil disimpan.', 'success');
    renderCRM(container, { role, userId });
  });

  container.querySelector('#form-add-crm-log').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const { error } = await supabase.from('crm_interactions').insert({
      customer_id: fd.get('customer_id'),
      interaction_type: fd.get('interaction_type'),
      notes: fd.get('notes').trim(),
      next_follow_up: fd.get('next_follow_up') || null,
      created_by: userId,
    });
    if (error) return showToast('Gagal menyimpan log: ' + error.message, 'error');
    showToast('Log CRM berhasil dicatat.', 'success');
    renderCRM(container, { role, userId });
  });

  container.querySelectorAll('[data-seg-id]').forEach((sel) => sel.addEventListener('change', async () => {
    const { error } = await supabase.from('customers').update({ segment: sel.value }).eq('id', sel.dataset.segId);
    if (error) return showToast('Gagal mengubah segmen: ' + error.message, 'error');
    showToast('Segmen pelanggan diperbarui.', 'success');
  }));

  container.querySelectorAll('[data-edit-cust]').forEach((btn) => btn.addEventListener('click', () => {
    const c = custList.find((x) => x.id === btn.dataset.editCust);
    if (!c) return;
    openEditModal({
      title: `Edit Pelanggan — ${c.full_name}`,
      fields: [
        { name: 'full_name', label: 'Nama Lengkap', value: c.full_name, required: true },
        { name: 'phone', label: 'No. WhatsApp', value: c.phone || '', required: true },
        { name: 'city', label: 'Kota', value: c.city || '' },
        { name: 'segment', label: 'Segmen', type: 'select', value: c.segment, options: [{ value: 'baru', label: 'Baru' }, { value: 'repeat', label: 'Repeat' }, { value: 'vip', label: 'VIP' }] },
        { name: 'address', label: 'Alamat Lengkap', type: 'textarea', value: c.address || '', full: true },
        { name: 'preferences', label: 'Preferensi (ukuran/warna/model)', value: c.preferences || '', full: true },
      ],
      onSubmit: async (fd) => {
        const { error } = await supabase.from('customers').update({
          full_name: fd.get('full_name').trim(),
          phone: fd.get('phone').trim(),
          city: fd.get('city').trim() || null,
          segment: fd.get('segment'),
          address: fd.get('address').trim() || null,
          preferences: fd.get('preferences').trim() || null,
        }).eq('id', c.id);
        if (error) { showToast('Gagal memperbarui pelanggan: ' + error.message, 'error'); return false; }
        showToast('Data pelanggan diperbarui.', 'success');
        renderCRM(container, { role, userId });
      },
    });
  }));

  if (isOwner) {
    container.querySelectorAll('[data-del-cust]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!confirm('Hapus data pelanggan ini beserta riwayat terkait?')) return;
      const { error } = await supabase.from('customers').delete().eq('id', btn.dataset.delCust);
      if (error) return showToast('Gagal menghapus: ' + error.message, 'error');
      showToast('Pelanggan dihapus.', 'success');
      renderCRM(container, { role, userId });
    }));

    container.querySelectorAll('[data-del-log]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!confirm('Hapus log interaksi CRM ini?')) return;
      const { error } = await supabase.from('crm_interactions').delete().eq('id', btn.dataset.delLog);
      if (error) return showToast('Gagal menghapus: ' + error.message, 'error');
      showToast('Log CRM dihapus.', 'success');
      renderCRM(container, { role, userId });
    }));
  }
}
