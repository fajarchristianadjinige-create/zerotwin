import { supabase } from '../supabase-config.js';
import { formatDate, formatNumber, formatRupiah, escapeHtml, getStatusBadge, showToast } from '../utils.js';

export async function loadGudang(currentProfile) {
  const container = document.getElementById('section-gudang');
  if (!supabase) return;

  try {
    const [matRes, movRes, ordRes] = await Promise.all([
      supabase.from('materials').select('*').order('stock_qty', { ascending: true }),
      supabase.from('material_movements').select('*, materials(material_code, material_name, unit), orders(order_number)').order('created_at', { ascending: false }).limit(25),
      supabase.from('orders').select('*, designs(design_code, design_name), customers(full_name, address, city, phone)').eq('payment_status', 'lunas').order('paid_at', { ascending: false }),
    ]);

    if (matRes.error) throw matRes.error;
    if (movRes.error) throw movRes.error;
    if (ordRes.error) throw ordRes.error;

    const materials = matRes.data || [];
    const movements = movRes.data || [];
    const orders = ordRes.data || [];
    const lowStock = materials.filter((m) => Number(m.stock_qty) <= Number(m.min_stock_alert));
    const readyToReceive = orders.filter((o) => o.production_status === 'selesai_produksi' && o.fulfillment_status === 'menunggu_serah_terima').length;

    container.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 mb-5">
        <div>
          <p class="text-[11px] font-bold uppercase tracking-widest text-blue-600">Ruang Kerja Tim Gudang</p>
          <h2 class="text-2xl font-extrabold text-neutral-950">Bahan Baku, Serah Terima, Packing &amp; Kirim</h2>
          <p class="text-xs text-zinc-500">Catat bahan masuk dari vendor, bahan keluar untuk produksi, terima produk selesai, serta packing &amp; pengiriman resi.</p>
        </div>
        <div class="flex gap-2">
          ${lowStock.length > 0 ? `<span class="px-3 py-1 rounded-full bg-rose-100 text-rose-700 text-xs font-bold">${lowStock.length} bahan menipis!</span>` : ''}
          ${readyToReceive > 0 ? `<span class="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-bold">${readyToReceive} siap terima</span>` : ''}
        </div>
      </div>

      ${lowStock.length > 0 ? `
        <div class="mb-5 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
          <strong>Peringatan Stok Bahan Menipis:</strong>
          ${lowStock.map((m) => `<span class="inline-block ml-2 px-2 py-0.5 rounded bg-rose-100 font-semibold">${escapeHtml(m.material_name)} (${m.stock_qty}/${m.min_stock_alert} ${escapeHtml(m.unit)})</span>`).join('')}
        </div>
      ` : ''}

      <!-- Form Bahan Baku: Master, Masuk Vendor, & Keluar Produksi -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <form id="form-add-material" class="bg-white rounded-2xl border border-zinc-200 p-4 space-y-2.5">
          <h3 class="text-sm font-bold text-neutral-950">1. Master Bahan Baru</h3>
          <input name="material_code" required placeholder="Kode (mis. BHN-004)" class="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs" />
          <input name="material_name" required placeholder="Nama bahan (mis. Hoodie Fleece Hitam)" class="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs" />
          <div class="grid grid-cols-2 gap-2">
            <input name="unit" required value="pcs" placeholder="Satuan" class="px-3 py-2 rounded-xl border border-zinc-300 text-xs" />
            <input name="min_stock_alert" type="number" step="0.5" min="0" value="5" placeholder="Batas Min." class="px-3 py-2 rounded-xl border border-zinc-300 text-xs" />
          </div>
          <input name="default_vendor" placeholder="Nama vendor langganan" class="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs" />
          <button type="submit" class="w-full py-2 rounded-xl bg-neutral-950 hover:bg-blue-600 text-white text-xs font-bold transition">Simpan Master Bahan</button>
        </form>

        <form id="form-mat-in" class="bg-white rounded-2xl border border-zinc-200 p-4 space-y-2.5">
          <h3 class="text-sm font-bold text-blue-700">2. Bahan Masuk dari Vendor (+)</h3>
          <select name="material_id" required class="w-full px-3 py-2 rounded-xl border border-zinc-300 bg-white text-xs">
            ${materials.map((m) => `<option value="${m.id}">${escapeHtml(m.material_code)} — ${escapeHtml(m.material_name)} (${m.stock_qty} ${escapeHtml(m.unit)})</option>`).join('')}
          </select>
          <div class="grid grid-cols-2 gap-2">
            <input name="qty" type="number" step="0.5" min="0.5" required placeholder="Jumlah masuk" class="px-3 py-2 rounded-xl border border-zinc-300 text-xs" />
            <input name="unit_cost" type="number" min="0" value="0" placeholder="Harga/unit (Rp)" class="px-3 py-2 rounded-xl border border-zinc-300 text-xs" />
          </div>
          <input name="vendor_name" required placeholder="Nama vendor pengirim" class="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs" />
          <input name="notes" placeholder="Catatan / No. SJ vendor" class="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs" />
          <button type="submit" class="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition">Catat Bahan Masuk</button>
        </form>

        <form id="form-mat-out" class="bg-white rounded-2xl border border-zinc-200 p-4 space-y-2.5">
          <h3 class="text-sm font-bold text-amber-700">3. Bahan Keluar untuk Produksi (-)</h3>
          <select name="material_id" required class="w-full px-3 py-2 rounded-xl border border-zinc-300 bg-white text-xs">
            ${materials.map((m) => `<option value="${m.id}">${escapeHtml(m.material_code)} — ${escapeHtml(m.material_name)} (${m.stock_qty} ${escapeHtml(m.unit)})</option>`).join('')}
          </select>
          <select name="order_id" class="w-full px-3 py-2 rounded-xl border border-zinc-300 bg-white text-xs">
            <option value="">-- Kaitkan ke Order (Opsional) --</option>
            ${orders.map((o) => `<option value="${o.id}">${escapeHtml(o.order_number)} (${escapeHtml(o.designs?.design_code || '-')})</option>`).join('')}
          </select>
          <input name="qty" type="number" step="0.5" min="0.5" required placeholder="Jumlah keluar" class="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs" />
          <input name="notes" placeholder="Keperluan produksi" class="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs" />
          <button type="submit" class="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition">Catat Bahan Keluar</button>
        </form>
      </div>

      <!-- Tabel Stok Bahan & Serah Terima / Packing / Kirim -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <div class="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
          <div class="p-4 border-b border-zinc-100"><h3 class="text-sm font-bold text-neutral-950">Stok Bahan Baku Gudang</h3></div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs text-left">
              <thead class="bg-zinc-50 text-zinc-500">
                <tr>
                  <th class="p-3">Bahan</th>
                  <th class="p-3 text-right">Stok</th>
                  <th class="p-3 text-right">Min.</th>
                  <th class="p-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-zinc-100">
                ${materials.map((m) => {
                  const low = Number(m.stock_qty) <= Number(m.min_stock_alert);
                  return `
                    <tr>
                      <td class="p-3 font-semibold text-neutral-900">${escapeHtml(m.material_name)}<div class="text-[11px] font-normal text-zinc-400">${escapeHtml(m.material_code)} • ${escapeHtml(m.default_vendor || '-')}</div></td>
                      <td class="p-3 text-right tabular-nums font-bold ${low ? 'text-rose-600' : 'text-neutral-900'}">${formatNumber(m.stock_qty)} ${escapeHtml(m.unit)}</td>
                      <td class="p-3 text-right tabular-nums text-zinc-400">${formatNumber(m.min_stock_alert)}</td>
                      <td class="p-3 text-right"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${low ? 'bg-rose-100 text-rose-700' : 'bg-blue-100 text-blue-700'}">${low ? 'Menipis' : 'Aman'}</span></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
          <div class="p-4 border-b border-zinc-100"><h3 class="text-sm font-bold text-neutral-950">Riwayat Bahan Masuk / Keluar</h3></div>
          <div class="overflow-x-auto max-h-72">
            <table class="w-full text-xs text-left">
              <thead class="bg-zinc-50 text-zinc-500 sticky top-0">
                <tr>
                  <th class="p-3">Tanggal</th>
                  <th class="p-3">Bahan &amp; Info</th>
                  <th class="p-3">Jenis</th>
                  <th class="p-3 text-right">Qty</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-zinc-100">
                ${movements.map((mv) => `
                  <tr>
                    <td class="p-3 text-zinc-500 whitespace-nowrap">${formatDate(mv.created_at)}</td>
                    <td class="p-3 font-medium text-neutral-900">${escapeHtml(mv.materials?.material_name || '-')}
                      <div class="text-[11px] font-normal text-zinc-400">${escapeHtml(mv.vendor_name || mv.orders?.order_number || mv.notes || '')} ${mv.unit_cost > 0 ? `• ${formatRupiah(mv.unit_cost)}` : ''}</div>
                    </td>
                    <td class="p-3">${getStatusBadge(mv.movement_type)}</td>
                    <td class="p-3 text-right tabular-nums font-bold ${mv.qty_change > 0 ? 'text-blue-700' : 'text-amber-700'}">${mv.qty_change > 0 ? `+${mv.qty_change}` : mv.qty_change}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Serah Terima Produk Selesai, Packing & Pengiriman -->
      <div class="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div class="p-4 border-b border-zinc-100"><h3 class="text-sm font-bold text-neutral-950">Serah Terima Produk Selesai, Packing &amp; Pengiriman</h3></div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-zinc-50 text-zinc-500">
              <tr>
                <th class="p-3">Order &amp; Desain</th>
                <th class="p-3">Tujuan Pembeli</th>
                <th class="p-3">Status Produksi</th>
                <th class="p-3">Status Gudang</th>
                <th class="p-3">Kurir / Resi</th>
                <th class="p-3 text-right">Update Gudang</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-100">
              ${orders.map((o) => `
                <tr>
                  <td class="p-3 font-bold text-neutral-950">${escapeHtml(o.order_number)}<div class="text-[11px] font-normal text-zinc-500">${escapeHtml(o.designs?.design_code || '-')} • Uk. ${escapeHtml(o.size)}</div></td>
                  <td class="p-3 text-zinc-700">${escapeHtml(o.customers?.full_name || '-')}<div class="text-[11px] text-zinc-400">${escapeHtml(o.customers?.address || '')} ${escapeHtml(o.customers?.city || '')}</div></td>
                  <td class="p-3">${getStatusBadge(o.production_status)}</td>
                  <td class="p-3">${getStatusBadge(o.fulfillment_status)}${o.has_complaint ? `<div class="text-[10px] text-rose-600 font-semibold mt-0.5">Komplain</div>` : ''}</td>
                  <td class="p-3 text-zinc-600">${escapeHtml(o.courier || '-')}<div class="text-[11px] text-zinc-400">${escapeHtml(o.tracking_number || 'Belum ada resi')}</div></td>
                  <td class="p-3 text-right whitespace-nowrap space-x-1">
                    <select class="sel-fulfill px-2 py-1 rounded-lg border border-zinc-300 bg-white text-[11px]" data-id="${o.id}">
                      <option value="menunggu_serah_terima" ${o.fulfillment_status === 'menunggu_serah_terima' ? 'selected' : ''}>Menunggu Terima</option>
                      <option value="diterima_gudang" ${o.fulfillment_status === 'diterima_gudang' ? 'selected' : ''}>Diterima Gudang</option>
                      <option value="packing" ${o.fulfillment_status === 'packing' ? 'selected' : ''}>Packing</option>
                      <option value="dikirim" ${o.fulfillment_status === 'dikirim' ? 'selected' : ''}>Dikirim</option>
                      <option value="selesai" ${o.fulfillment_status === 'selesai' ? 'selected' : ''}>Selesai</option>
                      <option value="retur" ${o.fulfillment_status === 'retur' ? 'selected' : ''}>Retur/Komplain</option>
                    </select>
                    <button type="button" class="btn-resi px-2.5 py-1 rounded-lg bg-neutral-950 hover:bg-blue-600 text-white font-semibold"
                      data-id="${o.id}" data-courier="${escapeHtml(o.courier || '')}" data-resi="${escapeHtml(o.tracking_number || '')}">
                      Resi
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('form-add-material')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const { error } = await supabase.from('materials').insert({
        material_code: fd.get('material_code').trim().toUpperCase(),
        material_name: fd.get('material_name').trim(),
        unit: fd.get('unit').trim(),
        min_stock_alert: Number(fd.get('min_stock_alert') || 5),
        default_vendor: fd.get('default_vendor').trim() || null,
      });
      if (error) return showToast(error.message, 'error');
      showToast('Master bahan baru ditambahkan', 'success');
      loadGudang(currentProfile);
    });

    document.getElementById('form-mat-in')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const { error } = await supabase.from('material_movements').insert({
        material_id: fd.get('material_id'),
        movement_type: 'masuk_vendor',
        qty_change: Math.abs(Number(fd.get('qty'))),
        unit_cost: Number(fd.get('unit_cost') || 0),
        vendor_name: fd.get('vendor_name').trim(),
        notes: fd.get('notes').trim() || null,
        created_by: currentProfile?.id || null,
      });
      if (error) return showToast(error.message, 'error');
      showToast('Stok bahan masuk dari vendor tercatat!', 'success');
      loadGudang(currentProfile);
    });

    document.getElementById('form-mat-out')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const { error } = await supabase.from('material_movements').insert({
        material_id: fd.get('material_id'),
        movement_type: 'keluar_produksi',
        qty_change: -Math.abs(Number(fd.get('qty'))),
        order_id: fd.get('order_id') || null,
        notes: fd.get('notes').trim() || 'Pengambilan bahan untuk produksi',
        created_by: currentProfile?.id || null,
      });
      if (error) return showToast(error.message, 'error');
      showToast('Bahan keluar untuk produksi tercatat!', 'success');
      loadGudang(currentProfile);
    });

    document.querySelectorAll('.sel-fulfill').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const next = sel.value;
        const payload = { fulfillment_status: next };
        if (next === 'dikirim') payload.shipped_at = new Date().toISOString();
        if (next === 'retur') {
          const note = prompt('Catatan komplain / retur:', '');
          payload.has_complaint = true;
          payload.complaint_notes = note || null;
        }
        const { error } = await supabase.from('orders').update(payload).eq('id', sel.dataset.id);
        if (error) return showToast(error.message, 'error');
        showToast(`Status gudang diperbarui: ${next.replace(/_/g, ' ')}`, 'success');
        loadGudang(currentProfile);
      });
    });

    document.querySelectorAll('.btn-resi').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const courier = prompt('Nama kurir (JNE / J&T / SiCepat / dll):', btn.dataset.courier || 'JNE');
        if (courier === null) return;
        const resi = prompt('Nomor resi pengiriman:', btn.dataset.resi || '');
        if (resi === null) return;
        const { error } = await supabase
          .from('orders')
          .update({
            courier: courier.trim() || null,
            tracking_number: resi.trim() || null,
            fulfillment_status: resi.trim() ? 'dikirim' : 'packing',
            shipped_at: resi.trim() ? new Date().toISOString() : null,
          })
          .eq('id', btn.dataset.id);
        if (error) return showToast(error.message, 'error');
        showToast('Kurir & resi tersimpan!', 'success');
        loadGudang(currentProfile);
      });
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat halaman gudang', 'error');
  }
}
