import { supabase } from '../supabase-config.js';
import { formatNumber, formatDate, escapeHtml, getStatusBadge, showToast } from '../utils.js';

export async function loadStok() {
  const container = document.getElementById('section-stok');
  if (!supabase) {
    container.innerHTML = `<div class="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-slate-600">Hubungkan Supabase di <code>js/supabase-config.js</code> untuk mengelola Persediaan.</div>`;
    return;
  }

  try {
    const [skuRes, movRes] = await Promise.all([
      supabase.from('product_skus').select('*, products(design_name)').order('stock_qty', { ascending: true }),
      supabase
        .from('stock_movements')
        .select('*, product_skus(sku_code, color, size)')
        .order('created_at', { ascending: false })
        .limit(40),
    ]);

    if (skuRes.error) throw skuRes.error;
    if (movRes.error) throw movRes.error;

    const skus = skuRes.data || [];
    const movements = movRes.data || [];
    const lowStockCount = skus.filter((s) => s.stock_qty <= s.min_stock_alert).length;

    container.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 mb-5">
        <div>
          <h2 class="text-xl font-bold text-slate-900">Persediaan &amp; Mutasi Stok</h2>
          <p class="text-xs text-slate-500">Setiap entri ke <code>stock_movements</code> otomatis memperbarui stok SKU via trigger PostgreSQL</p>
        </div>
        ${lowStockCount > 0 ? `<span class="px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-semibold">${lowStockCount} SKU stok menipis</span>` : ''}
      </div>

      <form id="form-stock-movement" class="bg-white rounded-2xl border border-slate-200 p-4 mb-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
        <div class="sm:col-span-2">
          <label class="block text-xs text-slate-600 mb-1">Pilih SKU</label>
          <select name="sku_id" required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
            ${skus.map((s) => `<option value="${s.id}">${escapeHtml(s.sku_code)} (Stok: ${s.stock_qty})</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs text-slate-600 mb-1">Jenis Mutasi</label>
          <select name="movement_type" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
            <option value="masuk_awal">Masuk Awal (+)</option>
            <option value="koreksi">Koreksi (+ / -)</option>
            <option value="retur">Retur Masuk (+)</option>
          </select>
        </div>
        <div>
          <label class="block text-xs text-slate-600 mb-1">Jumlah (+/-)</label>
          <input name="qty_change" type="number" required placeholder="Contoh: 10 atau -2" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <button type="submit" class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold h-[38px]">
          Catat Mutasi
        </button>
        <div class="sm:col-span-5">
          <input name="notes" placeholder="Catatan mutasi (mis. stok opname gudang)" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
        </div>
      </form>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div class="p-4 border-b border-slate-100"><h3 class="text-sm font-semibold text-slate-900">Posisi Stok per SKU</h3></div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs text-left">
              <thead class="bg-slate-50 text-slate-500">
                <tr>
                  <th class="p-3">SKU</th>
                  <th class="p-3 text-right">Stok</th>
                  <th class="p-3 text-right">Min.</th>
                  <th class="p-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${skus.map((s) => {
                  const isLow = s.stock_qty <= s.min_stock_alert;
                  return `
                    <tr>
                      <td class="p-3 font-medium text-slate-900">${escapeHtml(s.sku_code)}<div class="text-[11px] font-normal text-slate-400">${escapeHtml(s.products?.design_name || '-')} • ${escapeHtml(s.color)}/${escapeHtml(s.size)}</div></td>
                      <td class="p-3 text-right tabular-nums font-bold ${isLow ? 'text-rose-600' : 'text-slate-900'}">${formatNumber(s.stock_qty)}</td>
                      <td class="p-3 text-right tabular-nums text-slate-400">${formatNumber(s.min_stock_alert)}</td>
                      <td class="p-3 text-right">
                        <span class="px-2 py-0.5 rounded-full text-[11px] font-medium ${isLow ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}">
                          ${isLow ? 'Menipis' : 'Aman'}
                        </span>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div class="p-4 border-b border-slate-100"><h3 class="text-sm font-semibold text-slate-900">Riwayat Mutasi Terbaru</h3></div>
          <div class="overflow-x-auto max-h-96">
            <table class="w-full text-xs text-left">
              <thead class="bg-slate-50 text-slate-500 sticky top-0">
                <tr>
                  <th class="p-3">Tanggal</th>
                  <th class="p-3">SKU</th>
                  <th class="p-3">Jenis</th>
                  <th class="p-3 text-right">Qty</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${movements.map((m) => `
                  <tr>
                    <td class="p-3 text-slate-500 whitespace-nowrap">${formatDate(m.created_at)}</td>
                    <td class="p-3 font-medium text-slate-800">${escapeHtml(m.product_skus?.sku_code || '-')}<div class="text-[11px] font-normal text-slate-400">${escapeHtml(m.notes || '')}</div></td>
                    <td class="p-3">${getStatusBadge(m.movement_type)}</td>
                    <td class="p-3 text-right tabular-nums font-semibold ${m.qty_change > 0 ? 'text-emerald-600' : 'text-rose-600'}">
                      ${m.qty_change > 0 ? `+${m.qty_change}` : m.qty_change}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    document.getElementById('form-stock-movement')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const qty = Number(fd.get('qty_change'));
      if (!qty) return showToast('Jumlah mutasi tidak boleh 0', 'error');

      const { error } = await supabase.from('stock_movements').insert({
        sku_id: fd.get('sku_id'),
        movement_type: fd.get('movement_type'),
        qty_change: qty,
        notes: fd.get('notes').trim() || 'Input manual dari aplikasi',
      });
      if (error) return showToast(error.message, 'error');
      showToast('Mutasi stok tercatat & stok SKU diperbarui', 'success');
      loadStok();
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat modul persediaan', 'error');
  }
}
