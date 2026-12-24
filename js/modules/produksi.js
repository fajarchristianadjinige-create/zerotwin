import { supabase } from '../supabase-config.js';
import { formatDate, formatRupiah, todayISO, escapeHtml, showToast, getStatusBadge } from '../utils.js';

export async function renderProduksi(container, { role, userId }) {
  const isOwner = role === 'owner';
  container.innerHTML = `<div class="py-12 text-center text-sm text-slate-500">Memuat data Produksi &amp; QC...</div>`;

  const [{ data: skus }, { data: batches }] = await Promise.all([
    supabase.from('product_skus').select('id, sku_code, color, size, product:products(design_name)').order('sku_code'),
    supabase.from('production_batches').select('*, sku:product_skus(sku_code, color, size)').order('created_at', { ascending: false }),
  ]);

  const skuList = skus || [];
  const batchList = batches || [];

  container.innerHTML = `
    <div class="mb-6">
      <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Produksi &amp; QC</h1>
      <p class="text-xs text-slate-500 mt-0.5">Kelola vendor, batch, jadwal selesai, dan hasil QC. Saat status diubah ke <b>selesai</b>, stok SKU otomatis bertambah sesuai qty lulus QC.</p>
    </div>

    <form id="form-add-batch" class="bg-white rounded-2xl border border-slate-200 p-5 mb-6 shadow-sm space-y-3">
      <h2 class="font-bold text-sm text-slate-900">+ Buat Batch Produksi Baru</h2>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input name="batch_code" required placeholder="Kode Batch (mis. B-2026-01)" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
        <select name="sku_id" required class="rounded-xl border border-slate-200 px-3 py-2 text-xs">
          <option value="">-- Pilih SKU --</option>
          ${skuList.map((s) => `<option value="${s.id}">${escapeHtml(s.sku_code)} (${escapeHtml(s.color)}/${escapeHtml(s.size)})</option>`).join('')}
        </select>
        <input name="vendor_name" required placeholder="Nama Vendor / Konveksi" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
        <input name="planned_qty" type="number" min="1" required placeholder="Jumlah Rencana (pcs)" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
        <input name="unit_production_cost" type="number" min="0" value="0" placeholder="Biaya Produksi / unit (Rp)" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
        <input name="due_date" type="date" value="${todayISO()}" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
      </div>
      <button type="submit" class="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2 transition">Simpan Batch</button>
    </form>

    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div class="px-5 py-3.5 border-b border-slate-100 font-bold text-sm">Daftar Batch Produksi (${batchList.length})</div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left">
          <thead class="bg-slate-50 text-slate-500 uppercase text-[10px]">
            <tr>
              <th class="px-4 py-2.5">Batch</th>
              <th class="px-4 py-2.5">SKU</th>
              <th class="px-4 py-2.5">Vendor</th>
              <th class="px-4 py-2.5">Rencana</th>
              <th class="px-4 py-2.5">Biaya/Unit</th>
              <th class="px-4 py-2.5">Target Selesai</th>
              <th class="px-4 py-2.5">Status / QC</th>
              <th class="px-4 py-2.5">Lulus / Reject</th>
              <th class="px-4 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${batchList.map((b) => `
              <tr>
                <td class="px-4 py-2.5 font-mono font-semibold">${escapeHtml(b.batch_code)}</td>
                <td class="px-4 py-2.5">${escapeHtml(b.sku?.sku_code || '-')}</td>
                <td class="px-4 py-2.5">${escapeHtml(b.vendor_name)}</td>
                <td class="px-4 py-2.5 font-semibold">${b.planned_qty}</td>
                <td class="px-4 py-2.5 tabular-nums">${formatRupiah(b.unit_production_cost)}</td>
                <td class="px-4 py-2.5 text-slate-500">${formatDate(b.due_date)}</td>
                <td class="px-4 py-2.5">${getStatusBadge(b.qc_status)}</td>
                <td class="px-4 py-2.5 font-semibold text-emerald-700">${b.qc_passed_qty} / <span class="text-rose-600">${b.qc_rejected_qty}</span></td>
                <td class="px-4 py-2.5 text-right whitespace-nowrap space-x-2">
                  ${b.qc_status !== 'selesai' ? `<button data-qc-id="${b.id}" data-max="${b.planned_qty}" class="text-blue-600 hover:underline font-semibold">Selesaikan QC</button>` : '<span class="text-slate-400">Masuk Stok</span>'}
                  ${isOwner ? `<button data-del-batch="${b.id}" class="text-rose-600 hover:underline font-semibold">Hapus</button>` : ''}
                </td>
              </tr>
            `).join('') || '<tr><td colspan="9" class="px-4 py-6 text-center text-slate-400">Belum ada batch produksi.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;

  container.querySelector('#form-add-batch').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const { error } = await supabase.from('production_batches').insert({
      batch_code: fd.get('batch_code').trim().toUpperCase(),
      sku_id: fd.get('sku_id'),
      vendor_name: fd.get('vendor_name').trim(),
      planned_qty: Number(fd.get('planned_qty')),
      unit_production_cost: Number(fd.get('unit_production_cost') || 0),
      due_date: fd.get('due_date') || null,
      created_by: userId,
    });
    if (error) return showToast('Gagal membuat batch: ' + error.message, 'error');
    showToast('Batch produksi berhasil ditambahkan.', 'success');
    renderProduksi(container, { role, userId });
  });

  container.querySelectorAll('[data-qc-id]').forEach((btn) => btn.addEventListener('click', async () => {
    const max = Number(btn.dataset.max);
    const passedStr = prompt(`Masukkan jumlah unit LULUS QC (maks ${max}):`, String(max));
    if (passedStr === null) return;
    const passed = Number(passedStr);
    const rejected = Math.max(0, max - passed);
    if (Number.isNaN(passed) || passed < 0 || passed > max) return showToast('Jumlah QC tidak valid.', 'error');

    const { error } = await supabase.from('production_batches').update({
      qc_passed_qty: passed,
      qc_rejected_qty: rejected,
      qc_status: 'selesai',
      completed_date: todayISO(),
    }).eq('id', btn.dataset.qcId);

    if (error) return showToast('Gagal update QC: ' + error.message, 'error');
    showToast(`QC selesai! ${passed} unit otomatis masuk ke stok SKU.`, 'success');
    renderProduksi(container, { role, userId });
  }));

  if (isOwner) {
    container.querySelectorAll('[data-del-batch]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!confirm('Hapus batch produksi ini?')) return;
      const { error } = await supabase.from('production_batches').delete().eq('id', btn.dataset.delBatch);
      if (error) return showToast('Gagal menghapus: ' + error.message, 'error');
      showToast('Batch produksi dihapus.', 'success');
      renderProduksi(container, { role, userId });
    }));
  }
}
