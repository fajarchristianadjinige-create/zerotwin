import { requireAuth, signOut } from './auth.js';
import { loadDashboard } from './dashboard.js';
import { loadDesainer } from './modules/desainer.js';
import { loadDesainAdmin } from './modules/desain-admin.js';
import { loadPelanggan } from './modules/pelanggan.js';
import { loadCRM } from './modules/crm.js';
import { loadPesanan } from './modules/pesanan.js';
import { loadProduksi } from './modules/produksi.js';
import { loadGudang } from './modules/gudang.js';
import { loadKeuangan } from './modules/keuangan.js';
import { loadUsers } from './modules/users.js';

let currentProfile = null;

const routeLoaders = {
  dashboard: () => loadDashboard(),
  desainer: () => loadDesainer(currentProfile),
  desain: () => loadDesainAdmin(),
  pelanggan: () => loadPelanggan(),
  crm: () => loadCRM(currentProfile),
  pesanan: () => loadPesanan(currentProfile),
  produksi: () => loadProduksi(currentProfile),
  gudang: () => loadGudang(currentProfile),
  keuangan: () => loadKeuangan(),
  pengguna: () => loadUsers(currentProfile),
};

const ROLE_MENUS = {
  owner: ['dashboard', 'desain', 'crm', 'pelanggan', 'pesanan', 'produksi', 'gudang', 'keuangan', 'pengguna'],
  admin: ['dashboard', 'desain', 'crm', 'pelanggan', 'pesanan', 'keuangan'],
  desainer: ['desainer'],
  produksi: ['produksi'],
  gudang: ['gudang'],
};

const ROLE_HOME = {
  owner: 'dashboard',
  admin: 'dashboard',
  desainer: 'desainer',
  produksi: 'produksi',
  gudang: 'gudang',
};

async function switchTab(tab) {
  if (!routeLoaders[tab]) return;
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `section-${tab}`);
  });
  await routeLoaders[tab]();
}

async function init() {
  const session = await requireAuth();
  if (!session) return;

  currentProfile = session.profile;
  const role = currentProfile?.role || 'desainer';
  const allowed = ROLE_MENUS[role] || ['desainer'];

  document.getElementById('user-display-name').textContent = currentProfile?.full_name || currentProfile?.email || '-';
  document.getElementById('user-display-role').textContent = role.toUpperCase();
  const mobileRole = document.getElementById('user-display-role-mobile');
  if (mobileRole) mobileRole.textContent = role.toUpperCase();

  document.querySelectorAll('.nav-item').forEach((btn) => {
    const show = allowed.includes(btn.dataset.tab);
    btn.classList.toggle('hidden', !show);
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.getElementById('btn-logout')?.addEventListener('click', signOut);
  document.getElementById('btn-logout-mobile')?.addEventListener('click', signOut);

  await switchTab(ROLE_HOME[role] || allowed[0]);
}

init();
