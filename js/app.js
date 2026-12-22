import { isConfigured } from './supabase-config.js';
import { requireAuth, signOut } from './auth.js';
import { loadDashboard } from './dashboard.js';
import { loadPOSDashboard } from './modules/pos-dashboard.js';
import { loadPOS } from './modules/pos.js';
import { loadProduk } from './modules/produk.js';
import { loadStok } from './modules/stok.js';
import { loadCRM } from './modules/crm.js';
import { loadProduksi } from './modules/produksi.js';
import { loadPengiriman } from './modules/pengiriman.js';
import { loadKeuangan } from './modules/keuangan.js';
import { loadUsers } from './modules/users.js';

let currentProfile = null;

const routeLoaders = {
  dashboard: () => loadDashboard(),
  'pos-dashboard': () => loadPOSDashboard(),
  pos: () => loadPOS(currentProfile),
  produk: () => loadProduk(),
  stok: () => loadStok(),
  crm: () => loadCRM(),
  produksi: () => loadProduksi(),
  pengiriman: () => loadPengiriman(),
  keuangan: () => loadKeuangan(),
  pengguna: () => loadUsers(currentProfile),
};

async function switchTab(tab) {
  if (!routeLoaders[tab]) tab = 'dashboard';

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });

  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `section-${tab}`);
  });

  await routeLoaders[tab]();
}

async function init() {
  if (!isConfigured) {
    document.getElementById('config-banner')?.classList.remove('hidden');
  }

  const session = await requireAuth();
  if (!session) return; // redirect ke login.html

  currentProfile = session.profile;

  const userNameEl = document.getElementById('user-display-name');
  const userRoleEl = document.getElementById('user-display-role');
  const userRoleMobileEl = document.getElementById('user-display-role-mobile');

  let defaultTab = 'dashboard';

  if (currentProfile) {
    const role = currentProfile.role || 'staff';
    const roleText = role.toUpperCase();
    if (userNameEl) userNameEl.textContent = currentProfile.full_name || currentProfile.email;
    if (userRoleEl) userRoleEl.textContent = roleText;
    if (userRoleMobileEl) userRoleMobileEl.textContent = roleText;

    if (role === 'owner') {
      document.querySelectorAll('.owner-only').forEach((el) => el.classList.remove('hidden'));
    }

    // Khusus peran kasir: fokus hanya ke POS, Dashboard POS, Stok, dan CRM
    if (role === 'kasir') {
      document.querySelectorAll('.non-kasir').forEach((el) => el.classList.add('hidden'));
      defaultTab = 'pos';
    }
  } else if (userNameEl) {
    userNameEl.textContent = 'Mode Pratinjau';
    if (userRoleEl) userRoleEl.textContent = 'BELUM TERHUBUNG';
    if (userRoleMobileEl) userRoleMobileEl.textContent = 'BELUM TERHUBUNG';
  }

  document.getElementById('btn-logout')?.addEventListener('click', signOut);
  document.getElementById('btn-logout-mobile')?.addEventListener('click', signOut);

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  await switchTab(defaultTab);
}

init();
