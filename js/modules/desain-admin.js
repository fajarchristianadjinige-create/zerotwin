import { supabase } from '../supabase-config.js';
import { formatRupiah, escapeHtml, getStatusBadge, showToast } from '../utils.js';

export async function loadDesainAdmin() {
  const container = document.getElementById('section-desain');
  if (!supabase) return;

  try {
    const { data, error } = await supabase
      .from('designs')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;

    const designs = data || [];
    const pendingPrice = designs.filter((d) => d.status === 'available' && Number(d.selling_price) === 0).length;

    container.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 mb-5">
        <div>
          <p class="text-[11px] font-bold uppercase tracking-widest text-blue-600">Modul Kode Desain</p>
          <h2 class="text-2xl font-extrabold text-neutral-950">Kode Desain &amp; Harga Jual</h2>
          <p class="text-xs text-zinc-500">Tetapkan harga jual agar desain tayang di <code>katalog.html</code>. Desain <strong>Sold</strong> terkunci permanen.</p>
        </div>
        ${pendingPrice > 0 ? `<span class="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">${pendingPrice} desain menunggu harga</span>` : ''}
      </div>

      <div class="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-zinc-50 text-zinc-500">
              <tr>
                <th class="p-3">Desain</th>
                <th class="p-3">Jenis</th>
                <th class="p-3">Status</th>
                <th class="p-3 text-right">Harga Jual</th>
                <th class="p-3 text-right">Est. Biaya</th>
                <th class="p-3">File Cetak</th>
                <th class="p-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-100">
              ${designs.map((d) => `
                <tr>
                  <td class="p-3">
                    <div class="flex items-center gap-2.5">
                      ${d.image_url
                        ? `<img src="${escapeHtml(d.image_url)}" class="w-10 h-10 rounded-lg object-cover border border-zinc-200" />`
                        : `<div class="w-10 h-10 rounded-lg bg-zinc-100 flex items-center justify-center text-[9px] font-bold text-zinc-400">${escapeHtml(d.design_code)}</div>`}
                      <div>
                        <div class="font-bold text-neutral-950">${escapeHtml(d.design_code)}</div>
                        <div class="text-[11px] text-zinc-500">${escapeHtml(d.design_name)}</div>
                      </div>
                    </div>
                  </td>
                  <td class="p-3 text-zinc-600">${escapeHtml(d.design_type)}</td>
                  <td class="p-3">${getStatusBadge(d.status)}</td>
                  <td class="p-3 text-right tabular-nums font-bold ${Number(d.selling_price) > 0 ? 'text-blue-700' : 'text-amber-600'}">
                    ${Number(d.selling_price) > 0 ? formatRupiah(d.selling_price) : 'Belum diset'}
                  </td>
                  <td class="p-3 text-right tabular-nums text-zinc-500">${formatRupiah(d.estimated_cost)}</td>
                  <td class="p-3">${d.print_file_url ? `<a href="${escapeHtml(d.print_file_url)}" target="_blank" rel="noopener" class="text-blue-600 font-semibold hover:underline">Buka →</a>` : '-'}</td>
                  <td class="p-3 text-right whitespace-nowrap space-x-1">
                    ${d.status !== 'sold' ? `
                      <button type="button" class="btn-set-price px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                        data-id="${d.id}" data-code="${escapeHtml(d.design_code)}" data-price="${d.selling_price}" data-cost="${d.estimated_cost}">
                        Atur Harga
                      </button>
                      <button type="button" class="btn-del-design px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold"
                        data-id="${d.id}" data-code="${escapeHtml(d.design_code)}">
                        Hapus
                      </button>
                    ` : `<span class="text-[11px] text-zinc-400 font-medium">Terkunci</span>`}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.querySelectorAll('.btn-set-price').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const priceIn = prompt(`Masukkan Harga Jual (Rp) untuk ${btn.dataset.code}:`, btn.dataset.price || '249000');
        if (priceIn === null) return;
        const costIn = prompt(`Masukkan Estimasi Biaya Produksi (Rp) untuk ${btn.dataset.code}:`, btn.dataset.cost || '95000');
        if (costIn === null) return;
        const price = Number(priceIn);
        const cost = Number(costIn);
        if (Number.isNaN(price) || price < 0 || Number.isNaN(cost) || cost < 0) {
          return showToast('Nominal tidak valid', 'error');
        }
        const { error } = await supabase
          .from('designs')
          .update({ selling_price: price, estimated_cost: cost })
          .eq('id', btn.dataset.id);
        if (error) return showToast(error.message, 'error');
        showToast(price > 0 ? 'Harga ditetapkan! Desain otomatis tayang di katalog publik.' : 'Harga diperbarui.', 'success');
        loadDesainAdmin();
      });
    });

    document.querySelectorAll('.btn-del-design').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm(`Hapus desain "${btn.dataset.code}"?`)) return;
        const { error } = await supabase.from('designs').delete().eq('id', btn.dataset.id);
        if (error) {
          if (error.code === '23503') return showToast('Desain sudah terhubung ke pesanan dan tidak bisa dihapus.', 'error');
          return showToast(error.message, 'error');
        }
        showToast('Desain berhasil dihapus', 'success');
        loadDesainAdmin();
      });
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat kode desain', 'error');
  }
}
