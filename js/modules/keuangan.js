import { supabase } from '../supabase-config.js';
import { formatDate, formatRupiah, todayISO, escapeHtml, showToast, getStatusBadge, exportToCsv, openEditModal } from '../utils.js';

export async function renderKeuangan(container, { role, userId }) {
  const isOwner = role === 'owner';
  container.innerHTML = `<div class="py-12 text-center text-sm text-slate-500">Memuat data Keuangan &amp; Trafik...</div>`;

  const [{ data: entries }, { data: traffic }] = await Promise.all([
    supabase.from('finance_entries').select('*').order('entry_date', { ascending: false }).limit(60),
    supabase.from('traffic_logs').select('*').order('period_date', { ascending: false }).limit(30),
  ]);

  const finList = entries || [];
  const trafList = traffic || [];

  const totalMasuk = finList.filter((f) => f.entry_type === 'pemasukan').reduce((s, f) => s + Number(f.amount || 0), 0);
  const totalKeluar = finList.filter((f) => f.entry_type === 'pengeluaran').reduce((s, f) => s + Number(f.amount || 0), 0);
  const totalPromosi = finList.filter((f) => f.entry_type === 'pengeluaran' && f.category === 'promosi').reduce((s, f) => s + Number(f.amount || 0), 0);

  container.innerHTML = `
    <div class="mb-6">
      <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Keuangan &amp; Trafik</h1>
      <p class="text-xs text-slate-500 mt-0.5">Catat arus kas (omzet, biaya produksi, promosi/iklan) dan log pengunjung untuk indikator Rasio Konversi &amp; CAC.</p>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      <div class="bg-white rounded-2xl border border-emerald-200 p-4 shadow-sm">
        <div class="text-xs text-emerald-700 font-semibold">Total Pemasukan Tercatat</div>
        <div class="text-xl font-extrabold text-emerald-700 mt-1 tabular-nums">${formatRupiah(totalMasuk)}</div>
      </div>
      <div class="bg-white rounded-2xl border border-rose-200 p-4 shadow-sm">
        <div class="text-xs text-rose-700 font-semibold">Total Pengeluaran Tercatat</div>
        <div class="text-xl font-extrabold text-rose-700 mt-1 tabular-nums">${formatRupiah(totalKeluar)}</div>
      </div>
      <div class="bg-white rounded-2xl border border-amber-200 p-4 shadow-sm">
        <div class="text-xs text-amber-700 font-semibold">Biaya Promosi (Dasar CAC)</div>
        <div class="text-xl font-extrabold text-amber-700 mt-1 tabular-nums">${formatRupiah(totalPromosi)}</div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
      <form id="form-add-fin" class="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-sm">
        <h2 class="font-bold text-sm text-slate-900">+ Catat Transaksi Keuangan</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input name="entry_date" type="date" required value="${todayISO()}" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <select name="entry_type" class="rounded-xl border border-slate-200 px-3 py-2 text-xs">
            <option value="pengeluaran">Pengeluaran</option>
            <option value="pemasukan">Pemasukan</option>
          </select>
          <select name="category" class="rounded-xl border border-slate-200 px-3 py-2 text-xs">
            <option value="promosi">Promosi / Iklan</option>
            <option value="produksi">Produksi</option>
            <option value="operasional">Operasional</option>
            <option value="pengiriman">Pengiriman</option>
            <option value="penjualan">Penjualan</option>
            <option value="lainnya">Lainnya</option>
          </select>
          <input name="amount" type="number" min="0" required placeholder="Nominal (Rp)" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <input name="description" required placeholder="Keterangan transaksi" class="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-2" />
        </div>
        <button type="submit" class="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2 transition">Simpan Catatan</button>
      </form>

      <form id="form-add-traffic" class="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-sm">
        <h2 class="font-bold text-sm text-slate-900">+ Catat Pengunjung / Prospek</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input name="period_date" type="date" required value="${todayISO()}" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <select name="channel" class="rounded-xl border border-slate-200 px-3 py-2 text-xs">
            <option value="Semua">Semua Channel</option>
            <option value="Website">Website</option>
            <option value="Instagram">Instagram</option>
            <option value="TikTok">TikTok</option>
            <option value="WhatsApp">WhatsApp</option>
            <option value="Marketplace">Marketplace</option>
          </select>
          <input name="visitors_count" type="number" min="0" required placeholder="Jumlah Pengunjung" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <input name="leads_count" type="number" min="0" value="0" placeholder="Jumlah Prospek/Chat" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
        </div>
        <button type="submit" class="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 transition">Simpan Log Trafik</button>
      </form>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden lg:col-span-2">
        <div class="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2"><span class="font-bold text-sm">Buku Kas &amp; Biaya (${finList.length})</span><button id="btn-export-fin" class="rounded-lg border border-slate-200 hover:bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700">Export CSV</button></div>
        <div class="overflow-x-auto max-h-[380px]">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 text-slate-500 uppercase text-[10px] sticky top-0">
              <tr>
                <th class="px-4 py-2.5">Tanggal</th>
                <th class="px-4 py-2.5">Jenis</th>
                <th class="px-4 py-2.5">Kategori</th>
                <th class="px-4 py-2.5">Keterangan</th>
                <th class="px-4 py-2.5 text-right">Nominal</th>
                <th class="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${finList.map((f) => `
                <tr>
                  <td class="px-4 py-2.5 text-slate-500 whitespace-nowrap">${formatDate(f.entry_date)}</td>
                  <td class="px-4 py-2.5">${getStatusBadge(f.entry_type)}</td>
                  <td class="px-4 py-2.5 capitalize">${escapeHtml(f.category)}</td>
                  <td class="px-4 py-2.5">${escapeHtml(f.description)}</td>
                  <td class="px-4 py-2.5 text-right font-bold tabular-nums ${f.entry_type === 'pemasukan' ? 'text-emerald-700' : 'text-rose-600'}">${formatRupiah(f.amount)}</td>
                  <td class="px-4 py-2.5 text-right whitespace-nowrap space-x-2"><button data-edit-fin="${f.id}" class="text-blue-600 hover:underline font-semibold">Edit</button>${isOwner ? `<button data-del-fin="${f.id}" class="text-rose-600 hover:underline font-semibold">Hapus</button>` : ''}</td>
                </tr>
              `).join('') || '<tr><td colspan="6" class="px-4 py-6 text-center text-slate-400">Belum ada catatan keuangan.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>

      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-100 font-bold text-sm">Log Trafik (${trafList.length})</div>
        <div class="overflow-x-auto max-h-[380px]">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 text-slate-500 uppercase text-[10px] sticky top-0">
              <tr>
                <th class="px-3 py-2.5">Tgl</th>
                <th class="px-3 py-2.5">Channel</th>
                <th class="px-3 py-2.5 text-right">Visit</th>
                ${isOwner ? '<th class="px-3 py-2.5 text-right">Aksi</th>' : ''}
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${trafList.map((t) => `
                <tr>
                  <td class="px-3 py-2.5 text-slate-500 whitespace-nowrap">${formatDate(t.period_date)}</td>
                  <td class="px-3 py-2.5">${escapeHtml(t.channel)}</td>
                  <td class="px-3 py-2.5 text-right font-bold">${t.visitors_count}</td>
                  ${isOwner ? `<td class="px-3 py-2.5 text-right"><button data-del-traf="${t.id}" class="text-rose-600 hover:underline font-semibold">Hapus</button></td>` : ''}
                </tr>
              `).join('') || '<tr><td colspan="4" class="px-4 py-6 text-center text-slate-400">Belum ada data trafik.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#form-add-fin').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const { error } = await supabase.from('finance_entries').insert({
      entry_date: fd.get('entry_date'),
      entry_type: fd.get('entry_type'),
      category: fd.get('category'),
      amount: Number(fd.get('amount') || 0),
      description: fd.get('description').trim(),
      created_by: userId,
    });
    if (error) return showToast('Gagal menyimpan catatan: ' + error.message, 'error');
    showToast('Catatan keuangan berhasil disimpan.', 'success');
    renderKeuangan(container, { role, userId });
  });

  container.querySelector('#form-add-traffic').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const { error } = await supabase.from('traffic_logs').upsert({
      period_date: fd.get('period_date'),
      channel: fd.get('channel'),
      visitors_count: Number(fd.get('visitors_count') || 0),
      leads_count: Number(fd.get('leads_count') || 0),
    }, { onConflict: 'period_date,channel' });
    if (error) return showToast('Gagal menyimpan trafik: ' + error.message, 'error');
    showToast('Log trafik berhasil disimpan.', 'success');
    renderKeuangan(container, { role, userId });
  });

  container.querySelector('#btn-export-fin').addEventListener('click', () => {
    exportToCsv(
      `keuangan-zerotwin-${todayISO()}.csv`,
      ['Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Nominal'],
      finList.map((f) => [f.entry_date, f.entry_type, f.category, f.description, f.amount])
    );
  });

  container.querySelectorAll('[data-edit-fin]').forEach((btn) => btn.addEventListener('click', () => {
    const f = finList.find((x) => x.id === btn.dataset.editFin);
    if (!f) return;
    openEditModal({
      title: 'Edit Catatan Keuangan',
      fields: [
        { name: 'entry_date', label: 'Tanggal', type: 'date', value: f.entry_date, required: true },
        { name: 'entry_type', label: 'Jenis', type: 'select', value: f.entry_type, options: [{ value: 'pengeluaran', label: 'Pengeluaran' }, { value: 'pemasukan', label: 'Pemasukan' }] },
        { name: 'category', label: 'Kategori', type: 'select', value: f.category, options: [
          { value: 'promosi', label: 'Promosi / Iklan' },
          { value: 'produksi', label: 'Produksi' },
          { value: 'operasional', label: 'Operasional' },
          { value: 'pengiriman', label: 'Pengiriman' },
          { value: 'penjualan', label: 'Penjualan' },
          { value: 'lainnya', label: 'Lainnya' },
        ] },
        { name: 'amount', label: 'Nominal (Rp)', type: 'number', min: 0, value: f.amount, required: true },
        { name: 'description', label: 'Keterangan', type: 'textarea', value: f.description || '', required: true, full: true },
      ],
      onSubmit: async (fd) => {
        const { error } = await supabase.from('finance_entries').update({
          entry_date: fd.get('entry_date'),
          entry_type: fd.get('entry_type'),
          category: fd.get('category'),
          amount: Number(fd.get('amount') || 0),
          description: fd.get('description').trim(),
        }).eq('id', f.id);
        if (error) { showToast('Gagal memperbarui catatan: ' + error.message, 'error'); return false; }
        showToast('Catatan keuangan diperbarui.', 'success');
        renderKeuangan(container, { role, userId });
      },
    });
  }));

  if (isOwner) {
    container.querySelectorAll('[data-del-fin]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!confirm('Hapus catatan keuangan ini?')) return;
      const { error } = await supabase.from('finance_entries').delete().eq('id', btn.dataset.delFin);
      if (error) return showToast('Gagal menghapus: ' + error.message, 'error');
      showToast('Catatan keuangan dihapus.', 'success');
      renderKeuangan(container, { role, userId });
    }));

    container.querySelectorAll('[data-del-traf]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!confirm('Hapus log trafik ini?')) return;
      const { error } = await supabase.from('traffic_logs').delete().eq('id', btn.dataset.delTraf);
      if (error) return showToast('Gagal menghapus: ' + error.message, 'error');
      showToast('Log trafik dihapus.', 'success');
      renderKeuangan(container, { role, userId });
    }));
  }
}
