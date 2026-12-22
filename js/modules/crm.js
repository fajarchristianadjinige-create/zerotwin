import { supabase } from '../supabase-config.js';
import { formatRupiah, escapeHtml, showToast } from '../utils.js';

export async function loadCRM() {
  const container = document.getElementById('section-crm');
  if (!supabase) {
    container.innerHTML = `<div class="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-slate-600">Hubungkan Supabase di <code>js/supabase-config.js</code> untuk mengelola Pelanggan/CRM.</div>`;
    return;
  }

  try {
    const [custRes, ordRes] = await Promise.all([
      supabase.from('customers').select('*').order('created_at', { ascending: false }),
      supabase.from('orders').select('customer_id, total_amount, status'),
    ]);

    if (custRes.error) throw custRes.error;
    if (ordRes.error) throw ordRes.error;

    const customers = custRes.data || [];
    const orders = (ordRes.data || []).filter((o) => o.status !== 'dibatalkan');

    const stats = {};
    orders.forEach((o) => {
      if (!stats[o.customer_id]) stats[o.customer_id] = { count: 0, spent: 0 };
      stats[o.customer_id].count += 1;
      stats[o.customer_id].spent += Number(o.total_amount || 0);
    });

    container.innerHTML = `
      <div class="mb-5">
        <h2 class="text-xl font-bold text-slate-900">Pelanggan / CRM</h2>
        <p class="text-xs text-slate-500">Simpan kontak, preferensi belanja, dan pantau pelanggan repeat order</p>
      </div>

      <form id="form-add-customer" class="bg-white rounded-2xl border border-slate-200 p-4 mb-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label class="block text-xs text-slate-600 mb-1">Nama Pelanggan</label>
          <input name="full_name" required placeholder="Contoh: Raka Pratama" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs text-slate-600 mb-1">No. WhatsApp</label>
          <input name="phone" placeholder="0812..." class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs text-slate-600 mb-1">Kota</label>
          <input name="city" placeholder="Cimahi / Bandung" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs text-slate-600 mb-1">Email</label>
          <input name="email" type="email" placeholder="opsional@domain.com" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs text-slate-600 mb-1">Alamat</label>
          <input name="address" placeholder="Alamat lengkap pengiriman" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs text-slate-600 mb-1">Preferensi</label>
          <input name="preferences" placeholder="Warna netral, ukuran L" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div class="sm:col-span-3">
          <button type="submit" class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">
            Tambah Pelanggan
          </button>
        </div>
      </form>

      <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div class="p-4 border-b border-slate-100"><h3 class="text-sm font-semibold text-slate-900">Daftar Pelanggan (${customers.length})</h3></div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 text-slate-500">
              <tr>
                <th class="p-3">Nama &amp; Kontak</th>
                <th class="p-3">Kota</th>
                <th class="p-3">Preferensi</th>
                <th class="p-3 text-right">Order</th>
                <th class="p-3 text-right">Total Belanja</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${customers.map((c) => {
                const st = stats[c.id] || { count: 0, spent: 0 };
                return `
                  <tr>
                    <td class="p-3 font-medium text-slate-900">
                      ${escapeHtml(c.full_name)}
                      ${st.count >= 2 ? `<span class="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px]">Repeat</span>` : ''}
                      <div class="text-[11px] font-normal text-slate-400">${escapeHtml(c.phone || '-')} ${c.email ? `• ${escapeHtml(c.email)}` : ''}</div>
                    </td>
                    <td class="p-3 text-slate-600">${escapeHtml(c.city || '-')}</td>
                    <td class="p-3 text-slate-600">${escapeHtml(c.preferences || '-')}</td>
                    <td class="p-3 text-right tabular-nums">${st.count}</td>
                    <td class="p-3 text-right tabular-nums font-semibold text-slate-900">${formatRupiah(st.spent)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('form-add-customer')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const { error } = await supabase.from('customers').insert({
        full_name: fd.get('full_name').trim(),
        phone: fd.get('phone').trim() || null,
        email: fd.get('email').trim() || null,
        city: fd.get('city').trim() || null,
        address: fd.get('address').trim() || null,
        preferences: fd.get('preferences').trim() || null,
      });
      if (error) return showToast(error.message, 'error');
      showToast('Pelanggan berhasil ditambahkan', 'success');
      loadCRM();
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat modul CRM', 'error');
  }
}
