import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from '../supabase-config.js';
import { formatDate, escapeHtml, showToast } from '../utils.js';

function getIsolatedClient() {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export async function loadUsers(currentProfile) {
  const container = document.getElementById('section-pengguna');
  if (!supabase || currentProfile?.role !== 'owner') {
    container.innerHTML = `<div class="p-6 bg-amber-50 rounded-2xl border border-amber-200 text-sm text-amber-900">Hanya akun <strong>Owner</strong> yang dapat mendaftarkan pengguna.</div>`;
    return;
  }

  try {
    const { data, error } = await supabase.from('profiles').select('id, full_name, email, role, created_at').order('created_at', { ascending: false });
    if (error) throw error;
    const users = data || [];

    container.innerHTML = `
      <div class="mb-5">
        <p class="text-[11px] font-bold uppercase tracking-widest text-blue-600">Kontrol Akses Owner</p>
        <h2 class="text-2xl font-extrabold text-neutral-950">Manajemen Pengguna (5 Peran)</h2>
        <p class="text-xs text-zinc-500">Daftarkan akun khusus untuk <strong>Owner</strong>, <strong>Admin</strong>, <strong>Desainer</strong>, <strong>Tim Produksi</strong>, dan <strong>Tim Gudang</strong>.</p>
      </div>

      <form id="form-add-user" class="bg-white rounded-2xl border border-zinc-200 p-4 mb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <input name="full_name" required placeholder="Nama Lengkap" class="px-3 py-2 rounded-xl border border-zinc-300 text-sm" />
        <input name="email" type="email" required placeholder="email@zerotwin.com" class="px-3 py-2 rounded-xl border border-zinc-300 text-sm" />
        <input name="password" type="password" minlength="6" required placeholder="Password (min. 6)" class="px-3 py-2 rounded-xl border border-zinc-300 text-sm" />
        <select name="role" class="px-3 py-2 rounded-xl border border-zinc-300 bg-white text-sm">
          <option value="desainer">Desainer</option>
          <option value="produksi">Tim Produksi</option>
          <option value="gudang">Tim Gudang</option>
          <option value="admin">Admin</option>
          <option value="owner">Owner</option>
        </select>
        <div class="sm:col-span-2 lg:col-span-4">
          <button id="btn-submit-user" type="submit" class="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition">Daftarkan Pengguna</button>
        </div>
      </form>

      <div class="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-zinc-50 text-zinc-500">
              <tr>
                <th class="p-3">Nama</th>
                <th class="p-3">Email</th>
                <th class="p-3">Terdaftar</th>
                <th class="p-3 text-right">Peran</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-100">
              ${users.map((u) => `
                <tr>
                  <td class="p-3 font-semibold text-neutral-900">${escapeHtml(u.full_name || '-')}${u.id === currentProfile.id ? ` <span class="ml-1 px-1.5 py-0.5 rounded bg-zinc-100 text-[10px]">Anda</span>` : ''}</td>
                  <td class="p-3 text-zinc-600">${escapeHtml(u.email || '-')}</td>
                  <td class="p-3 text-zinc-500 whitespace-nowrap">${formatDate(u.created_at)}</td>
                  <td class="p-3 text-right">
                    <select class="sel-role px-2.5 py-1 rounded-lg border border-zinc-300 bg-white text-xs font-semibold" data-id="${u.id}" ${u.id === currentProfile.id ? 'disabled' : ''}>
                      ${['owner', 'admin', 'desainer', 'produksi', 'gudang'].map((r) => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${r}</option>`).join('')}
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
          options: { data: { full_name: fd.get('full_name').trim(), role: fd.get('role') } },
        });
        if (error) throw error;
        if (data.user) {
          await supabase.from('profiles').update({ full_name: fd.get('full_name').trim(), role: fd.get('role') }).eq('id', data.user.id);
        }
        showToast('Pengguna berhasil didaftarkan!', 'success');
        loadUsers(currentProfile);
      } catch (err) {
        showToast(err.message || 'Gagal mendaftarkan pengguna', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Daftarkan Pengguna';
      }
    });

    document.querySelectorAll('.sel-role').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const { error } = await supabase.from('profiles').update({ role: sel.value }).eq('id', sel.dataset.id);
        if (error) return showToast(error.message, 'error');
        showToast(`Peran diubah ke ${sel.value}`, 'success');
      });
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat pengguna', 'error');
  }
}
