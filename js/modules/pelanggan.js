import { supabase } from '../supabase-config.js';
import { escapeHtml, showToast } from '../utils.js';

export async function loadPelanggan() {
  const container = document.getElementById('section-pelanggan');
  if (!supabase) return;

  try {
    const [custRes, ordRes] = await Promise.all([
      supabase.from('customers').select('*').order('created_at', { ascending: false }),
      supabase.from('orders').select('customer_id, payment_status'),
    ]);
    if (custRes.error) throw custRes.error;

    const customers = custRes.data || [];
    const paidCounts = {};
    (ordRes.data || []).forEach((o) => {
      if (o.payment_status === 'lunas') {
        paidCounts[o.customer_id] = (paidCounts[o.customer_id] || 0) + 1;
      }
    });

    container.innerHTML = `
      <div class="mb-5">
        <p class="text-[11px] font-bold uppercase tracking-widest text-blue-600">Modul Data Pelanggan</p>
        <h2 class="text-2xl font-extrabold text-neutral-950">Data Pelanggan</h2>
        <p class="text-xs text-zinc-500">Nama, kontak WhatsApp, alamat, dan penanda pembeli repeat order</p>
      </div>

      <form id="form-add-cust" class="bg-white rounded-2xl border border-zinc-200 p-4 mb-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <input name="full_name" required placeholder="Nama Lengkap" class="px-3 py-2 rounded-xl border border-zinc-300 text-sm" />
        <input name="phone" placeholder="No. WhatsApp" class="px-3 py-2 rounded-xl border border-zinc-300 text-sm" />
        <input name="city" placeholder="Kota" class="px-3 py-2 rounded-xl border border-zinc-300 text-sm" />
        <input name="address" placeholder="Alamat Pengiriman" class="px-3 py-2 rounded-xl border border-zinc-300 text-sm" />
        <div class="sm:col-span-4">
          <button type="submit" class="px-4 py-2 rounded-xl bg-neutral-950 hover:bg-blue-600 text-white text-xs font-bold transition">Simpan Pelanggan</button>
        </div>
      </form>

      <div class="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-zinc-50 text-zinc-500">
              <tr>
                <th class="p-3">Nama</th>
                <th class="p-3">Kontak WA</th>
                <th class="p-3">Alamat</th>
                <th class="p-3 text-right">Order Lunas</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-100">
              ${customers.map((c) => {
                const cnt = paidCounts[c.id] || 0;
                return `
                  <tr>
                    <td class="p-3 font-semibold text-neutral-900">
                      ${escapeHtml(c.full_name)}
                      ${cnt >= 2 ? `<span class="ml-1.5 px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 text-[10px] font-bold">Repeat</span>` : ''}
                    </td>
                    <td class="p-3 text-zinc-600">${escapeHtml(c.phone || '-')}</td>
                    <td class="p-3 text-zinc-600">${escapeHtml(c.address || '-')} ${c.city ? `(${escapeHtml(c.city)})` : ''}</td>
                    <td class="p-3 text-right tabular-nums font-bold">${cnt}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('form-add-cust')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const { error } = await supabase.from('customers').insert({
        full_name: fd.get('full_name').trim(),
        phone: fd.get('phone').trim() || null,
        city: fd.get('city').trim() || null,
        address: fd.get('address').trim() || null,
      });
      if (error) return showToast(error.message, 'error');
      showToast('Pelanggan berhasil disimpan', 'success');
      loadPelanggan();
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat data pelanggan', 'error');
  }
}
