import { supabase } from '../supabase-config.js';
import { formatDate, formatRupiah, escapeHtml, getStatusBadge, showToast } from '../utils.js';

export async function loadProduksi(currentProfile) {
  const container = document.getElementById('section-produksi');
  if (!supabase) return;

  try {
    const { data, error } = await supabase
      .from('orders')
      .select('*, designs(design_code, design_name, design_type, image_url, print_file_url), customers(full_name)')
      .eq('payment_status', 'lunas')
      .order('paid_at', { ascending: false });
    if (error) throw error;

    const queue = data || [];
    const activeCount = queue.filter((o) => o.production_status !== 'selesai_produksi').length;

    container.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 mb-5">
        <div>
          <p class="text-[11px] font-bold uppercase tracking-widest text-blue-600">Ruang Kerja Tim Produksi</p>
          <h2 class="text-2xl font-extrabold text-neutral-950">Antrean Produksi (Pesanan Lunas)</h2>
          <p class="text-xs text-zinc-500">Hanya pesanan yang sudah <strong>Lunas (Desain Sold)</strong> yang masuk ke sini. Setelah ditandai <strong>Selesai Produksi</strong>, produk diteruskan ke Tim Gudang.</p>
        </div>
        <span class="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-bold">${activeCount} pesanan aktif</span>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        ${queue.length === 0 ? `<div class="col-span-full bg-white rounded-2xl border border-zinc-200 p-8 text-center text-sm text-zinc-400">Belum ada antrean pesanan lunas.</div>` : queue.map((o) => `
          <div class="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-col gap-3">
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-center gap-3">
                ${o.designs?.image_url
                  ? `<img src="${escapeHtml(o.designs.image_url)}" class="w-14 h-14 rounded-xl object-cover border border-zinc-200" />`
                  : `<div class="w-14 h-14 rounded-xl bg-neutral-950 text-white flex items-center justify-center text-xs font-bold">${escapeHtml(o.designs?.design_code || '-')}</div>`}
                <div>
                  <div class="font-extrabold text-sm text-neutral-950">${escapeHtml(o.order_number)}</div>
                  <div class="text-xs font-semibold text-zinc-700">${escapeHtml(o.designs?.design_code || '-')} — ${escapeHtml(o.designs?.design_name || '-')}</div>
                  <div class="text-[11px] text-zinc-500">Ukuran: <strong>${escapeHtml(o.size)}</strong> • Pembeli: ${escapeHtml(o.customers?.full_name || '-')} • ${formatDate(o.paid_at || o.order_date)}</div>
                </div>
              </div>
              ${getStatusBadge(o.production_status)}
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 text-xs bg-zinc-50 rounded-xl p-2.5">
              <span>${o.designs?.print_file_url
                ? `<a href="${escapeHtml(o.designs.print_file_url)}" target="_blank" rel="noopener" class="text-blue-600 font-bold hover:underline">Buka File Desain Siap Cetak →</a>`
                : `<span class="text-zinc-400">File siap cetak belum ditautkan</span>`}
              </span>
              <span class="text-zinc-500">Biaya Aktual: <strong class="text-neutral-900">${formatRupiah(o.actual_production_cost)}</strong></span>
            </div>

            ${o.production_notes ? `<p class="text-[11px] text-zinc-600 italic">Catatan: ${escapeHtml(o.production_notes)}</p>` : ''}

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-zinc-100">
              <select class="sel-prod-status px-3 py-2 rounded-xl border border-zinc-300 bg-white text-xs font-semibold" data-id="${o.id}">
                <option value="menunggu_file" ${o.production_status === 'menunggu_file' ? 'selected' : ''}>Menunggu File</option>
                <option value="proses" ${o.production_status === 'proses' ? 'selected' : ''}>Cetak / Jahit</option>
                <option value="qc" ${o.production_status === 'qc' ? 'selected' : ''}>Quality Control (QC)</option>
                <option value="selesai_produksi" ${o.production_status === 'selesai_produksi' ? 'selected' : ''}>Selesai Produksi</option>
              </select>
              <button type="button" class="btn-prod-cost px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-semibold text-zinc-800"
                data-id="${o.id}" data-cost="${o.actual_production_cost}" data-note="${escapeHtml(o.production_notes || '')}">
                Catat Biaya / QC
              </button>
              <span class="flex items-center justify-center text-[11px] font-semibold text-zinc-500 bg-zinc-50 rounded-xl px-2">
                Gudang: ${escapeHtml(o.fulfillment_status.replace(/_/g, ' '))}
              </span>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    document.querySelectorAll('.sel-prod-status').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const next = sel.value;
        const payload = { production_status: next };
        if (next === 'selesai_produksi') payload.production_done_at = new Date().toISOString();
        const { error } = await supabase.from('orders').update(payload).eq('id', sel.dataset.id);
        if (error) return showToast(error.message, 'error');
        showToast(next === 'selesai_produksi' ? 'Selesai produksi! Siap diserahterimakan ke Tim Gudang.' : 'Progres produksi diperbarui.', 'success');
        loadProduksi(currentProfile);
      });
    });

    document.querySelectorAll('.btn-prod-cost').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const costIn = prompt('Biaya produksi aktual (Rp):', btn.dataset.cost || '0');
        if (costIn === null) return;
        const noteIn = prompt('Catatan QC / produksi:', btn.dataset.note || '');
        if (noteIn === null) return;
        const { error } = await supabase
          .from('orders')
          .update({ actual_production_cost: Number(costIn || 0), production_notes: noteIn.trim() || null })
          .eq('id', btn.dataset.id);
        if (error) return showToast(error.message, 'error');
        showToast('Biaya produksi & catatan QC tersimpan.', 'success');
        loadProduksi(currentProfile);
      });
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat halaman produksi', 'error');
  }
}
