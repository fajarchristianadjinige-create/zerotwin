import { supabase } from '../supabase-config.js';
import { formatRupiah, formatDate, escapeHtml, getStatusBadge, showToast } from '../utils.js';

export async function loadPesanan(currentProfile) {
  const container = document.getElementById('section-pesanan');
  if (!supabase) return;

  try {
    const [designRes, custRes, ordRes] = await Promise.all([
      supabase.from('designs').select('id, design_code, design_name, selling_price, estimated_cost').eq('status', 'available').gt('selling_price', 0).order('design_code'),
      supabase.from('customers').select('id, full_name').order('full_name'),
      supabase.from('orders').select('*, designs(design_code, design_name, status), customers(full_name)').order('order_date', { ascending: false }),
    ]);

    if (designRes.error) throw designRes.error;
    if (custRes.error) throw custRes.error;
    if (ordRes.error) throw ordRes.error;

    const availDesigns = designRes.data || [];
    const customers = custRes.data || [];
    const orders = ordRes.data || [];

    container.innerHTML = `
      <div class="mb-5">
        <p class="text-[11px] font-bold uppercase tracking-widest text-blue-600">Alur Pesanan &amp; Pembayaran</p>
        <h2 class="text-2xl font-extrabold text-neutral-950">Pesanan &amp; Konfirmasi Lunas</h2>
        <p class="text-xs text-zinc-500">Pesanan baru otomatis mengunci desain sementara (<strong>Reserved</strong>). Saat klik <strong>Lunas</strong>, desain terkunci permanen (<strong>Sold</strong>) &amp; masuk ke antrean <strong>Tim Produksi</strong>.</p>
      </div>

      <form id="form-new-order" class="bg-white rounded-2xl border border-zinc-200 p-4 mb-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label class="block text-xs text-zinc-600 mb-1">Desain Available</label>
          <select name="design_id" required class="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white">
            ${availDesigns.length === 0
              ? `<option value="">Tidak ada desain available</option>`
              : availDesigns.map((d) => `<option value="${d.id}" data-price="${d.selling_price}" data-cost="${d.estimated_cost}">${escapeHtml(d.design_code)} — ${escapeHtml(d.design_name)} (${formatRupiah(d.selling_price)})</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs text-zinc-600 mb-1">Pelanggan</label>
          <select name="customer_id" required class="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white">
            ${customers.map((c) => `<option value="${c.id}">${escapeHtml(c.full_name)}</option>`).join('')}
          </select>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="block text-xs text-zinc-600 mb-1">Ukuran</label>
            <select name="size" class="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white">
              <option>S</option><option>M</option><option selected>L</option><option>XL</option><option>XXL</option>
            </select>
          </div>
          <div>
            <label class="block text-xs text-zinc-600 mb-1">Channel</label>
            <select name="channel" class="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white">
              <option>WhatsApp</option><option>Instagram</option><option>TikTok</option><option>Website</option>
            </select>
          </div>
        </div>
        <div>
          <label class="block text-xs text-zinc-600 mb-1">Metode Bayar</label>
          <select name="payment_method" class="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white">
            <option value="qris">QRIS</option>
            <option value="transfer">Transfer Digital</option>
          </select>
        </div>
        <div class="sm:col-span-2 flex items-end">
          <button type="submit" ${availDesigns.length === 0 ? 'disabled' : ''} class="px-5 py-2.5 rounded-xl bg-neutral-950 hover:bg-blue-600 disabled:opacity-40 text-white text-xs font-bold transition">
            Buat Pesanan (Kunci Reserved)
          </button>
        </div>
      </form>

      <div class="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-zinc-50 text-zinc-500">
              <tr>
                <th class="p-3">Order</th>
                <th class="p-3">Desain</th>
                <th class="p-3">Pelanggan</th>
                <th class="p-3">Bayar</th>
                <th class="p-3">Produksi / Gudang</th>
                <th class="p-3 text-right">Total</th>
                <th class="p-3 text-right">Aksi Pembayaran</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-100">
              ${orders.map((o) => `
                <tr>
                  <td class="p-3 font-bold text-neutral-950">${escapeHtml(o.order_number)}<div class="text-[11px] font-normal text-zinc-400">${formatDate(o.order_date)} • ${escapeHtml(o.channel)}</div></td>
                  <td class="p-3 font-semibold text-neutral-900">${escapeHtml(o.designs?.design_code || '-')} (${escapeHtml(o.size)})<div class="mt-0.5">${getStatusBadge(o.designs?.status || '-')}</div></td>
                  <td class="p-3 text-zinc-700">${escapeHtml(o.customers?.full_name || '-')}</td>
                  <td class="p-3">${getStatusBadge(o.payment_status)}<div class="text-[10px] uppercase text-zinc-400 mt-0.5">${escapeHtml(o.payment_method)}</div></td>
                  <td class="p-3 space-y-1">
                    <div>${getStatusBadge(o.production_status)}</div>
                    <div>${getStatusBadge(o.fulfillment_status)}</div>
                  </td>
                  <td class="p-3 text-right tabular-nums font-bold">${formatRupiah(o.selling_price)}</td>
                  <td class="p-3 text-right whitespace-nowrap space-x-1">
                    ${o.payment_status === 'belum_lunas' ? `
                      <button type="button" class="btn-pay-lunas px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold" data-id="${o.id}">
                        Konfirmasi Lunas
                      </button>
                      <button type="button" class="btn-pay-cancel px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-semibold" data-id="${o.id}">
                        Batal
                      </button>
                    ` : `<span class="text-[11px] text-zinc-400">${o.payment_status === 'lunas' ? 'Desain Sold' : 'Dibatalkan'}</span>`}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('form-new-order')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const sel = e.target.querySelector('select[name="design_id"]');
      const opt = sel.options[sel.selectedIndex];
      const orderNum = `ORD-ZT-${String(Math.floor(100 + Math.random() * 900))}-${new Date().getSeconds()}`;
      const { error } = await supabase.from('orders').insert({
        order_number: orderNum,
        design_id: fd.get('design_id'),
        customer_id: fd.get('customer_id'),
        size: fd.get('size'),
        channel: fd.get('channel'),
        payment_method: fd.get('payment_method'),
        payment_status: 'belum_lunas',
        selling_price: Number(opt.dataset.price || 0),
        actual_production_cost: Number(opt.dataset.cost || 0),
        created_by: currentProfile?.id || null,
      });
      if (error) return showToast(error.message, 'error');
      showToast('Pesanan dibuat! Status desain otomatis berubah jadi Reserved.', 'success');
      loadPesanan(currentProfile);
    });

    document.querySelectorAll('.btn-pay-lunas').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Konfirmasi pembayaran LUNAS? Desain akan dikunci permanen (SOLD) dan ditarik dari katalog publik.')) return;
        const { error } = await supabase
          .from('orders')
          .update({ payment_status: 'lunas', paid_at: new Date().toISOString() })
          .eq('id', btn.dataset.id);
        if (error) return showToast(error.message, 'error');
        showToast('Lunas! Desain terkunci SOLD & masuk ke antrean Tim Produksi.', 'success');
        loadPesanan(currentProfile);
      });
    });

    document.querySelectorAll('.btn-pay-cancel').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Batalkan pesanan ini? Desain akan kembali Available di katalog.')) return;
        const { error } = await supabase
          .from('orders')
          .update({ payment_status: 'batal' })
          .eq('id', btn.dataset.id);
        if (error) return showToast(error.message, 'error');
        showToast('Pesanan dibatalkan. Desain kembali Available.', 'info');
        loadPesanan(currentProfile);
      });
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat pesanan', 'error');
  }
}
