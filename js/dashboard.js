import { supabase } from './supabase-config.js';
import { formatRupiah, formatNumber, formatPercent, escapeHtml, showToast } from './utils.js';

let skuChartInstance = null;
let customerChartInstance = null;

export async function loadDashboard() {
  const container = document.getElementById('section-dashboard');
  if (!supabase) {
    container.innerHTML = `<div class="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-slate-600">
      Hubungkan Supabase terlebih dahulu di <code class="bg-slate-100 px-1 rounded">js/supabase-config.js</code> untuk menampilkan data KPI.
    </div>`;
    return;
  }

  try {
    const [summaryRes, skuRes] = await Promise.all([
      supabase.from('v_kpi_summary').select('*').maybeSingle(),
      supabase.from('v_kpi_sales_per_sku').select('*').order('units_sold', { ascending: false }),
    ]);

    if (summaryRes.error) throw summaryRes.error;
    if (skuRes.error) throw skuRes.error;

    const kpi = summaryRes.data || {};
    const skus = skuRes.data || [];

    const restockList = skus.filter(
      (s) => s.stock_qty <= s.min_stock_alert || (s.sell_through_pct >= 50 && s.stock_qty <= 10)
    );

    const kpiCards = [
      { label: 'Omzet Penjualan', value: formatRupiah(kpi.total_revenue), hint: `${formatNumber(kpi.total_units_sold)} unit terjual`, accent: 'text-slate-900' },
      { label: 'Margin Kontribusi', value: formatRupiah(kpi.total_contribution_margin), hint: 'Harga jual − HPP variabel', accent: 'text-emerald-700' },
      { label: 'Sell-Through Rate', value: formatPercent(kpi.sell_through_pct), hint: `Sisa stok: ${formatNumber(kpi.total_stock_available)} unit`, accent: 'text-sky-700' },
      { label: 'Rasio Konversi', value: formatPercent(kpi.conversion_rate_pct), hint: `${formatNumber(kpi.total_orders)} order / ${formatNumber(kpi.total_visitors)} trafik`, accent: 'text-indigo-700' },
      { label: 'Biaya Akuisisi (CAC)', value: formatRupiah(kpi.cac_amount), hint: `Promosi: ${formatRupiah(kpi.total_promo_cost)}`, accent: 'text-amber-700' },
      { label: 'Retur / Komplain', value: formatPercent(kpi.return_complaint_rate_pct), hint: `${formatNumber(kpi.total_returns_complaints)} dari ${formatNumber(kpi.total_orders)} order`, accent: 'text-rose-700' },
      { label: 'Repeat Purchase', value: formatPercent(kpi.repeat_purchase_rate_pct), hint: `${formatNumber(kpi.repeat_customers)} / ${formatNumber(kpi.total_buying_customers)} pelanggan`, accent: 'text-emerald-700' },
    ];

    container.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 class="text-xl font-bold text-slate-900">Dashboard Pengambilan Keputusan (4.5)</h2>
          <p class="text-xs text-slate-500">Agregasi real-time dari <code>v_kpi_summary</code> &amp; <code>v_kpi_sales_per_sku</code></p>
        </div>
        <button id="btn-refresh-dashboard" class="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700">
          Muat Ulang
        </button>
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        ${kpiCards.map((c) => `
          <div class="bg-white rounded-2xl border border-slate-200 p-4">
            <p class="text-xs font-medium text-slate-500 mb-1">${escapeHtml(c.label)}</p>
            <p class="text-lg sm:text-xl font-bold tabular-nums ${c.accent}">${escapeHtml(c.value)}</p>
            <p class="text-[11px] text-slate-400 mt-1">${escapeHtml(c.hint)}</p>
          </div>
        `).join('')}
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
        <div class="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-4">
          <h3 class="text-sm font-semibold text-slate-900 mb-3">Penjualan &amp; Stok per SKU</h3>
          <div class="h-64 relative">
            <canvas id="chart-sku-sales"></canvas>
          </div>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200 p-4">
          <h3 class="text-sm font-semibold text-slate-900 mb-3">Loyalitas Pelanggan</h3>
          <div class="h-64 relative flex items-center justify-center">
            <canvas id="chart-customer-mix"></canvas>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="bg-white rounded-2xl border border-slate-200 p-4">
          <h3 class="text-sm font-semibold text-slate-900 mb-3">Prioritas Restock / Produksi Ulang</h3>
          ${restockList.length === 0 ? `<p class="text-xs text-slate-500">Semua stok SKU saat ini dalam batas aman.</p>` : `
            <div class="overflow-x-auto">
              <table class="w-full text-xs text-left">
                <thead>
                  <tr class="text-slate-500 border-b border-slate-100">
                    <th class="py-2 pr-3">SKU</th>
                    <th class="py-2 pr-3 text-right">Terjual</th>
                    <th class="py-2 pr-3 text-right">Stok</th>
                    <th class="py-2 text-right">Sell-through</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${restockList.map((r) => `
                    <tr>
                      <td class="py-2 pr-3 font-medium text-slate-800">${escapeHtml(r.sku_code)}<div class="text-[11px] font-normal text-slate-400">${escapeHtml(r.design_name)}</div></td>
                      <td class="py-2 pr-3 text-right tabular-nums">${formatNumber(r.units_sold)}</td>
                      <td class="py-2 pr-3 text-right tabular-nums font-semibold ${r.stock_qty <= r.min_stock_alert ? 'text-rose-600' : 'text-amber-600'}">${formatNumber(r.stock_qty)}</td>
                      <td class="py-2 text-right tabular-nums">${formatPercent(r.sell_through_pct)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>

        <div class="bg-white rounded-2xl border border-slate-200 p-4">
          <h3 class="text-sm font-semibold text-slate-900 mb-3">Performa Margin per SKU</h3>
          <div class="overflow-x-auto">
            <table class="w-full text-xs text-left">
              <thead>
                <tr class="text-slate-500 border-b border-slate-100">
                  <th class="py-2 pr-3">SKU</th>
                  <th class="py-2 pr-3 text-right">Margin / Unit</th>
                  <th class="py-2 text-right">Total Margin</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${skus.map((s) => `
                  <tr>
                    <td class="py-2 pr-3 font-medium text-slate-800">${escapeHtml(s.sku_code)} <span class="text-slate-400 font-normal">(${escapeHtml(s.color)}/${escapeHtml(s.size)})</span></td>
                    <td class="py-2 pr-3 text-right tabular-nums">${formatRupiah(s.unit_contribution_margin)}</td>
                    <td class="py-2 text-right tabular-nums font-semibold text-emerald-700">${formatRupiah(s.total_contribution_margin)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    document.getElementById('btn-refresh-dashboard')?.addEventListener('click', loadDashboard);

    // Chart 1: Penjualan vs Sisa Stok per SKU
    const skuCanvas = document.getElementById('chart-sku-sales');
    if (skuChartInstance) skuChartInstance.destroy();
    skuChartInstance = new Chart(skuCanvas, {
      type: 'bar',
      data: {
        labels: skus.map((s) => s.sku_code),
        datasets: [
          {
            label: 'Unit Terjual',
            data: skus.map((s) => Number(s.units_sold || 0)),
            backgroundColor: '#0f172a',
            borderRadius: 6,
          },
          {
            label: 'Stok Tersedia',
            data: skus.map((s) => Number(s.stock_qty || 0)),
            backgroundColor: '#34d399',
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
      },
    });

    // Chart 2: Komposisi Pelanggan Baru vs Repeat
    const repeatCount = Number(kpi.repeat_customers || 0);
    const singleCount = Math.max(0, Number(kpi.total_buying_customers || 0) - repeatCount);
    const custCanvas = document.getElementById('chart-customer-mix');
    if (customerChartInstance) customerChartInstance.destroy();
    customerChartInstance = new Chart(custCanvas, {
      type: 'doughnut',
      data: {
        labels: ['Repeat Order', 'Pembeli 1x'],
        datasets: [
          {
            data: repeatCount + singleCount > 0 ? [repeatCount, singleCount] : [0, 1],
            backgroundColor: repeatCount + singleCount > 0 ? ['#10b981', '#cbd5e1'] : ['#e2e8f0', '#e2e8f0'],
            borderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '66%',
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } },
      },
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat dashboard', 'error');
  }
}
