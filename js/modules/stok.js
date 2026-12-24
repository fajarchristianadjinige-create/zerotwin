import { supabase } from '../supabase-config.js';
import { formatDate, escapeHtml, showToast, getStatusBadge, exportToCsv } from '../utils.js';

export async function renderStok(container, { role, userId }) {
  const isOwner = role === 'owner';
  const canEdit = ['owner', 'admin', 'gudang'].includes(role);
  container.innerHTML = `<div class="py-12 text-center text-sm text-slate-500">Memuat data Persediaan...</div>`;

  const [{ data: skus }, { data: movements }] = await Promise.all([
    supabase.from('product_skus').select('id, sku_code, color, size, stock_qty, min_stock_alert, product:products(design_name)').order('stock_qty', { ascending: true }),
    supabase.from('stock_movements').select('*, sku:product_skus(sku_code, color, size)').order('created_at', { ascending: false }).limit(50),
  ]);

  const skuList = skus || [];
  const lowList = skuList.filter((s) => Number(s.stock_qty) <= Number(s.min_stock_alert));
  const movList = movements || [];

  container.innerHTML = `
    <div class="mb-6">
      <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Persediaan / Stok SKU</h1>
      <p class="text-xs text-slate-500 mt-0.5">Pantau stok per desain/warna/ukuran, peringatan stok menipis, dan riwayat barang masuk/keluar.</p>
    </div>

    ${lowList.length ? `
      <div class="mb-5 rounded-2xl bg-rose-50 border border-rose-200 p-4 text-xs text-rose-800">
        <div class="font-bold mb-1">Peringatan Stok Menipis (${lowList.length} SKU)</div>
        <div class="flex flex-wrap gap-2 mt-2">
          ${lowList.map((s) => `<span class="px-2.5 py-1 rounded-full bg-white border border-rose-200 font-semibold">${escapeHtml(s.sku_code)} &middot; sisa ${s.stock_qty}</span>`).join('')}
        </div>
      </div>
    ` : ''}

    ${canEdit ? `
      <form id="form-stock-mov" class="bg-white rounded-2xl border border-slate-200 p-5 mb-6 shadow-sm space-y-3">
        <h2 class="font-bold text-sm text-slate-900">Catat Barang Masuk / Keluar Manual</h2>
        <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select name="sku_id" required class="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-2">
            <option value="">-- Pilih SKU --</option>
            ${skuList.map((s) => `<option value="${s.id}">${escapeHtml(s.sku_code)} — ${escapeHtml(s.product?.design_name || '')} (${escapeHtml(s.color)}/${escapeHtml(s.size)}) [Stok: ${s.stock_qty}]</option>`).join('')}
          </select>
          <select name="movement_type" required class="rounded-xl border border-slate-200 px-3 py-2 text-xs">
            <option value="masuk_awal">Masuk Awal (+)</option>
            <option value="masuk_qc">Masuk dari QC (+)</option>
            <option value="retur">Retur Masuk (+)</option>
            <option value="koreksi">Koreksi (+/-)</option>
            <option value="keluar_order">Keluar Manual (-)</option>
          </select>
          <input name="qty_change" type="number" required placeholder="Jumlah (negatif u/ keluar)" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
        </div>
        <div class="flex flex-col sm:flex-row gap-3">
          <input name="notes" placeholder="Catatan / alasan pergerakan stok" class="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <button type="submit" class="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-5 py-2 transition">Simpan Pergerakan</button>
        </div>
      </form>
    ` : ''}

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2"><span class="font-bold text-sm">Posisi Stok SKU (${skuList.length})</span><button id="btn-export-stok" class="rounded-lg border border-slate-200 hover:bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700">Export CSV</button></div>
        <div class="overflow-x-auto max-h-[420px]">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 text-slate-500 uppercase text-[10px] sticky top-0">
              <tr>
                <th class="px-4 py-2.5">SKU</th>
                <th class="px-4 py-2.5">Varian</th>
                <th class="px-4 py-2.5 text-right">Stok</th>
                <th class="px-4 py-2.5 text-right">Min</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${skuList.map((s) => `
                <tr>
                  <td class="px-4 py-2.5 font-mono font-semibold">${escapeHtml(s.sku_code)}</td>
                  <td class="px-4 py-2.5">${escapeHtml(s.color)} / ${escapeHtml(s.size)}</td>
                  <td class="px-4 py-2.5 text-right font-bold ${Number(s.stock_qty) <= Number(s.min_stock_alert) ? 'text-rose-600' : 'text-emerald-700'}">${s.stock_qty}</td>
                  <td class="px-4 py-2.5 text-right text-slate-400">${s.min_stock_alert}</td>
                </tr>
              `).join('') || '<tr><td colspan="4" class="px-4 py-6 text-center text-slate-400">Belum ada SKU.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>

      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2"><span class="font-bold text-sm">Riwayat Masuk / Keluar (50 Terbaru)</span><button id="btn-export-mov" class="rounded-lg border border-slate-200 hover:bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700">Export CSV</button></div>
        <div class="overflow-x-auto max-h-[420px]">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 text-slate-500 uppercase text-[10px] sticky top-0">
              <tr>
                <th class="px-3 py-2.5">Tanggal</th>
                <th class="px-3 py-2.5">SKU</th>
                <th class="px-3 py-2.5">Jenis</th>
                <th class="px-3 py-2.5 text-right">Qty</th>
                ${isOwner ? '<th class="px-3 py-2.5 text-right">Aksi</th>' : ''}
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${movList.map((m) => `
                <tr>
                  <td class="px-3 py-2.5 text-slate-500 whitespace-nowrap">${formatDate(m.created_at)}</td>
                  <td class="px-3 py-2.5 font-mono">${escapeHtml(m.sku?.sku_code || '-')}</td>
                  <td class="px-3 py-2.5">${getStatusBadge(m.movement_type)}</td>
                  <td class="px-3 py-2.5 text-right font-bold ${m.qty_change > 0 ? 'text-emerald-700' : 'text-rose-600'}">${m.qty_change > 0 ? '+' : ''}${m.qty_change}</td>
                  ${isOwner ? `<td class="px-3 py-2.5 text-right"><button data-del-mov="${m.id}" class="text-rose-600 hover:underline font-semibold">Hapus</button></td>` : ''}
                </tr>
              `).join('') || '<tr><td colspan="5" class="px-4 py-6 text-center text-slate-400">Belum ada riwayat.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  if (canEdit) {
    container.querySelector('#form-stock-mov').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const mType = fd.get('movement_type');
      let qty = Number(fd.get('qty_change') || 0);
      if (qty === 0) return showToast('Jumlah tidak boleh 0.', 'error');
      if (mType === 'keluar_order' && qty > 0) qty = -qty;
      if (['masuk_awal', 'masuk_qc', 'retur'].includes(mType) && qty < 0) qty = Math.abs(qty);

      const { error } = await supabase.from('stock_movements').insert({
        sku_id: fd.get('sku_id'),
        movement_type: mType,
        qty_change: qty,
        notes: fd.get('notes').trim() || null,
        created_by: userId,
      });
      if (error) return showToast('Gagal mencatat stok: ' + error.message, 'error');
      showToast('Pergerakan stok berhasil dicatat.', 'success');
      renderStok(container, { role, userId });
    });
  }

  container.querySelector('#btn-export-stok').addEventListener('click', () => {
    exportToCsv(
      `stok-sku-zerotwin-${new Date().toISOString().slice(0, 10)}.csv`,
      ['SKU', 'Produk', 'Warna', 'Ukuran', 'Stok', 'Batas Minimum'],
      skuList.map((s) => [s.sku_code, s.product?.design_name || '', s.color, s.size, s.stock_qty, s.min_stock_alert])
    );
  });

  container.querySelector('#btn-export-mov').addEventListener('click', () => {
    exportToCsv(
      `riwayat-stok-zerotwin-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Tanggal', 'SKU', 'Jenis', 'Qty Perubahan', 'Catatan'],
      movList.map((m) => [formatDate(m.created_at), m.sku?.sku_code || '', m.movement_type, m.qty_change, m.notes || ''])
    );
  });

  if (isOwner) {
    container.querySelectorAll('[data-del-mov]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!confirm('Hapus catatan riwayat stok ini? (Stok di tabel SKU tidak otomatis di-rollback)')) return;
      const { error } = await supabase.from('stock_movements').delete().eq('id', btn.dataset.delMov);
      if (error) return showToast('Gagal menghapus: ' + error.message, 'error');
      showToast('Catatan stok dihapus.', 'success');
      renderStok(container, { role, userId });
    }));
  }
}

// Attach CSV helper note
