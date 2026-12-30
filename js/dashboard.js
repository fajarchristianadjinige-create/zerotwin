import { supabase } from './supabase-config.js';
import { formatRupiah, formatNumber, formatPercent, escapeHtml } from './utils.js';

let charts = [];

function destroyCharts() {
  charts.forEach((c) => c.destroy());
  charts = [];
}

function trafficColor(level) {
  if (level === 'green') return { badge: 'bg-emerald-100 text-emerald-800', dot: 'bg-emerald-500', label: 'Sehat', border: 'border-emerald-200' };
  if (level === 'yellow') return { badge: 'bg-amber-100 text-amber-800', dot: 'bg-amber-500', label: 'Pantau', border: 'border-amber-200' };
  return { badge: 'bg-rose-100 text-rose-800', dot: 'bg-rose-500', label: 'Butuh Tindakan', border: 'border-rose-200' };
}

function evalLevels(kpi) {
  const sellThrough = Number(kpi.sell_through_pct || 0);
  const marginPct = Number(kpi.margin_pct || 0);
  const conv = Number(kpi.conversion_rate_pct || 0);
  const cac = Number(kpi.cac_amount || 0);
  const avgMarginUnit = Number(kpi.avg_margin_per_unit || 0);
  const retur = Number(kpi.return_complaint_rate_pct || 0);
  const repeat = Number(kpi.repeat_purchase_rate_pct || 0);

  return {
    sellThrough: sellThrough >= 60 ? 'green' : sellThrough >= 30 ? 'yellow' : 'red',
    margin: marginPct >= 33 ? 'green' : marginPct >= 25 ? 'yellow' : 'red',
    conv: conv >= 3 ? 'green' : conv >= 1 ? 'yellow' : 'red',
    cac: avgMarginUnit <= 0 ? 'yellow' : cac < avgMarginUnit * 0.5 ? 'green' : cac < avgMarginUnit ? 'yellow' : 'red',
    retur: retur <= 3 ? 'green' : retur <= 6 ? 'yellow' : 'red',
    repeat: repeat >= 25 ? 'green' : repeat >= 10 ? 'yellow' : 'red',
  };
}

