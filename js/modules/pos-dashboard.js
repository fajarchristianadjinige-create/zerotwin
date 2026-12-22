import { supabase } from '../supabase-config.js';
import { formatRupiah, formatNumber, formatDate, escapeHtml, getStatusBadge, showToast } from '../utils.js';

let posPayChart = null;

export async function loadPOSDashboard() {
  const container = document.getElementById('section-pos-dashboard');
  if (!supabase) {
    container.innerHTML = `<div class="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-slate-600">Hubungkan Supabase di <code>js/supabase-config.js</code> untuk membuka Dashboard POS.</div>`;
    return;
  }

  try {
    const [kpiRes, ordersRes] = await Promise.all([
      supabase.from('v_kpi_pos_today').select('*').maybeSingle(),
      supabase
        .from('orders')
        .select('order_number, order_date, total_amount, payment_method, status, customers(full_name)')
        .eq('channel', 'Offline')
        .order('order_date', { ascending: false })
        .limit(20),
    ]);

    if (kpiRes.error) throw kpiRes.error;
    if (ordersRes.error) throw ordersRes.error;

    const kpi = kpiRes.data || {};
    const orders = ordersRes.data || [];
    const txToday = Number(kpi.tx_count_today || 0);
    const revToday = Number(kpi.revenue_today || 0);
    const avgBasket = txToday > 0 ? revToday / txToday : 0;

    container.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 class="text-xl font-bold text-slate-900">Dashboard Khusus POS / Kasir</h2>
          <p class="text-xs text-slate-500">Ringkasan transaksi kasir hari ini &amp; rekonsiliasi metode pembayaran</p>
        </div>
        <button id="btn-refresh-pos-dash" class="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700">
          Muat Ulang
        </button>
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div class="bg-white rounded-2xl border border-slate-200 p-4">
          <p class="text-xs text-slate-500 mb-1">Omzet Hari Ini</p>
          <p class="text-lg sm:text-xl font-bold text-emerald-700 tabular-nums">${formatRupiah(revToday)}</p>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200 p-4">
          <p class="text-xs text-slate-500 mb-1">Transaksi Hari Ini</p>
          <p class="text-lg sm:text-xl font-bold text-slate-900 tabular-nums">${formatNumber(txToday)}</p>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200 p-4">
          <p class="text-xs text-slate-500 mb-1">Unit Terjual Hari Ini</p>
          <p class="text-lg sm:text-xl font-bold text-sky-700 tabular-nums">${formatNumber(kpi.items_sold_today || 0)}</p>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200 p-4">
          <p class="text-xs text-slate-500 mb-1">Rata-rata Nilai Struk</p>
          <p class="text-lg sm:text-xl font-bold text-indigo-700 tabular-nums">${formatRupiah(avgBasket)}</p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div class="bg-white rounded-2xl border border-slate-200 p-4">
          <h3 class="text-sm font-semibold text-slate-900 mb-3">Rekap Pembayaran Hari Ini</h3>
          <div class="h-56 relative mb-3">
            <canvas id="chart-pos-payment"></canvas>
          </div>
          <div class="space-y-1.5 text-xs">
            <div class="flex justify-between"><span class="text-slate-500">Tunai</span><span class="font-semibold tabular-nums">${formatRupiah(kpi.tunai_today)}</span></div>
            <div class="flex justify-between"><span class="text-slate-500">QRIS</span><span class="font-semibold tabular-nums">${formatRupiah(kpi.qris_today)}</span></div>
            <div class="flex justify-between"><span class="text-slate-500">Transfer</span><span class="font-semibold tabular-nums">${formatRupiah(kpi.transfer_today)}</span></div>
            <div class="flex justify-between"><span class="text-slate-500">Debit / Kartu</span><span class="font-semibold tabular-nums">${formatRupiah(kpi.kartu_today)}</span></div>
          </div>
        </div>

        <div class="lg:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div class="p-4 border-b border-slate-100">
            <h3 class="text-sm font-semibold text-slate-900">Riwayat Transaksi POS Terbaru (${orders.length})</h3>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs text-left">
              <thead class="bg-slate-50 text-slate-500">
                <tr>
                  <th class="p-3">No. Struk</th>
                  <th class="p-3">Pelanggan</th>
                  <th class="p-3">Metode</th>
                  <th class="p-3">Status</th>
                  <th class="p-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${orders.length === 0 ? `<tr><td colspan="5" class="p-6 text-center text-slate-400">Belum ada transaksi POS.</td></tr>` : orders.map((o) => `
                  <tr>
                    <td class="p-3 font-medium text-slate-900">${escapeHtml(o.order_number)}<div class="text-[11px] font-normal text-slate-400">${formatDate(o.order_date)}</div></td>
                    <td class="p-3 text-slate-700">${escapeHtml(o.customers?.full_name || 'Walk-in')}</td>
                    <td class="p-3 uppercase font-medium text-slate-600">${escapeHtml(o.payment_method || '-')}</td>
                    <td class="p-3">${getStatusBadge(o.status)}</td>
                    <td class="p-3 text-right tabular-nums font-semibold text-emerald-700">${formatRupiah(o.total_amount)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    document.getElementById('btn-refresh-pos-dash')?.addEventListener('click', loadPOSDashboard);

    const ctx = document.getElementById('chart-pos-payment');
    if (posPayChart) posPayChart.destroy();
    const values = [
      Number(kpi.tunai_today || 0),
      Number(kpi.qris_today || 0),
      Number(kpi.transfer_today || 0),
      Number(kpi.kartu_today || 0),
    ];
    const hasData = values.some((v) => v > 0);
    posPayChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Tunai', 'QRIS', 'Transfer', 'Debit/Kartu'],
        datasets: [{
          data: hasData ? values : [1, 0, 0, 0],
          backgroundColor: hasData ? ['#10b981', '#0ea5e9', '#6366f1', '#f59e0b'] : ['#e2e8f0', '#e2e8f0', '#e2e8f0', '#e2e8f0'],
          borderWidth: 0,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } },
      },
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat Dashboard POS', 'error');
  }
}
