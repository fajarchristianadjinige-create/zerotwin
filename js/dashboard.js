import { supabase } from './supabase-config.js';
import { formatRupiah, formatNumber, escapeHtml, showToast, exportToCsv } from './utils.js';

let topChart = null;
let profitChart = null;

export async function loadDashboard() {
  const container = document.getElementById('section-dashboard');
  if (!supabase) return;

  try {
    const [kpiRes, topRes, profRes, ordRes] = await Promise.all([
      supabase.from('v_zerotwin_kpi').select('*').maybeSingle(),
      supabase.from('v_zerotwin_top_types').select('*'),
      supabase.from('v_zerotwin_profit_trend').select('*'),
      supabase.from('orders').select('order_number, order_date, size, channel, selling_price, actual_production_cost, payment_status, payment_method, production_status, fulfillment_status, courier, tracking_number, designs(design_code, design_name, design_type), customers(full_name)').order('order_date', { ascending: false }),
    ]);

    if (kpiRes.error) throw kpiRes.error;
    if (topRes.error) throw topRes.error;
    if (profRes.error) throw profRes.error;

    const kpi = kpiRes.data || {};
    const topTypes = topRes.data || [];
    const profitTrend = profRes.data || [];
    const orders = ordRes.data || [];

    const availCount = Number(kpi.designs_live_catalog || 0);
    const waitingPrice = Number(kpi.designs_waiting_price || 0);
    const lowMatCount = Number(kpi.low_stock_materials || 0);
    const bestType = topTypes[0]?.design_type || '-';

    container.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <p class="text-[11px] font-bold uppercase tracking-widest text-blue-600">Dashboard dan Keputusan Bisnis</p>
          <h2 class="text-2xl font-extrabold text-neutral-950">Data jadi keputusan</h2>
        </div>
        <div class="flex gap-2">
          <button id="btn-export-csv" class="px-3.5 py-2 rounded-xl bg-neutral-950 hover:bg-blue-600 text-white text-xs font-semibold transition">
            Export CSV (Sheets)
          </button>
          <button id="btn-refresh-dash" class="px-3.5 py-2 rounded-xl bg-white border border-zinc-200 hover:bg-zinc-50 text-xs font-semibold text-zinc-700">
            Muat Ulang
          </button>
        </div>
      </div>

      <!-- 3 Kartu Utama (sesuai gambar 5) -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <div class="bg-white rounded-2xl border border-zinc-200 p-5">
          <p class="text-xs font-medium text-zinc-500 mb-1">Total Penjualan (Lunas)</p>
          <p class="text-2xl font-extrabold text-blue-600 tabular-nums">${formatRupiah(kpi.total_sales)}</p>
          <p class="text-[11px] text-zinc-400 mt-1">Keuntungan bersih: <strong class="text-neutral-900">${formatRupiah(kpi.net_profit)}</strong></p>
        </div>
        <div class="bg-white rounded-2xl border border-zinc-200 p-5">
          <p class="text-xs font-medium text-zinc-500 mb-1">Jumlah Pesanan</p>
          <p class="text-2xl font-extrabold text-neutral-950 tabular-nums">${formatNumber(kpi.total_orders)}</p>
          <p class="text-[11px] text-zinc-400 mt-1">${formatNumber(kpi.paid_orders)} lunas • ${formatNumber(kpi.repeat_buyers)} repeat buyer</p>
        </div>
        <div class="bg-white rounded-2xl border border-zinc-200 p-5">
          <p class="text-xs font-medium text-zinc-500 mb-1">Desain Tersedia / Terjual</p>
          <p class="text-2xl font-extrabold text-neutral-950 tabular-nums">${formatNumber(kpi.designs_available)} <span class="text-zinc-300 font-normal">/</span> ${formatNumber(kpi.designs_sold)}</p>
          <p class="text-[11px] text-zinc-400 mt-1">${formatNumber(kpi.designs_reserved)} reserved • ${waitingPrice} menunggu harga</p>
        </div>
      </div>

      <!-- Grafik & Panel Keputusan -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
        <div class="bg-white rounded-2xl border border-zinc-200 p-4">
          <h3 class="text-sm font-bold text-neutral-950 mb-3">Produk / Jenis Terlaris</h3>
          <div class="h-56 relative"><canvas id="chart-top-types"></canvas></div>
        </div>
        <div class="bg-white rounded-2xl border border-zinc-200 p-4">
          <h3 class="text-sm font-bold text-neutral-950 mb-3">Tren Keuntungan Kotor</h3>
          <div class="h-56 relative"><canvas id="chart-profit-trend"></canvas></div>
        </div>
        <div class="bg-white rounded-2xl border border-zinc-200 p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 class="text-sm font-extrabold text-neutral-950">Produk terlaris</h3>
            <p class="text-xs text-zinc-500 mt-0.5">Jenis teratas: <strong class="text-neutral-900">${escapeHtml(bestType)}</strong> — perbanyak jenis desain serupa.</p>
          </div>
          <div class="border-t border-zinc-100 pt-3">
            <h3 class="text-sm font-extrabold text-neutral-950 flex items-center gap-2">
              Desain tersedia menipis
              ${availCount <= 5 ? `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px]">${availCount} live</span>` : ''}
            </h3>
            <p class="text-xs text-zinc-500 mt-0.5">${availCount <= 5 ? 'Tambah desain baru ke katalog atau tetapkan harga desain yang menunggu.' : `Masih ada ${availCount} desain aktif di katalog publik.`}</p>
          </div>
          <div class="border-t border-zinc-100 pt-3">
            <h3 class="text-sm font-extrabold text-neutral-950">Keuntungan &amp; Mutu</h3>
            <p class="text-xs text-zinc-500 mt-0.5">Biaya produksi: ${formatRupiah(kpi.total_prod_cost)} • Biaya lain: ${formatRupiah(kpi.total_expenses)} • Komplain: ${formatNumber(kpi.total_complaints)}</p>
          </div>
          ${lowMatCount > 0 ? `
            <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <strong>Peringatan Gudang:</strong> ${lowMatCount} bahan baku berada di batas minimum stok.
            </div>
          ` : ''}
        </div>
      </div>
    `;

    document.getElementById('btn-refresh-dash')?.addEventListener('click', loadDashboard);
    document.getElementById('btn-export-csv')?.addEventListener('click', () => {
      const rows = orders.map((o) => ({
        no_order: o.order_number,
        tanggal: o.order_date,
        kode_desain: o.designs?.design_code || '',
        nama_desain: o.designs?.design_name || '',
        jenis_desain: o.designs?.design_type || '',
        pelanggan: o.customers?.full_name || '',
        ukuran: o.size,
        channel: o.channel,
        harga_jual: o.selling_price,
        biaya_produksi: o.actual_production_cost,
        keuntungan_kotor: Number(o.selling_price || 0) - Number(o.actual_production_cost || 0),
        pembayaran: o.payment_status,
        metode_bayar: o.payment_method,
        status_produksi: o.production_status,
        status_kirim: o.fulfillment_status,
        kurir: o.courier || '',
        resi: o.tracking_number || '',
      }));
      exportToCsv('zerotwin-laporan-pesanan.csv', rows);
    });

    const topCanvas = document.getElementById('chart-top-types');
    if (topChart) topChart.destroy();
    topChart = new Chart(topCanvas, {
      type: 'bar',
      data: {
        labels: topTypes.map((t) => t.design_type),
        datasets: [{
          label: 'Terjual (Sold)',
          data: topTypes.map((t) => Number(t.sold_count || 0)),
          backgroundColor: topTypes.map((_, i) => (i === 0 ? '#1d4ed8' : '#0a0a0a')),
          borderRadius: 6,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
      },
    });

    const profCanvas = document.getElementById('chart-profit-trend');
    if (profitChart) profitChart.destroy();
    profitChart = new Chart(profCanvas, {
      type: 'line',
      data: {
        labels: profitTrend.map((p) => p.day_date),
        datasets: [{
          label: 'Keuntungan Kotor',
          data: profitTrend.map((p) => Number(p.gross_profit || 0)),
          borderColor: '#1d4ed8',
          backgroundColor: 'rgba(29, 78, 216, 0.1)',
          tension: 0.35,
          fill: true,
          pointRadius: 4,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true } },
      },
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat dashboard', 'error');
  }
}