export async function renderDashboard(container) {
  destroyCharts();
  container.innerHTML = `<div class="py-12 text-center text-sm text-slate-500">Memuat Dashboard Tabel 4.5...</div>`;

  const [{ data: kpiData }, { data: skuRows }, { data: finRows }] = await Promise.all([
    supabase.from('v_kpi_summary').select('*').maybeSingle(),
    supabase.from('v_kpi_sales_per_sku').select('*').order('units_sold', { ascending: false }),
    supabase.from('finance_entries').select('entry_type, category, amount'),
  ]);

  const kpi = kpiData || {};
  const skus = skuRows || [];
  const levels = evalLevels(kpi);

  const totalUnitsSold = Number(kpi.total_units_sold || 0);
  const topSku = skus[0];
  const lowStockSkus = skus.filter((s) => Number(s.stock_qty) <= Number(s.min_stock_alert));
  const slowSkus = skus.filter((s) => Number(s.units_sold) === 0 && Number(s.stock_qty) > 0);
  const newCustomers = Math.max(0, Number(kpi.total_buying_customers || 0) - Number(kpi.repeat_customers || 0));

  const cards = [
    {
      title: '1. Penjualan per SKU',
      value: `${formatNumber(totalUnitsSold)} unit`,
      sub: topSku ? `Terlaris: ${topSku.design_name} (${topSku.color}/${topSku.size})` : 'Belum ada penjualan',
      level: totalUnitsSold > 0 ? 'green' : 'yellow',
      decision: 'Menentukan prioritas restock',
    },
    {
      title: '2. Sell-Through Rate',
      value: formatPercent(kpi.sell_through_pct),
      sub: `Terjual ${formatNumber(totalUnitsSold)} dari ${formatNumber(totalUnitsSold + Number(kpi.total_stock_available || 0))}`,
      level: levels.sellThrough,
      decision: 'Menilai kecepatan penyerapan drop',
    },
    {
      title: '3. Margin Kontribusi',
      value: formatPercent(kpi.margin_pct),
      sub: formatRupiah(kpi.total_contribution_margin),
      level: levels.margin,
      decision: 'Menyesuaikan bundling atau promo',
    },
    {
      title: '4. Rasio Konversi',
      value: formatPercent(kpi.conversion_rate_pct),
      sub: `${formatNumber(kpi.total_orders)} transaksi / ${formatNumber(kpi.total_visitors)} kunjungan`,
      level: levels.conv,
      decision: 'Memperbaiki size chart, foto makro, atau CTA',
    },
    {
      title: '5. CAC (Biaya Akuisisi)',
      value: formatRupiah(kpi.cac_amount),
      sub: `Avg margin/unit: ${formatRupiah(kpi.avg_margin_per_unit)}`,
      level: levels.cac,
      decision: 'Mengalokasikan boosting ke konten terbaik',
    },
    {
      title: '6. Retur / Komplain',
      value: formatPercent(kpi.return_complaint_rate_pct),
      sub: `${formatNumber(kpi.total_returns_complaints)} dari ${formatNumber(kpi.total_orders)} order`,
      level: levels.retur,
      decision: 'Revisi grading ukuran atau QC konveksi',
    },
    {
      title: '7. Repeat Purchase',
      value: formatPercent(kpi.repeat_purchase_rate_pct),
      sub: `${formatNumber(kpi.repeat_customers)} repeat dari ${formatNumber(kpi.total_buying_customers)} pembeli`,
      level: levels.repeat,
      decision: 'Mengukur kekuatan brand & loyalitas',
    },
  ];

  // Rekomendasi Aksi Hari Ini (Lapis 3)
  const actions = [];
  if (lowStockSkus.length) {
    const names = lowStockSkus.slice(0, 3).map((s) => `${s.sku_code} (sisa ${s.stock_qty})`).join(', ');
    actions.push({ level: 'red', text: `Segera buat batch produksi ulang untuk ${lowStockSkus.length} SKU yang menipis: ${names}.` });
  }
  if (levels.sellThrough === 'red') {
    actions.push({ level: 'red', text: 'Sell-through di bawah 30%. Evaluasi promo bundel atau diskon terbatas untuk stok bergerak lambat.' });
  }
  if (slowSkus.length) {
    actions.push({ level: 'yellow', text: `Ada ${slowSkus.length} SKU belum terjual sama sekali. Tinjau ulang foto katalog dan penawaran harga.` });
  }
  if (levels.margin === 'red') {
    actions.push({ level: 'red', text: 'Margin kontribusi di bawah 25%. Negosiasi HPP vendor atau sesuaikan harga jual koleksi baru.' });
  }
  if (levels.conv === 'red') {
    actions.push({ level: 'yellow', text: 'Rasio konversi di bawah 1%. Perjelas deskripsi ukuran, foto detail bahan, dan CTA WhatsApp.' });
  }
  if (levels.cac === 'red') {
    actions.push({ level: 'red', text: 'Biaya akuisisi pelanggan (CAC) sudah melebihi margin rata-rata per unit. Pangkas atau optimalkan iklan.' });
  }
  if (levels.retur === 'red') {
    actions.push({ level: 'red', text: 'Tingkat retur/komplain di atas 6%. Revisi grading ukuran (terutama panjang boxy) dan perketat QC jahitan & zipper konveksi sebelum batch baru dijahit.' });
  }
  if (levels.repeat === 'yellow' || levels.repeat === 'red') {
    actions.push({ level: 'yellow', text: 'Follow-up pelanggan lama lewat modul Pelanggan/CRM dengan template WhatsApp Promo.' });
  }
  if (!actions.length) {
    actions.push({ level: 'green', text: 'Semua 7 indikator Tabel 4.5 dalam kondisi sehat. Pertahankan kecepatan produksi dan layanan pelanggan.' });
  }

  container.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 mb-6">
      <div>
        <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Dashboard Manajer (Tabel 4.5)</h1>
        <p class="text-xs text-slate-500 mt-0.5">3 lapis evaluasi: KPI lampu lalu lintas, grafik perbandingan, dan rekomendasi aksi hari ini.</p>
      </div>
      <div class="flex items-center gap-3 text-[11px] font-semibold">
        <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>Sehat</span>
        <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full bg-amber-500"></span>Pantau</span>
        <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full bg-rose-500"></span>Butuh Tindakan</span>
      </div>
    </div>

    <!-- Acuan Bisnis Makalah Bab III -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
      <div class="bg-slate-900 text-white rounded-2xl p-4 text-xs">
        <div class="text-blue-400 font-bold uppercase text-[10px]">Lini Jaket Boxy (Kanvas/Twill)</div>
        <div class="mt-1 font-extrabold text-base tabular-nums">Rp190.000 <span class="text-slate-400 font-normal text-[11px]">| VC Rp122.500</span></div>
        <div class="text-slate-300 mt-0.5">CM Rp67.500 (35,5%) &middot; BEP 168 pcs</div>
      </div>
      <div class="bg-slate-900 text-white rounded-2xl p-4 text-xs">
        <div class="text-emerald-400 font-bold uppercase text-[10px]">Lini Kemeja / Workshirt Zipper</div>
        <div class="mt-1 font-extrabold text-base tabular-nums">Rp165.000 <span class="text-slate-400 font-normal text-[11px]">| VC Rp106.250</span></div>
        <div class="text-slate-300 mt-0.5">CM Rp58.750 (35,6%) &middot; BEP 193 pcs</div>
      </div>
      <div class="bg-white border border-slate-200 rounded-2xl p-4 text-xs">
        <div class="text-slate-500 font-bold uppercase text-[10px]">Target Bulanan (Bab III Makalah)</div>
        <div class="mt-1 font-extrabold text-base text-slate-900 tabular-nums">80 pcs <span class="text-slate-500 font-normal text-[11px]">| Omzet Rp14.200.000</span></div>
        <div class="text-slate-600 mt-0.5">OPEX Tetap Rp1.300.000 &middot; Target Laba Rp3.750.000</div>
      </div>
    </div>

    <!-- Lapis 1: 7 KPI Cards -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      ${cards.map((c) => {
        const tc = trafficColor(c.level);
        return `
          <div class="bg-white rounded-2xl border ${tc.border} p-4 shadow-sm flex flex-col justify-between gap-2">
            <div class="flex items-start justify-between gap-2">
              <div class="text-xs font-bold text-slate-600">${escapeHtml(c.title)}</div>
              <span class="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${tc.badge}">
                <span class="w-1.5 h-1.5 rounded-full ${tc.dot}"></span>${tc.label}
              </span>
            </div>
            <div class="text-2xl font-extrabold text-slate-900 tabular-nums">${escapeHtml(c.value)}</div>
            <div class="text-[11px] text-slate-500 truncate">${escapeHtml(c.sub)}</div>
            <div class="text-[10px] text-slate-400 border-t border-slate-100 pt-2">Keputusan: ${escapeHtml(c.decision)}</div>
          </div>
        `;
      }).join('')}
      <div class="bg-slate-900 text-white rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-2">
        <div class="text-xs font-bold text-slate-300">Ringkasan Omzet</div>
        <div class="text-2xl font-extrabold tabular-nums">${formatRupiah(kpi.total_revenue)}</div>
        <div class="text-[11px] text-slate-300">Biaya Produksi: ${formatRupiah(kpi.total_prod_expense)}</div>
        <div class="text-[10px] text-slate-400 border-t border-slate-700 pt-2">Biaya Promosi: ${formatRupiah(kpi.total_promo_cost)}</div>
      </div>
    </div>

    <!-- Lapis 2: 3 Charts -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
      <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm lg:col-span-2">
        <h3 class="font-bold text-sm text-slate-900 mb-3">Top SKU: Unit Terjual vs Sisa Stok</h3>
        <div class="h-64"><canvas id="chart-sku"></canvas></div>
      </div>
      <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <h3 class="font-bold text-sm text-slate-900 mb-3">Pembeli Baru vs Repeat</h3>
        <div class="h-64 flex items-center justify-center"><canvas id="chart-repeat"></canvas></div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <h3 class="font-bold text-sm text-slate-900 mb-3">Omzet vs Produksi vs Promosi</h3>
        <div class="h-56"><canvas id="chart-finance"></canvas></div>
      </div>

      <!-- Lapis 3: Rekomendasi Aksi Hari Ini -->
      <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm lg:col-span-2">
        <h3 class="font-bold text-sm text-slate-900 mb-3">Rekomendasi Aksi Hari Ini</h3>
        <ul class="space-y-2.5">
          ${actions.map((a) => {
            const tc = trafficColor(a.level);
            return `
              <li class="flex items-start gap-2.5 text-xs text-slate-700 p-3 rounded-xl border ${tc.border} bg-slate-50/50">
                <span class="mt-0.5 w-2.5 h-2.5 rounded-full shrink-0 ${tc.dot}"></span>
                <span class="leading-relaxed">${escapeHtml(a.text)}</span>
              </li>
            `;
          }).join('')}
        </ul>
      </div>
    </div>
  `;

  // Render Charts
  const top8 = skus.slice(0, 8);
  charts.push(new Chart(document.getElementById('chart-sku'), {
    type: 'bar',
    data: {
      labels: top8.map((s) => `${s.sku_code}`),
      datasets: [
        { label: 'Terjual', data: top8.map((s) => Number(s.units_sold || 0)), backgroundColor: '#0f172a', borderRadius: 6 },
        { label: 'Sisa Stok', data: top8.map((s) => Number(s.stock_qty || 0)), backgroundColor: '#94a3b8', borderRadius: 6 },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } },
  }));

  charts.push(new Chart(document.getElementById('chart-repeat'), {
    type: 'doughnut',
    data: {
      labels: ['Pembeli Baru', 'Repeat Customer'],
      datasets: [{ data: [newCustomers, Number(kpi.repeat_customers || 0)], backgroundColor: ['#3b82f6', '#10b981'], borderWidth: 0 }],
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } },
  }));

  const finTotals = { omzet: Number(kpi.total_revenue || 0), produksi: Number(kpi.total_prod_expense || 0), promosi: Number(kpi.total_promo_cost || 0) };
  (finRows || []).forEach((f) => {
    if (f.entry_type === 'pemasukan' && f.category === 'penjualan' && finTotals.omzet === 0) finTotals.omzet += Number(f.amount || 0);
  });

  charts.push(new Chart(document.getElementById('chart-finance'), {
    type: 'bar',
    data: {
      labels: ['Omzet', 'Biaya Produksi', 'Biaya Promosi'],
      datasets: [{
        label: 'Rupiah',
        data: [finTotals.omzet, finTotals.produksi, finTotals.promosi],
        backgroundColor: ['#059669', '#0f172a', '#f59e0b'],
        borderRadius: 6,
      }],
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
  }));
}
