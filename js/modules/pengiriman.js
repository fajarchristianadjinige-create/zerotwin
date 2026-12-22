import { supabase } from '../supabase-config.js';
import { formatRupiah, formatDate, escapeHtml, getStatusBadge, showToast } from '../utils.js';

export async function loadPengiriman() {
  const container = document.getElementById('section-pengiriman');
  if (!supabase) {
    container.innerHTML = `<div class="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-slate-600">Hubungkan Supabase di <code>js/supabase-config.js</code> untuk mengelola Pengiriman &amp; Pesanan.</div>`;
    return;
  }

  try {
    const [custRes, skuRes, ordRes] = await Promise.all([
      supabase.from('customers').select('id, full_name, address').order('full_name'),
      supabase.from('product_skus').select('id, sku_code, selling_price, variable_cost, stock_qty').order('sku_code'),
      supabase
        .from('orders')
        .select('*, customers(full_name)')
        .order('order_date', { ascending: false })
        .limit(40),
    ]);

    if (custRes.error) throw custRes.error;
    if (skuRes.error) throw skuRes.error;
    if (ordRes.error) throw ordRes.error;

    const customers = custRes.data || [];
    const skus = skuRes.data || [];
    const orders = ordRes.data || [];

    container.innerHTML = `
      <div class="mb-5">
        <h2 class="text-xl font-bold text-slate-900">Pengiriman, Pesanan &amp; Komplain</h2>
        <p class="text-xs text-slate-500">Pesanan baru otomatis mengurangi stok; status <strong>retur/dibatalkan</strong> otomatis mengembalikan stok</p>
      </div>

      <form id="form-add-order" class="bg-white rounded-2xl border border-slate-200 p-4 mb-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label class="block text-xs text-slate-600 mb-1">No. Order</label>
          <input name="order_number" required value="ORD-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 900))}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs text-slate-600 mb-1">Pelanggan</label>
          <select name="customer_id" required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
            ${customers.map((c) => `<option value="${c.id}">${escapeHtml(c.full_name)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs text-slate-600 mb-1">Channel</label>
          <select name="channel" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
            <option>WhatsApp</option>
            <option>Website</option>
            <option>Instagram</option>
            <option>Marketplace</option>
            <option>Offline</option>
          </select>
        </div>
        <div>
          <label class="block text-xs text-slate-600 mb-1">SKU Produk</label>
          <select name="sku_id" required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
            ${skus.map((s) => `<option value="${s.id}" data-price="${s.selling_price}" data-cost="${s.variable_cost}">${escapeHtml(s.sku_code)} — Stok: ${s.stock_qty}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs text-slate-600 mb-1">Qty</label>
          <input name="qty" type="number" min="1" value="1" required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs text-slate-600 mb-1">Kurir &amp; Ongkir</label>
          <div class="grid grid-cols-2 gap-2">
            <input name="courier" placeholder="JNE / J&T" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm" />
            <input name="shipping_cost" type="number" min="0" value="0" placeholder="Ongkir" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
        </div>
        <div class="sm:col-span-2">
          <label class="block text-xs text-slate-600 mb-1">Alamat Pengiriman</label>
          <input name="shipping_address" required placeholder="Alamat lengkap tujuan" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div class="flex items-end">
          <button type="submit" class="w-full px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold h-[38px]">
            Buat Pesanan
          </button>
        </div>
      </form>

      <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div class="p-4 border-b border-slate-100"><h3 class="text-sm font-semibold text-slate-900">Daftar Pesanan (${orders.length})</h3></div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 text-slate-500">
              <tr>
                <th class="p-3">Order &amp; Tanggal</th>
                <th class="p-3">Pelanggan</th>
                <th class="p-3">Kurir / Resi</th>
                <th class="p-3 text-right">Total</th>
                <th class="p-3">Status</th>
                <th class="p-3 text-right">Ubah Status / Resi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${orders.map((o) => `
                <tr>
                  <td class="p-3 font-medium text-slate-900">${escapeHtml(o.order_number)}<div class="text-[11px] font-normal text-slate-400">${formatDate(o.order_date)} • ${escapeHtml(o.channel)}</div></td>
                  <td class="p-3 text-slate-700">${escapeHtml(o.customers?.full_name || '-')}</td>
                  <td class="p-3 text-slate-600">${escapeHtml(o.courier || '-')}<div class="text-[11px] text-slate-400">${escapeHtml(o.tracking_number || 'Belum ada resi')}</div></td>
                  <td class="p-3 text-right tabular-nums font-semibold">${formatRupiah(o.total_amount)}</td>
                  <td class="p-3">
                    ${getStatusBadge(o.status)}
                    ${o.has_complaint ? `<div class="text-[10px] text-rose-600 mt-0.5">Komplain: ${escapeHtml(o.complaint_type || 'umum')}</div>` : ''}
                  </td>
                  <td class="p-3 text-right whitespace-nowrap space-x-1">
                    <button class="btn-update-resi px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
                      data-id="${o.id}" data-resi="${escapeHtml(o.tracking_number || '')}">Resi</button>
                    <select class="sel-order-status px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px]" data-id="${o.id}">
                      ${['menunggu', 'diproses', 'dikirim', 'selesai', 'retur', 'dibatalkan'].map((st) =>
                        `<option value="${st}" ${o.status === st ? 'selected' : ''}>${st}</option>`
                      ).join('')}
                    </select>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('form-add-order')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const skuSelect = e.target.querySelector('select[name="sku_id"]');
      const selectedOpt = skuSelect.options[skuSelect.selectedIndex];
      const unitPrice = Number(selectedOpt.dataset.price || 0);
      const unitCost = Number(selectedOpt.dataset.cost || 0);
      const qty = Number(fd.get('qty'));

      try {
        const { data: order, error: ordErr } = await supabase
          .from('orders')
          .insert({
            order_number: fd.get('order_number').trim(),
            customer_id: fd.get('customer_id'),
            channel: fd.get('channel'),
            status: 'diproses',
            shipping_address: fd.get('shipping_address').trim(),
            courier: fd.get('courier').trim() || null,
            shipping_cost: Number(fd.get('shipping_cost') || 0),
          })
          .select()
          .single();
        if (ordErr) throw ordErr;

        const { error: itemErr } = await supabase.from('order_items').insert({
          order_id: order.id,
          sku_id: fd.get('sku_id'),
          qty,
          unit_price: unitPrice,
          unit_cost: unitCost,
        });
        if (itemErr) throw itemErr;

        showToast('Pesanan dibuat & stok SKU otomatis berkurang', 'success');
        loadPengiriman();
      } catch (err) {
        showToast(err.message || 'Gagal membuat pesanan', 'error');
      }
    });

    document.querySelectorAll('.btn-update-resi').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const resi = prompt('Masukkan nomor resi pengiriman:', btn.dataset.resi);
        if (resi === null) return;
        const { error } = await supabase
          .from('orders')
          .update({ tracking_number: resi.trim() || null, status: resi.trim() ? 'dikirim' : 'diproses' })
          .eq('id', btn.dataset.id);
        if (error) return showToast(error.message, 'error');
        showToast('Nomor resi diperbarui', 'success');
        loadPengiriman();
      });
    });

    document.querySelectorAll('.sel-order-status').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const nextStatus = sel.value;
        const payload = { status: nextStatus };
        if (nextStatus === 'retur') {
          const reason = prompt('Jenis komplain/retur (ukuran / cacat_qc / pengiriman / salah_kirim / lainnya):', 'ukuran');
          payload.has_complaint = true;
          payload.complaint_type = ['ukuran', 'cacat_qc', 'pengiriman', 'salah_kirim', 'lainnya'].includes(reason) ? reason : 'lainnya';
        }
        const { error } = await supabase.from('orders').update(payload).eq('id', sel.dataset.id);
        if (error) return showToast(error.message, 'error');
        showToast(
          nextStatus === 'retur' || nextStatus === 'dibatalkan'
            ? `Status diubah ke ${nextStatus} & stok otomatis dikembalikan`
            : `Status order diperbarui ke ${nextStatus}`,
          'success'
        );
        loadPengiriman();
      });
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat modul pengiriman', 'error');
  }
}
