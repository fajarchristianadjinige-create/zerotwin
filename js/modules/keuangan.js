import { supabase } from '../supabase-config.js';
import { formatRupiah, formatDate, todayISO, escapeHtml, showToast } from '../utils.js';

export async function loadKeuangan() {
  const container = document.getElementById('section-keuangan');
  if (!supabase) return;

  try {
    const [kpiRes, expRes] = await Promise.all([
      supabase.from('v_zerotwin_kpi').select('total_sales, total_prod_cost, total_expenses, net_profit').maybeSingle(),
      supabase.from('expenses').select('*').order('expense_date', { ascending: false }).limit(50),
    ]);
    if (expRes.error) throw expRes.error;

    const kpi = kpiRes.data || {};
    const expenses = expRes.data || [];

    container.innerHTML = `
      <div class="mb-5">
        <p class="text-[11px] font-bold uppercase tracking-widest text-blue-600">Keuangan &amp; Biaya</p>
        <h2 class="text-2xl font-extrabold text-neutral-950">Keuntungan &amp; Catatan Biaya</h2>
        <p class="text-xs text-zinc-500">Rekap penjualan lunas dikurangi biaya produksi dan biaya operasional/promosi.</p>
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div class="bg-white rounded-2xl border border-zinc-200 p-4">
          <p class="text-xs text-zinc-500">Penjualan Lunas</p>
          <p class="text-lg font-extrabold text-blue-600 tabular-nums">${formatRupiah(kpi.total_sales)}</p>
        </div>
        <div class="bg-white rounded-2xl border border-zinc-200 p-4">
          <p class="text-xs text-zinc-500">Biaya Produksi</p>
          <p class="text-lg font-extrabold text-neutral-950 tabular-nums">${formatRupiah(kpi.total_prod_cost)}</p>
        </div>
        <div class="bg-white rounded-2xl border border-zinc-200 p-4">
          <p class="text-xs text-zinc-500">Biaya Lain / Promosi</p>
          <p class="text-lg font-extrabold text-rose-600 tabular-nums">${formatRupiah(kpi.total_expenses)}</p>
        </div>
        <div class="bg-neutral-950 text-white rounded-2xl p-4">
          <p class="text-xs text-zinc-400">Keuntungan Bersih</p>
          <p class="text-lg font-extrabold tabular-nums">${formatRupiah(kpi.net_profit)}</p>
        </div>
      </div>

      <form id="form-add-exp" class="bg-white rounded-2xl border border-zinc-200 p-4 mb-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <input name="expense_date" type="date" value="${todayISO()}" required class="px-3 py-2 rounded-xl border border-zinc-300 text-sm" />
        <select name="category" class="px-3 py-2 rounded-xl border border-zinc-300 bg-white text-sm">
          <option value="promosi">Promosi / Iklan</option>
          <option value="bahan">Bahan Baku</option>
          <option value="produksi">Produksi</option>
          <option value="operasional">Operasional</option>
          <option value="lainnya">Lainnya</option>
        </select>
        <input name="amount" type="number" min="0" required placeholder="Nominal (Rp)" class="px-3 py-2 rounded-xl border border-zinc-300 text-sm" />
        <input name="description" required placeholder="Keterangan biaya" class="px-3 py-2 rounded-xl border border-zinc-300 text-sm" />
        <div class="sm:col-span-4">
          <button type="submit" class="px-4 py-2 rounded-xl bg-neutral-950 hover:bg-blue-600 text-white text-xs font-bold transition">Simpan Biaya</button>
        </div>
      </form>

      <div class="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-zinc-50 text-zinc-500">
              <tr>
                <th class="p-3">Tanggal</th>
                <th class="p-3">Kategori</th>
                <th class="p-3">Keterangan</th>
                <th class="p-3 text-right">Nominal</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-100">
              ${expenses.map((e) => `
                <tr>
                  <td class="p-3 text-zinc-500 whitespace-nowrap">${formatDate(e.expense_date)}</td>
                  <td class="p-3 capitalize font-semibold text-neutral-900">${escapeHtml(e.category)}</td>
                  <td class="p-3 text-zinc-700">${escapeHtml(e.description)}</td>
                  <td class="p-3 text-right tabular-nums font-bold text-rose-600">${formatRupiah(e.amount)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('form-add-exp')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const { error } = await supabase.from('expenses').insert({
        expense_date: fd.get('expense_date'),
        category: fd.get('category'),
        amount: Number(fd.get('amount')),
        description: fd.get('description').trim(),
      });
      if (error) return showToast(error.message, 'error');
      showToast('Biaya berhasil dicatat', 'success');
      loadKeuangan();
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat keuangan', 'error');
  }
}
