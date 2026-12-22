import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from '../supabase-config.js';
import { formatDate, escapeHtml, showToast } from '../utils.js';

// Client terpisah tanpa menyimpan sesi agar akun Owner tidak ter-logout saat membuat user baru
function getIsolatedClient() {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export async function loadUsers(currentProfile) {
  const container = document.getElementById('section-pengguna');
  if (!supabase) {
    container.innerHTML = `<div class="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-slate-600">Hubungkan Supabase di <code>js/supabase-config.js</code> untuk mengelola pengguna.</div>`;
    return;
  }

  if (!currentProfile || currentProfile.role !== 'owner') {
    container.innerHTML = `<div class="p-6 bg-amber-50 rounded-2xl border border-amber-200 text-sm text-amber-900">Hanya akun <strong>Owner</strong> yang dapat mendaftarkan atau mengelola pengguna.</div>`;
    return;
  }

  try {
    const { data: profiles, error } = await supabase
      .from('profiles')
      .select('id, full_name, email, role, created_at')
      .order('created_at', { ascending: false });

    if (error) throw error;

    const users = profiles || [];

    container.innerHTML = `
      <div class="mb-5">
        <h2 class="text-xl font-bold text-slate-900">Manajemen Pengguna</h2>
        <p class="text-xs text-slate-500">Hanya akun <strong>Owner</strong> yang dapat menambahkan pengguna baru (termasuk <strong>Kasir / Penanggung Jawab POS</strong>) dan mengatur perannya.</p>
      </div>

      <form id="form-add-user" class="bg-white rounded-2xl border border-slate-200 p-4 mb-5 space-y-3">
        <h3 class="text-sm font-semibold text-slate-900">Daftarkan Pengguna Baru</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label class="block text-xs text-slate-600 mb-1">Nama Lengkap</label>
            <input name="full_name" required placeholder="Contoh: Kasir Toko Utama" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs text-slate-600 mb-1">Email</label>
            <input name="email" type="email" required placeholder="kasir@domain.com" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs text-slate-600 mb-1">Password Awal</label>
            <input name="password" type="password" minlength="6" required placeholder="Min. 6 karakter" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs text-slate-600 mb-1">Peran (Role)</label>
            <select name="role" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
              <option value="kasir">Kasir (Penanggung Jawab POS)</option>
              <option value="staff">Staff Operasional</option>
              <option value="admin">Admin</option>
              <option value="owner">Owner</option>
            </select>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <button type="submit" id="btn-submit-user" class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">
            Tambah Pengguna
          </button>
          <span class="text-[11px] text-slate-400">Akun <strong>kasir</strong> hanya membuka Dashboard POS, Kasir POS, Stok, &amp; CRM.</span>
        </div>
      </form>

      <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div class="p-4 border-b border-slate-100">
          <h3 class="text-sm font-semibold text-slate-900">Daftar Pengguna (${users.length})</h3>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 text-slate-500">
              <tr>
                <th class="p-3">Nama</th>
                <th class="p-3">Email</th>
                <th class="p-3">Terdaftar</th>
                <th class="p-3 text-right">Peran (Role)</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${users.map((u) => `
                <tr>
                  <td class="p-3 font-medium text-slate-900">
                    ${escapeHtml(u.full_name || '-')}
                    ${u.id === currentProfile.id ? `<span class="ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">Anda</span>` : ''}
                  </td>
                  <td class="p-3 text-slate-600">${escapeHtml(u.email || '-')}</td>
                  <td class="p-3 text-slate-500 whitespace-nowrap">${formatDate(u.created_at)}</td>
                  <td class="p-3 text-right">
                    <select class="sel-user-role px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-medium"
                      data-id="${u.id}" ${u.id === currentProfile.id ? 'disabled title="Tidak bisa mengubah peran akun Anda sendiri di sini"' : ''}>
                      <option value="kasir" ${u.role === 'kasir' ? 'selected' : ''}>kasir</option>
                      <option value="staff" ${u.role === 'staff' ? 'selected' : ''}>staff</option>
                      <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>admin</option>
                      <option value="owner" ${u.role === 'owner' ? 'selected' : ''}>owner</option>
                    </select>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('form-add-user')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const btn = document.getElementById('btn-submit-user');
      btn.disabled = true;
      btn.textContent = 'Mendaftarkan...';

      try {
        const isolated = getIsolatedClient();
        const { data, error } = await isolated.auth.signUp({
          email: fd.get('email').trim(),
          password: fd.get('password'),
          options: {
            data: {
              full_name: fd.get('full_name').trim(),
              role: fd.get('role'),
            },
          },
        });
        if (error) throw error;

        if (!data.user) {
          throw new Error('Pengguna gagal dibuat. Cek pengaturan Email Auth di Supabase.');
        }

        await supabase
          .from('profiles')
          .update({
            full_name: fd.get('full_name').trim(),
            role: fd.get('role'),
          })
          .eq('id', data.user.id);

        showToast('Pengguna baru berhasil didaftarkan', 'success');
        loadUsers(currentProfile);
      } catch (err) {
        showToast(err.message || 'Gagal mendaftarkan pengguna', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Tambah Pengguna';
      }
    });

    document.querySelectorAll('.sel-user-role').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const { error } = await supabase
          .from('profiles')
          .update({ role: sel.value })
          .eq('id', sel.dataset.id);
        if (error) return showToast(error.message, 'error');
        showToast(`Peran pengguna diubah menjadi ${sel.value}`, 'success');
      });
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat daftar pengguna', 'error');
  }
}
