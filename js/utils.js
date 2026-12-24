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

export function openEditModal({ title, fields, submitLabel = 'Simpan Perubahan', onSubmit }) {
  const existing = document.getElementById('sim-edit-modal');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'sim-edit-modal';
  overlay.className = 'fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4';

  const fieldsHtml = fields.map((f) => {
    const baseCls = 'w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900';
    let input = '';
    if (f.type === 'select') {
      const opts = (f.options || []).map((o) => {
        const val = typeof o === 'object' ? o.value : o;
        const lbl = typeof o === 'object' ? o.label : o;
        return `<option value="${escapeHtml(val)}" ${String(val) === String(f.value ?? '') ? 'selected' : ''}>${escapeHtml(lbl)}</option>`;
      }).join('');
      input = `<select name="${escapeHtml(f.name)}" ${f.required ? 'required' : ''} class="${baseCls}">${opts}</select>`;
    } else if (f.type === 'textarea') {
      input = `<textarea name="${escapeHtml(f.name)}" rows="${f.rows || 2}" ${f.required ? 'required' : ''} placeholder="${escapeHtml(f.placeholder || '')}" class="${baseCls}">${escapeHtml(f.value ?? '')}</textarea>`;
    } else if (f.type === 'file') {
      input = `<input name="${escapeHtml(f.name)}" type="file" accept="${escapeHtml(f.accept || 'image/*')}" class="${baseCls} bg-slate-50" />`;
    } else {
      input = `<input name="${escapeHtml(f.name)}" type="${escapeHtml(f.type || 'text')}" value="${escapeHtml(f.value ?? '')}" ${f.required ? 'required' : ''} ${f.min !== undefined ? `min="${f.min}"` : ''} placeholder="${escapeHtml(f.placeholder || '')}" class="${baseCls}" />`;
    }
    return `
      <div class="${f.full ? 'sm:col-span-2' : ''}">
        <label class="block text-[11px] font-semibold text-slate-700 mb-1">${escapeHtml(f.label)}</label>
        ${input}
      </div>
    `;
  }).join('');

  overlay.innerHTML = `
    <div class="bg-white rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
      <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
        <h3 class="font-bold text-sm text-slate-900">${escapeHtml(title)}</h3>
        <button type="button" id="sim-edit-close" class="rounded-lg p-1 hover:bg-slate-100 text-slate-500 text-lg leading-none">&times;</button>
      </div>
      <form id="sim-edit-form" class="p-5 space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${fieldsHtml}</div>
        <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button type="button" id="sim-edit-cancel" class="rounded-xl border border-slate-200 hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700">Batal</button>
          <button type="submit" id="sim-edit-submit" class="rounded-xl bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white">${escapeHtml(submitLabel)}</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  overlay.querySelector('#sim-edit-close').addEventListener('click', close);
  overlay.querySelector('#sim-edit-cancel').addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

  overlay.querySelector('#sim-edit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = overlay.querySelector('#sim-edit-submit');
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';
    const fd = new FormData(e.target);
    const ok = await onSubmit(fd);
    if (ok !== false) close();
    else {
      btn.disabled = false;
      btn.textContent = submitLabel;
    }
  });
}
