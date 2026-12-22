import { supabase } from '../supabase-config.js';
import { formatRupiah, formatNumber, formatDate, todayISO, escapeHtml, getStatusBadge, showToast } from '../utils.js';

export async function loadKeuangan() {
  const container = document.getElementById('section-keuangan');
  if (!supabase) {
    container.innerHTML = `<div class="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-slate-600">Hubungkan Supabase di <code>js/supabase-config.js</code> untuk mengelola Keuangan &amp; Trafik.</div>`;
    return;
  }

  try {
    const [finRes, trafRes] = await Promise.all([
      supabase.from('finance_entries').select('*').order('entry_date', { ascending: false }).limit(50),
      supabase.from('traffic_logs').select('*').order('period_date', { ascending: false }).limit(20),
    ]);

    if (finRes.error) {
      if (finRes.error.code === '42501') {
        container.innerHTML = `<div class="p-6 bg-amber-50 rounded-2xl border border-amber-200 text-sm text-amber-900">Akses modul Keuangan dibatasi hanya untuk peran <strong>owner</strong> atau <strong>admin</strong>.</div>`;
        return;
      }
      throw finRes.error;
    }

    const entries = finRes.data || [];
    const traffic = trafRes.data || [];
    const totalIn = entries.filter((e) => e.entry_type === 'pemasukan').reduce((a, b) => a + Number(b.amount), 0);
    const totalOut = entries.filter((e) => e.entry_type === 'pengeluaran').reduce((a, b) => a + Number(b.amount), 0);

    container.innerHTML = `
      <div class="mb-5">
        <h2 class="text-xl font-bold text-slate-900">Keuangan &amp; Rekap Trafik</h2>
        <p class="text-xs text-slate-500">Catat biaya promosi/produksi untuk KPI <strong>CAC</strong>, serta trafik pengunjung untuk <strong>Rasio Konversi</strong></p>
      </div>

      <div class="grid grid-cols-2 gap-3 mb-5">
        <div class="bg-white rounded-2xl border border-slate-200 p-4">
          <p class="text-xs text-slate-500">Total Pemasukan Tercatat</p>
          <p class="text-lg font-bold text-emerald-700 tabular-nums">${formatRupiah(totalIn)}</p>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200 p-4">
          <p class="text-xs text-slate-500">Total Pengeluaran Tercatat</p>
          <p class="text-lg font-bold text-rose-700 tabular-nums">${formatRupiah(totalOut)}</p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-5">
        <form id="form-add-finance" class="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <h3 class="text-sm font-semibold text-slate-900">Catat Transaksi Keuangan</h3>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-xs text-slate-600 mb-1">Tanggal</label>
              <input name="entry_date" type="date" value="${todayISO()}" required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs text-slate-600 mb-1">Jenis</label>
              <select name="entry_type" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                <option value="pengeluaran">Pengeluaran</option>
                <option value="pemasukan">Pemasukan</option>
              </select>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-xs text-slate-600 mb-1">Kategori</label>
              <select name="category" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                <option value="promosi">Promosi / Iklan</option>
                <option value="produksi">Produksi</option>
                <option value="operasional">Operasional</option>
                <option value="pengiriman">Pengiriman</option>
                <option value="penjualan">Penjualan</option>
                <option value="lainnya">Lainnya</option>
              </select>
            </div>
            <div>
              <label class="block text-xs text-slate-600 mb-1">Nominal (Rp)</label>
              <input name="amount" type="number" min="0" required placeholder="250000" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <input name="description" required placeholder="Keterangan (mis. Iklan Instagram Mingguan)" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          <button type="submit" class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">
            Simpan Transaksi
          </button>
        </form>

        <form id="form-add-traffic" class="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <h3 class="text-sm font-semibold text-slate-900">Input Trafik Pengunjung (Konversi)</h3>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-xs text-slate-600 mb-1">Tanggal Periode</label>
              <input name="period_date" type="date" value="${todayISO()}" required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs text-slate-600 mb-1">Channel</label>
              <select name="channel" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                <option>Semua</option>
                <option>Instagram</option>
                <option>Website</option>
                <option>WhatsApp</option>
                <option>Marketplace</option>
              </select>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-xs text-slate-600 mb-1">Jml. Pengunjung</label>
              <input name="visitors_count" type="number" min="0" required placeholder="200" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs text-slate-600 mb-1">Jml. Prospek / Chat</label>
              <input name="leads_count" type="number" min="0" value="0" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <input name="notes" placeholder="Catatan periode (opsional)" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">
            Simpan Trafik
          </button>
        </form>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div class="p-4 border-b border-slate-100"><h3 class="text-sm font-semibold text-slate-900">Buku Kas Keuangan</h3></div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs text-left">
              <thead class="bg-slate-50 text-slate-500">
                <tr>
                  <th class="p-3">Tanggal</th>
                  <th class="p-3">Keterangan</th>
                  <th class="p-3">Jenis</th>
                  <th class="p-3 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${entries.map((e) => `
                  <tr>
                    <td class="p-3 text-slate-500 whitespace-nowrap">${formatDate(e.entry_date)}</td>
                    <td class="p-3 font-medium text-slate-800">${escapeHtml(e.description)}<div class="text-[11px] font-normal text-slate-400 capitalize">${escapeHtml(e.category)}</div></td>
                    <td class="p-3">${getStatusBadge(e.entry_type)}</td>
                    <td class="p-3 text-right tabular-nums font-semibold ${e.entry_type === 'pemasukan' ? 'text-emerald-700' : 'text-rose-700'}">${formatRupiah(e.amount)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div class="p-4 border-b border-slate-100"><h3 class="text-sm font-semibold text-slate-900">Log Trafik Pengunjung</h3></div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs text-left">
              <thead class="bg-slate-50 text-slate-500">
                <tr>
                  <th class="p-3">Tanggal</th>
                  <th class="p-3">Channel</th>
                  <th class="p-3 text-right">Pengunjung</th>
                  <th class="p-3 text-right">Prospek</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${traffic.map((t) => `
                  <tr>
                    <td class="p-3 text-slate-500 whitespace-nowrap">${formatDate(t.period_date)}</td>
                    <td class="p-3 font-medium text-slate-800">${escapeHtml(t.channel)}</td>
                    <td class="p-3 text-right tabular-nums">${formatNumber(t.visitors_count)}</td>
                    <td class="p-3 text-right tabular-nums">${formatNumber(t.leads_count)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    document.getElementById('form-add-finance')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const { error } = await supabase.from('finance_entries').insert({
        entry_date: fd.get('entry_date'),
        entry_type: fd.get('entry_type'),
        category: fd.get('category'),
        amount: Number(fd.get('amount')),
        description: fd.get('description').trim(),
      });
      if (error) return showToast(error.message, 'error');
      showToast('Transaksi keuangan tersimpan', 'success');
      loadKeuangan();
    });

    document.getElementById('form-add-traffic')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const { error } = await supabase.from('traffic_logs').upsert({
        period_date: fd.get('period_date'),
        channel: fd.get('channel'),
        visitors_count: Number(fd.get('visitors_count')),
        leads_count: Number(fd.get('leads_count') || 0),
        notes: fd.get('notes').trim() || null,
      }, { onConflict: 'period_date,channel' });
      if (error) return showToast(error.message, 'error');
      showToast('Data trafik pengunjung tersimpan', 'success');
      loadKeuangan();
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat modul keuangan', 'error');
  }
}
