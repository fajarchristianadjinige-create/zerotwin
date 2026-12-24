export function formatRupiah(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value || 0));
}

export function formatNumber(value) {
  return new Intl.NumberFormat('id-ID').format(Number(value || 0));
}

export function formatPercent(value) {
  return `${Number(value || 0).toFixed(1)}%`;
}

export function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function normalizeWaPhone(phone) {
  let digits = String(phone || '').replace(/[^0-9]/g, '');
  if (digits.startsWith('0')) digits = '62' + digits.slice(1);
  return digits;
}

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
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
    menunggu: 'bg-slate-100 text-slate-700',
    diproses: 'bg-amber-100 text-amber-800',
    packing: 'bg-indigo-100 text-indigo-800',
    dikirim: 'bg-sky-100 text-sky-800',
    selesai: 'bg-emerald-100 text-emerald-800',
    retur: 'bg-rose-100 text-rose-800',
    dibatalkan: 'bg-zinc-200 text-zinc-700',
    menunggu_pembayaran: 'bg-amber-100 text-amber-800',
    lunas: 'bg-emerald-100 text-emerald-800',
    batal: 'bg-zinc-200 text-zinc-600',
    proses: 'bg-amber-100 text-amber-800',
    qc_check: 'bg-sky-100 text-sky-800',
    revisi: 'bg-rose-100 text-rose-800',
    masuk_awal: 'bg-emerald-100 text-emerald-800',
    masuk_qc: 'bg-emerald-100 text-emerald-800',
    keluar_order: 'bg-sky-100 text-sky-800',
    koreksi: 'bg-slate-200 text-slate-700',
    pemasukan: 'bg-emerald-100 text-emerald-800',
    pengeluaran: 'bg-rose-100 text-rose-800',
  };
  const cls = map[status] || 'bg-slate-100 text-slate-700';
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${cls}">${escapeHtml(String(status || '-').replace(/_/g, ' '))}</span>`;
}

export function exportToCsv(filename, headers, rows) {
  const esc = (v) => {
    const s = String(v ?? '').replace(/\r?\n/g, ' ');
    return `"${s.replace(/"/g, '""')}"`;
  };
  const lines = [headers.map(esc).join(',')];
  rows.forEach((r) => lines.push(r.map(esc).join(',')));
  const csv = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
