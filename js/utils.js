export function formatRupiah(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

export function formatNumber(value) {
  return new Intl.NumberFormat('id-ID').format(Number(value || 0));
}

export function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    setTimeout(() => el.remove(), 250);
  }, 3200);
}

export function getStatusBadge(status) {
  const map = {
    available: 'bg-blue-600 text-white',
    reserved: 'bg-zinc-200 text-zinc-800',
    sold: 'bg-neutral-950 text-white',
    belum_lunas: 'bg-amber-100 text-amber-800',
    lunas: 'bg-blue-100 text-blue-800',
    batal: 'bg-zinc-200 text-zinc-600',
    menunggu_file: 'bg-zinc-100 text-zinc-700',
    proses: 'bg-amber-100 text-amber-800',
    qc: 'bg-sky-100 text-sky-800',
    selesai_produksi: 'bg-blue-100 text-blue-800',
    menunggu_serah_terima: 'bg-zinc-100 text-zinc-700',
    diterima_gudang: 'bg-indigo-100 text-indigo-800',
    packing: 'bg-amber-100 text-amber-800',
    dikirim: 'bg-sky-100 text-sky-800',
    selesai: 'bg-neutral-900 text-white',
    retur: 'bg-rose-100 text-rose-800',
    masuk_vendor: 'bg-blue-100 text-blue-800',
    keluar_produksi: 'bg-amber-100 text-amber-800',
    koreksi: 'bg-zinc-200 text-zinc-700',
  };
  const cls = map[status] || 'bg-zinc-100 text-zinc-700';
  const label = String(status || '-').replace(/_/g, ' ');
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${cls}">${escapeHtml(label)}</span>`;
}

export function exportToCsv(filename, rows) {
  if (!rows || rows.length === 0) {
    showToast('Tidak ada data untuk diekspor', 'error');
    return;
  }
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
