import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from '../supabase-config.js';
import { escapeHtml, showToast, formatDate } from '../utils.js';

export async function renderUsers(container, { role }) {
  if (role !== 'owner') {
    container.innerHTML = `<div class="p-8 bg-rose-50 rounded-2xl text-rose-700 text-sm font-semibold">Manajemen Pengguna hanya dapat diakses oleh Owner.</div>`;
    return;
  }

  container.innerHTML = `<div class="py-12 text-center text-sm text-slate-500">Memuat daftar pengguna...</div>`;
  const { data: profiles } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
  const list = profiles || [];

  container.innerHTML = `
    <div class="mb-6">
      <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Kelola Pengguna (4 Peran)</h1>
      <p class="text-xs text-slate-500 mt-0.5">Daftarkan akun internal untuk tim Anda. Pendaftaran akun dilakukan lewat client terpisah sehingga sesi Owner tidak akan logout.</p>
    </div>

    <form id="form-add-user" class="bg-white rounded-2xl border border-slate-200 p-5 mb-6 shadow-sm space-y-3 max-w-3xl">
      <h2 class="font-bold text-sm text-slate-900">+ Daftarkan Akun Baru</h2>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input name="full_name" required placeholder="Nama Lengkap" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
        <input name="email" type="email" required placeholder="Email Login" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
        <input name="password" type="password" minlength="6" required placeholder="Kata Sandi (min. 6 karakter)" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
        <select name="role" required class="rounded-xl border border-slate-200 px-3 py-2 text-xs">
          <option value="admin">Admin (Dashboard, Produk, CRM, Order, Keuangan)</option>
          <option value="produksi">Produksi (Produksi &amp; QC, Lihat Stok)</option>
          <option value="gudang">Gudang (Persediaan, Pengiriman)</option>
          <option value="owner">Owner (Akses Penuh + Hapus + Pengaturan)</option>
        </select>
      </div>
      <button id="btn-create-user" type="submit" class="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2 transition">Buat Akun</button>
    </form>

    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden max-w-4xl">
      <div class="px-5 py-3.5 border-b border-slate-100 font-bold text-sm">Daftar Akun Terdaftar (${list.length})</div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left">
          <thead class="bg-slate-50 text-slate-500 uppercase text-[10px]">
            <tr>
              <th class="px-4 py-2.5">Nama</th>
              <th class="px-4 py-2.5">Email</th>
              <th class="px-4 py-2.5">Peran</th>
              <th class="px-4 py-2.5">Terdaftar</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${list.map((u) => `
              <tr>
                <td class="px-4 py-2.5 font-bold text-slate-900">${escapeHtml(u.full_name)}</td>
                <td class="px-4 py-2.5 font-mono text-slate-600">${escapeHtml(u.email)}</td>
                <td class="px-4 py-2.5">
                  <select data-role-uid="${u.id}" class="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold uppercase">
                    <option value="owner" ${u.role === 'owner' ? 'selected' : ''}>owner</option>
                    <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>admin</option>
                    <option value="produksi" ${u.role === 'produksi' ? 'selected' : ''}>produksi</option>
                    <option value="gudang" ${u.role === 'gudang' ? 'selected' : ''}>gudang</option>
                  </select>
                </td>
                <td class="px-4 py-2.5 text-slate-500">${formatDate(u.created_at)}</td>
              </tr>
            `).join('') || '<tr><td colspan="4" class="px-4 py-6 text-center text-slate-400">Belum ada akun.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;

  container.querySelector('#form-add-user').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = container.querySelector('#btn-create-user');
    btn.disabled = true;
    btn.textContent = 'Membuat akun...';

    const fd = new FormData(e.target);
    const fullName = fd.get('full_name').trim();
    const email = fd.get('email').trim();
    const password = fd.get('password');
    const newRole = fd.get('role');

    const isolatedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

    const { error } = await isolatedClient.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, role: newRole } },
    });

    btn.disabled = false;
    btn.textContent = 'Buat Akun';

    if (error) return showToast('Gagal membuat akun: ' + error.message, 'error');
    showToast(`Akun ${email} (${newRole}) berhasil dibuat!`, 'success');
    renderUsers(container, { role });
  });

  container.querySelectorAll('[data-role-uid]').forEach((sel) => sel.addEventListener('change', async () => {
    const { error } = await supabase.from('profiles').update({ role: sel.value }).eq('id', sel.dataset.roleUid);
    if (error) return showToast('Gagal mengubah peran: ' + error.message, 'error');
    showToast('Peran pengguna diperbarui.', 'success');
  }));
}
