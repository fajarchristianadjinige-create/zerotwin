import { supabase } from '../supabase-config.js';
import { formatDate, formatNumber, todayISO, escapeHtml, getStatusBadge, showToast } from '../utils.js';

export async function loadProduksi() {
  const container = document.getElementById('section-produksi');
  if (!supabase) {
    container.innerHTML = `<div class="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-slate-600">Hubungkan Supabase di <code>js/supabase-config.js</code> untuk mengelola Produksi &amp; QC.</div>`;
    return;
  }

  try {
    const [skuRes, batchRes] = await Promise.all([
      supabase.from('product_skus').select('id, sku_code, color, size').order('sku_code'),
      supabase
        .from('production_batches')
        .select('*, product_skus(sku_code, color, size)')
        .order('created_at', { ascending: false }),
    ]);

    if (skuRes.error) throw skuRes.error;
    if (batchRes.error) throw batchRes.error;

    const skus = skuRes.data || [];
    const batches = batchRes.data || [];

    container.innerHTML = `
      <div class="mb-5">
        <h2 class="text-xl font-bold text-slate-900">Produksi &amp; Quality Control (QC)</h2>
        <p class="text-xs text-slate-500">Saat status batch diubah ke <strong>selesai</strong>, jumlah QC Lulus otomatis menambah stok SKU</p>
      </div>

      <form id="form-add-batch" class="bg-white rounded-2xl border border-slate-200 p-4 mb-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label class="block text-xs text-slate-600 mb-1">Kode Batch</label>
          <input name="batch_code" required placeholder="BTC-2026-08" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs text-slate-600 mb-1">SKU Target</label>
          <select name="sku_id" required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
            ${skus.map((s) => `<option value="${s.id}">${escapeHtml(s.sku_code)} (${escapeHtml(s.color)}/${escapeHtml(s.size)})</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs text-slate-600 mb-1">Nama Vendor / Konveksi</label>
          <input name="vendor_name" required placeholder="Konveksi Barokah" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs text-slate-600 mb-1">Target Qty</label>
          <input name="planned_qty" type="number" min="1" required placeholder="30" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs text-slate-600 mb-1">Biaya Produksi / Unit</label>
          <input name="unit_production_cost" type="number" min="0" value="0" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs text-slate-600 mb-1">Jadwal Selesai (Due Date)</label>
          <input name="due_date" type="date" value="${todayISO()}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div class="sm:col-span-3">
          <button type="submit" class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">
            Buat Batch Produksi
          </button>
        </div>
      </form>

      <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div class="p-4 border-b border-slate-100"><h3 class="text-sm font-semibold text-slate-900">Daftar Batch Produksi (${batches.length})</h3></div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 text-slate-500">
              <tr>
                <th class="p-3">Batch &amp; SKU</th>
                <th class="p-3">Vendor</th>
                <th class="p-3 text-right">Target</th>
                <th class="p-3 text-right">Lulus QC</th>
                <th class="p-3 text-right">Reject</th>
                <th class="p-3">Status</th>
                <th class="p-3 text-right">Aksi QC</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${batches.map((b) => `
                <tr>
                  <td class="p-3 font-medium text-slate-900">${escapeHtml(b.batch_code)}<div class="text-[11px] font-normal text-slate-400">${escapeHtml(b.product_skus?.sku_code || '-')} • Due: ${formatDate(b.due_date)}</div></td>
                  <td class="p-3 text-slate-600">${escapeHtml(b.vendor_name)}</td>
                  <td class="p-3 text-right tabular-nums">${formatNumber(b.planned_qty)}</td>
                  <td class="p-3 text-right tabular-nums text-emerald-700 font-semibold">${formatNumber(b.qc_passed_qty)}</td>
                  <td class="p-3 text-right tabular-nums text-rose-600">${formatNumber(b.qc_rejected_qty)}</td>
                  <td class="p-3">${getStatusBadge(b.qc_status)}</td>
                  <td class="p-3 text-right">
                    ${b.qc_status !== 'selesai' ? `
                      <button class="btn-complete-qc px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
                        data-id="${b.id}" data-code="${escapeHtml(b.batch_code)}" data-planned="${b.planned_qty}">
                        Selesaikan QC
                      </button>
                    ` : `<span class="text-[11px] text-slate-400">Stok masuk</span>`}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('form-add-batch')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const { error } = await supabase.from('production_batches').insert({
        batch_code: fd.get('batch_code').trim().toUpperCase(),
        sku_id: fd.get('sku_id'),
        vendor_name: fd.get('vendor_name').trim(),
        planned_qty: Number(fd.get('planned_qty')),
        unit_production_cost: Number(fd.get('unit_production_cost') || 0),
        due_date: fd.get('due_date') || null,
        qc_status: 'proses',
      });
      if (error) return showToast(error.message, 'error');
      showToast('Batch produksi berhasil dibuat', 'success');
      loadProduksi();
    });

    document.querySelectorAll('.btn-complete-qc').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const planned = Number(btn.dataset.planned);
        const passedInput = prompt(`Masukkan jumlah unit LOLOS QC untuk ${btn.dataset.code} (maks ${planned}):`, String(planned));
        if (passedInput === null) return;
        const passed = Number(passedInput);
        if (Number.isNaN(passed) || passed < 0 || passed > planned) {
          return showToast('Jumlah QC lulus tidak valid', 'error');
        }
        const rejected = planned - passed;

        const { error } = await supabase
          .from('production_batches')
          .update({
            qc_passed_qty: passed,
            qc_rejected_qty: rejected,
            qc_status: 'selesai',
            completed_date: todayISO(),
          })
          .eq('id', btn.dataset.id);

        if (error) return showToast(error.message, 'error');
        showToast(`QC selesai! +${passed} unit otomatis masuk ke stok SKU`, 'success');
        loadProduksi();
      });
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat modul produksi', 'error');
  }
}
