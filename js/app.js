import { requireAuth, signOut } from './auth.js';
import { getAppSettings, applyBrandToElements } from './settings-loader.js';
import { renderDashboard } from './dashboard.js';
import { renderProduk } from './modules/produk.js';
import { renderStok } from './modules/stok.js';
import { renderCRM } from './modules/crm.js';
import { renderProduksi } from './modules/produksi.js';
import { renderPengiriman } from './modules/pengiriman.js';
import { renderKeuangan } from './modules/keuangan.js';
import { renderPengaturan } from './modules/pengaturan.js';
import { renderUsers } from './modules/users.js';

const ALL_MENU = [
  { id: 'dashboard', label: 'Dashboard 4.5', roles: ['owner', 'admin'] },
  { id: 'produk', label: 'Produk & SKU', roles: ['owner', 'admin'] },
  { id: 'stok', label: 'Persediaan', roles: ['owner', 'admin', 'produksi', 'gudang'] },
  { id: 'crm', label: 'Pelanggan / CRM', roles: ['owner', 'admin'] },
  { id: 'produksi', label: 'Produksi & QC', roles: ['owner', 'produksi'] },
  { id: 'pengiriman', label: 'Pesanan & Pengiriman', roles: ['owner', 'admin', 'gudang'] },
  { id: 'keuangan', label: 'Keuangan & Trafik', roles: ['owner', 'admin'] },
  { id: 'pengaturan', label: 'Pengaturan Website', roles: ['owner'] },
  { id: 'pengguna', label: 'Kelola Pengguna', roles: ['owner'] },
];

const RENDERERS = {
  dashboard: renderDashboard,
  produk: renderProduk,
  stok: renderStok,
  crm: renderCRM,
  produksi: renderProduksi,
  pengiriman: renderPengiriman,
  keuangan: renderKeuangan,
  pengaturan: renderPengaturan,
  pengguna: renderUsers,
};

let currentRole = 'gudang';
let currentUserId = null;

function buildNav(allowed) {
  const sidebar = document.getElementById('sidebar-nav');
  const mobile = document.getElementById('mobile-nav');

  sidebar.innerHTML = allowed.map((m) =>
    `<button data-view="${m.id}" class="nav-item w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition">${m.label}</button>`
  ).join('');

  mobile.innerHTML = allowed.map((m) =>
    `<button data-view="${m.id}" class="nav-item shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 transition">${m.label}</button>`
  ).join('');

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
}

async function switchView(viewId) {
  document.querySelectorAll('.nav-item').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === viewId);
  });
  document.querySelectorAll('.view-section').forEach((s) => {
    s.classList.toggle('active', s.id === `view-${viewId}`);
  });

  const container = document.getElementById(`view-${viewId}`);
  const fn = RENDERERS[viewId];
  if (container && fn) {
    await fn(container, { role: currentRole, userId: currentUserId });
  }
}

async function init() {
  const auth = await requireAuth();
  if (!auth) return;

  const settings = await getAppSettings();
  applyBrandToElements(settings);
  document.title = settings.brand_name || 'SIM ZEROTWIN';

  currentRole = auth.profile?.role || 'gudang';
  currentUserId = auth.user?.id || null;

  document.getElementById('user-name').textContent = auth.profile?.full_name || auth.profile?.email || 'User';
  document.getElementById('user-role').textContent = currentRole;
  document.getElementById('user-role-mobile').textContent = currentRole;

  document.getElementById('logout-btn').addEventListener('click', signOut);
  document.getElementById('logout-btn-mobile').addEventListener('click', signOut);

  const allowed = ALL_MENU.filter((m) => m.roles.includes(currentRole));
  buildNav(allowed);

  if (allowed.length) {
    await switchView(allowed[0].id);
  }
}

init();
