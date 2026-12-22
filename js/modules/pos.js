import { supabase } from '../supabase-config.js';
import { formatRupiah, formatNumber, formatDate, escapeHtml, showToast } from '../utils.js';

let cart = [];
let allSkus = [];
let customers = [];

export async function loadPOS(currentProfile) {
  const container = document.getElementById('section-pos');
  if (!supabase) {
    container.innerHTML = `<div class="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-slate-600">Hubungkan Supabase di <code>js/supabase-config.js</code> untuk membuka POS / Kasir.</div>`;
    return;
  }

  try {
    const [skuRes, custRes] = await Promise.all([
      supabase
        .from('product_skus')
        .select('id, sku_code, color, size, selling_price, variable_cost, stock_qty, image_url, products(design_name, category)')
        .eq('is_active', true)
        .order('sku_code'),
      supabase.from('customers').select('id, full_name, phone, address').order('full_name'),
    ]);

    if (skuRes.error) throw skuRes.error;
    if (custRes.error) throw custRes.error;

    allSkus = skuRes.data || [];
    customers = custRes.data || [];

    const walkIn = customers.find((c) => c.full_name.toLowerCase().includes('walk-in')) || customers[0];

    container.innerHTML = `
      <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-xl font-bold text-slate-900">POS / Kasir — SIM ZEWOTWIN</h2>
          <p class="text-xs text-slate-500">Transaksi otomatis mengurangi stok &amp; mencatat pemasukan ke modul Keuangan</p>
        </div>
        <span class="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
          Kasir: ${escapeHtml(currentProfile?.full_name || currentProfile?.email || 'Aktif')}
        </span>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <!-- Kolom Kiri: Katalog Produk -->
        <div class="lg:col-span-2 space-y-3">
          <input id="pos-search" type="search" placeholder="Cari desain, kode SKU, warna, atau ukuran..."
            class="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900" />
          <div id="pos-product-grid" class="grid grid-cols-2 sm:grid-cols-3 gap-3"></div>
        </div>

        <!-- Kolom Kanan: Keranjang & Pembayaran -->
        <div class="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col gap-3 h-fit sticky top-20">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2">
            <h3 class="text-sm font-bold text-slate-900">Keranjang Belanja</h3>
            <button id="btn-pos-clear" type="button" class="text-[11px] font-medium text-rose-600 hover:underline">Kosongkan</button>
          </div>

          <div id="pos-cart-items" class="space-y-2 max-h-60 overflow-y-auto text-xs">
            <p class="text-slate-400 text-center py-6">Klik produk untuk menambahkan ke keranjang.</p>
          </div>

          <div class="border-t border-slate-100 pt-3 space-y-2.5 text-xs">
            <div>
              <label class="block text-slate-600 mb-1">Pelanggan</label>
              <select id="pos-customer" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white">
                ${customers.map((c) => `<option value="${c.id}" ${walkIn && c.id === walkIn.id ? 'selected' : ''}>${escapeHtml(c.full_name)}</option>`).join('')}
              </select>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block text-slate-600 mb-1">Diskon (Rp)</label>
                <input id="pos-discount" type="number" min="0" value="0" class="w-full px-3 py-2 rounded-xl border border-slate-300 tabular-nums" />
              </div>
              <div>
                <label class="block text-slate-600 mb-1">Metode Bayar</label>
                <select id="pos-payment" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white">
                  <option value="tunai">Tunai</option>
                  <option value="qris">QRIS</option>
                  <option value="transfer">Transfer</option>
                  <option value="debit">Debit</option>
                  <option value="kartu">Kartu</option>
                </select>
              </div>
            </div>

            <div id="pos-cash-box" class="grid grid-cols-2 gap-2">
              <div>
                <label class="block text-slate-600 mb-1">Uang Diterima</label>
                <input id="pos-cash-received" type="number" min="0" value="0" class="w-full px-3 py-2 rounded-xl border border-slate-300 tabular-nums" />
              </div>
              <div>
                <label class="block text-slate-600 mb-1">Kembalian</label>
                <div id="pos-change" class="px-3 py-2 rounded-xl bg-slate-100 font-bold text-emerald-700 tabular-nums">Rp 0</div>
              </div>
            </div>

            <div class="bg-slate-900 text-white rounded-xl p-3 flex items-center justify-between">
              <span class="text-xs text-slate-300">Total Bayar</span>
              <span id="pos-grand-total" class="text-lg font-bold tabular-nums">Rp 0</span>
            </div>

            <button id="btn-pos-checkout" type="button"
              class="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition">
              Proses Transaksi &amp; Struk
            </button>
          </div>
        </div>
      </div>

      <!-- Modal Struk -->
      <div id="pos-receipt-modal" class="hidden fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-sm w-full p-5 shadow-xl space-y-3">
          <div id="pos-receipt-content" class="text-xs space-y-2"></div>
          <div class="flex gap-2 pt-2">
            <button id="btn-print-receipt" type="button" class="flex-1 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold">Cetak Struk</button>
            <button id="btn-close-receipt" type="button" class="flex-1 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">Tutup</button>
          </div>
        </div>
      </div>
    `;

    renderProductGrid('');
    renderCart();

    document.getElementById('pos-search')?.addEventListener('input', (e) => {
      renderProductGrid(e.target.value.trim().toLowerCase());
    });

    document.getElementById('btn-pos-clear')?.addEventListener('click', () => {
      cart = [];
      renderCart();
    });

    document.getElementById('pos-discount')?.addEventListener('input', updateTotals);
    document.getElementById('pos-cash-received')?.addEventListener('input', updateTotals);
    document.getElementById('pos-payment')?.addEventListener('change', (e) => {
      document.getElementById('pos-cash-box')?.classList.toggle('hidden', e.target.value !== 'tunai');
      updateTotals();
    });

    document.getElementById('btn-pos-checkout')?.addEventListener('click', () => checkoutPOS(currentProfile));
    document.getElementById('btn-close-receipt')?.addEventListener('click', () => {
      document.getElementById('pos-receipt-modal')?.classList.add('hidden');
      loadPOS(currentProfile);
    });
    document.getElementById('btn-print-receipt')?.addEventListener('click', () => {
      window.print();
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat POS', 'error');
  }
}

function renderProductGrid(query) {
  const grid = document.getElementById('pos-product-grid');
  if (!grid) return;

  const filtered = allSkus.filter((s) => {
    if (!query) return true;
    const text = `${s.sku_code} ${s.color} ${s.size} ${s.products?.design_name || ''} ${s.products?.category || ''}`.toLowerCase();
    return text.includes(query);
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="col-span-full text-center text-xs text-slate-400 py-8 bg-white rounded-2xl border border-slate-200">Produk tidak ditemukan.</div>`;
    return;
  }

  grid.innerHTML = filtered.map((s) => {
    const outOfStock = s.stock_qty <= 0;
    return `
      <button type="button" data-sku-id="${s.id}" ${outOfStock ? 'disabled' : ''}
        class="btn-pos-add text-left bg-white rounded-2xl border border-slate-200 p-3 transition ${outOfStock ? 'opacity-50 cursor-not-allowed' : 'hover:border-slate-900 hover:shadow-sm'}">
        <div class="w-full aspect-square rounded-xl bg-slate-100 mb-2 overflow-hidden flex items-center justify-center">
          ${s.image_url
            ? `<img src="${escapeHtml(s.image_url)}" alt="${escapeHtml(s.sku_code)}" class="w-full h-full object-cover" />`
            : `<span class="text-[11px] font-semibold text-slate-400">${escapeHtml(s.sku_code)}</span>`}
        </div>
        <div class="text-xs font-bold text-slate-900 truncate">${escapeHtml(s.products?.design_name || s.sku_code)}</div>
        <div class="text-[11px] text-slate-500 mb-1">${escapeHtml(s.color)} / ${escapeHtml(s.size)}</div>
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-emerald-700 tabular-nums">${formatRupiah(s.selling_price)}</span>
          <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded ${outOfStock ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'}">
            Stok ${formatNumber(s.stock_qty)}
          </span>
        </div>
      </button>
    `;
  }).join('');

  grid.querySelectorAll('.btn-pos-add').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sku = allSkus.find((x) => x.id === btn.dataset.skuId);
      if (!sku) return;
      const existing = cart.find((c) => c.sku_id === sku.id);
      if (existing) {
        if (existing.qty >= sku.stock_qty) {
          return showToast(`Stok ${sku.sku_code} maksimal ${sku.stock_qty}`, 'error');
        }
        existing.qty += 1;
      } else {
        cart.push({
          sku_id: sku.id,
          sku_code: sku.sku_code,
          design_name: sku.products?.design_name || sku.sku_code,
          variant: `${sku.color}/${sku.size}`,
          unit_price: Number(sku.selling_price),
          unit_cost: Number(sku.variable_cost),
          max_stock: sku.stock_qty,
          qty: 1,
        });
      }
      renderCart();
    });
  });
}

function renderCart() {
  const el = document.getElementById('pos-cart-items');
  if (!el) return;

  if (cart.length === 0) {
    el.innerHTML = `<p class="text-slate-400 text-center py-6">Klik produk untuk menambahkan ke keranjang.</p>`;
    updateTotals();
    return;
  }

  el.innerHTML = cart.map((item, idx) => `
    <div class="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 border border-slate-100">
      <div class="min-w-0">
        <div class="font-semibold text-slate-900 truncate">${escapeHtml(item.design_name)}</div>
        <div class="text-[10px] text-slate-500">${escapeHtml(item.variant)} • ${formatRupiah(item.unit_price)}</div>
      </div>
      <div class="flex items-center gap-1 shrink-0">
        <button type="button" data-idx="${idx}" data-act="dec" class="btn-qty w-6 h-6 rounded-lg bg-white border border-slate-200 font-bold">-</button>
        <span class="w-6 text-center font-semibold tabular-nums">${item.qty}</span>
        <button type="button" data-idx="${idx}" data-act="inc" class="btn-qty w-6 h-6 rounded-lg bg-white border border-slate-200 font-bold">+</button>
      </div>
    </div>
  `).join('');

  el.querySelectorAll('.btn-qty').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const item = cart[idx];
      if (!item) return;
      if (btn.dataset.act === 'inc') {
        if (item.qty >= item.max_stock) return showToast('Melebihi stok tersedia', 'error');
        item.qty += 1;
      } else {
        item.qty -= 1;
        if (item.qty <= 0) cart.splice(idx, 1);
      }
      renderCart();
    });
  });

  updateTotals();
}

function getTotals() {
  const subtotal = cart.reduce((sum, i) => sum + i.unit_price * i.qty, 0);
  const discount = Math.max(0, Number(document.getElementById('pos-discount')?.value || 0));
  const total = Math.max(0, subtotal - discount);
  const paymentMethod = document.getElementById('pos-payment')?.value || 'tunai';
  const cashReceived = Number(document.getElementById('pos-cash-received')?.value || 0);
  const change = paymentMethod === 'tunai' ? Math.max(0, cashReceived - total) : 0;
  return { subtotal, discount, total, paymentMethod, cashReceived, change };
}

function updateTotals() {
  const { total, change } = getTotals();
  const totalEl = document.getElementById('pos-grand-total');
  const changeEl = document.getElementById('pos-change');
  if (totalEl) totalEl.textContent = formatRupiah(total);
  if (changeEl) changeEl.textContent = formatRupiah(change);
}

async function checkoutPOS(currentProfile) {
  if (cart.length === 0) return showToast('Keranjang masih kosong', 'error');
  const customerId = document.getElementById('pos-customer')?.value;
  if (!customerId) return showToast('Pilih pelanggan terlebih dahulu', 'error');

  const { subtotal, discount, total, paymentMethod, cashReceived, change } = getTotals();
  if (paymentMethod === 'tunai' && cashReceived < total) {
    return showToast('Uang diterima kurang dari total pembayaran', 'error');
  }

  const btn = document.getElementById('btn-pos-checkout');
  btn.disabled = true;
  btn.textContent = 'Memproses...';

  const orderNumber = `POS-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;
  const customerObj = customers.find((c) => c.id === customerId);

  try {
    // 1. Insert order berstatus 'diproses'
    const { data: order, error: ordErr } = await supabase
      .from('orders')
      .insert({
        order_number: orderNumber,
        customer_id: customerId,
        channel: 'Offline',
        status: 'diproses',
        shipping_address: customerObj?.address || 'Pembelian Langsung (Kasir POS)',
        discount_amount: discount,
        shipping_cost: 0,
        payment_method: paymentMethod,
        cash_received: paymentMethod === 'tunai' ? cashReceived : total,
        change_amount: change,
        cashier_id: currentProfile?.id || null,
      })
      .select()
      .single();
    if (ordErr) throw ordErr;

    // 2. Insert item pesanan (trigger otomatis kurangi stok & hitung total_amount)
    const itemsPayload = cart.map((i) => ({
      order_id: order.id,
      sku_id: i.sku_id,
      qty: i.qty,
      unit_price: i.unit_price,
      unit_cost: i.unit_cost,
    }));
    const { error: itemErr } = await supabase.from('order_items').insert(itemsPayload);
    if (itemErr) throw itemErr;

    // 3. Ubah status ke 'selesai' -> trigger otomatis catat pemasukan ke finance_entries!
    const { error: doneErr } = await supabase
      .from('orders')
      .update({ status: 'selesai' })
      .eq('id', order.id);
    if (doneErr) throw doneErr;

    // Tampilkan struk
    const receiptItems = [...cart];
    cart = [];
    document.getElementById('pos-receipt-content').innerHTML = `
      <div class="text-center border-b border-dashed border-slate-300 pb-2">
        <div class="font-bold text-sm text-slate-900">SIM ZEWOTWIN</div>
        <div class="text-[11px] text-slate-500">${escapeHtml(orderNumber)} • ${formatDate(new Date())}</div>
        <div class="text-[11px] text-slate-500">Kasir: ${escapeHtml(currentProfile?.full_name || 'Kasir')}</div>
      </div>
      <div class="space-y-1 py-2 border-b border-dashed border-slate-300">
        ${receiptItems.map((i) => `
          <div class="flex justify-between">
            <span>${escapeHtml(i.design_name)} (${i.qty}x)</span>
            <span class="tabular-nums">${formatRupiah(i.unit_price * i.qty)}</span>
          </div>
        `).join('')}
      </div>
      <div class="space-y-1 pt-1">
        <div class="flex justify-between text-slate-500"><span>Subtotal</span><span class="tabular-nums">${formatRupiah(subtotal)}</span></div>
        ${discount > 0 ? `<div class="flex justify-between text-rose-600"><span>Diskon</span><span class="tabular-nums">-${formatRupiah(discount)}</span></div>` : ''}
        <div class="flex justify-between font-bold text-sm text-slate-900"><span>Total</span><span class="tabular-nums">${formatRupiah(total)}</span></div>
        <div class="flex justify-between text-slate-600"><span>Metode</span><span class="uppercase">${escapeHtml(paymentMethod)}</span></div>
        ${paymentMethod === 'tunai' ? `
          <div class="flex justify-between text-slate-600"><span>Bayar</span><span class="tabular-nums">${formatRupiah(cashReceived)}</span></div>
          <div class="flex justify-between font-semibold text-emerald-700"><span>Kembali</span><span class="tabular-nums">${formatRupiah(change)}</span></div>
        ` : ''}
      </div>
      <p class="text-center text-[10px] text-slate-400 pt-2">Stok &amp; Keuangan sudah tercatat otomatis. Terima kasih!</p>
    `;
    document.getElementById('pos-receipt-modal')?.classList.remove('hidden');
    showToast('Transaksi POS berhasil & tercatat ke Keuangan!', 'success');
  } catch (err) {
    showToast(err.message || 'Gagal memproses transaksi POS', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Proses Transaksi & Struk';
  }
}
