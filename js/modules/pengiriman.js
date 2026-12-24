import { supabase, PAYMENT_PROOFS_BUCKET } from '../supabase-config.js';
import { getAppSettings, renderWaTemplate } from '../settings-loader.js';
import { formatDate, formatRupiah, normalizeWaPhone, escapeHtml, showToast, getStatusBadge, exportToCsv } from '../utils.js';

export async function renderPengiriman(container, { role, userId }) {
  const isOwner = role === 'owner';
  container.innerHTML = `<div class="py-12 text-center text-sm text-slate-500">Memuat data Pesanan &amp; Pengiriman...</div>`;

  const [settings, { data: orders }, { data: customers }, { data: skus }] = await Promise.all([
    getAppSettings(),
    supabase.from('orders').select('*, customer:customers(full_name, phone, city), items:order_items(qty, sku:product_skus(sku_code, color, size))').order('order_date', { ascending: false }).limit(80),
    supabase.from('customers').select('id, full_name, address, city').order('full_name'),
    supabase.from('product_skus').select('id, sku_code, color, size, selling_price, variable_cost, stock_qty').gt('stock_qty', 0).order('sku_code'),
  ]);

  const orderList = orders || [];
  const custList = customers || [];
  const skuList = skus || [];

  container.innerHTML = `
    <div class="mb-6">
      <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Pesanan &amp; Pengiriman</h1>
      <p class="text-xs text-slate-500 mt-0.5">Kelola transaksi, konfirmasi pembayaran (QRIS/Transfer), packing, kurir, nomor resi, retur/komplain, dan kirim resi ke WhatsApp.</p>
    </div>

    <form id="form-add-order" class="bg-white rounded-2xl border border-slate-200 p-5 mb-6 shadow-sm space-y-3">
      <h2 class="font-bold text-sm text-slate-900">+ Input Pesanan / Transaksi Manual</h2>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select name="customer_id" required class="rounded-xl border border-slate-200 px-3 py-2 text-xs">
          <option value="">-- Pilih Pelanggan --</option>
          ${custList.map((c) => `<option value="${c.id}" data-addr="${escapeHtml(c.address || c.city || '')}">${escapeHtml(c.full_name)}</option>`).join('')}
        </select>
        <select name="sku_id" required class="rounded-xl border border-slate-200 px-3 py-2 text-xs">
          <option value="">-- Pilih SKU (Stok > 0) --</option>
          ${skuList.map((s) => `<option value="${s.id}" data-price="${s.selling_price}" data-cost="${s.variable_cost}">${escapeHtml(s.sku_code)} (${escapeHtml(s.color)}/${escapeHtml(s.size)}) — ${formatRupiah(s.selling_price)} [Sisa ${s.stock_qty}]</option>`).join('')}
        </select>
        <input name="qty" type="number" min="1" value="1" required placeholder="Qty" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
        <select name="channel" class="rounded-xl border border-slate-200 px-3 py-2 text-xs">
          <option value="WhatsApp">Channel: WhatsApp</option>
          <option value="Website">Channel: Website</option>
          <option value="Instagram">Channel: Instagram</option>
          <option value="TikTok">Channel: TikTok</option>
          <option value="Marketplace">Channel: Marketplace</option>
          <option value="Offline">Channel: Offline</option>
        </select>
        <select name="payment_method" class="rounded-xl border border-slate-200 px-3 py-2 text-xs">
          <option value="qris">QRIS</option>
          <option value="transfer">Transfer Bank</option>
          <option value="tunai">Tunai</option>
        </select>
        <select name="payment_status" class="rounded-xl border border-slate-200 px-3 py-2 text-xs">
          <option value="menunggu_pembayaran">Menunggu Pembayaran</option>
          <option value="lunas">Lunas</option>
        </select>
        <input name="shipping_address" required placeholder="Alamat Pengiriman Lengkap" class="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-2" />
        <input name="shipping_cost" type="number" min="0" value="0" placeholder="Ongkir (Rp)" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
      </div>
      <button type="submit" class="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2 transition">Simpan Transaksi</button>
    </form>

    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div class="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2"><span class="font-bold text-sm">Daftar Pesanan (${orderList.length})</span><button id="btn-export-orders" class="rounded-lg border border-slate-200 hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">Export CSV</button></div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left">
          <thead class="bg-slate-50 text-slate-500 uppercase text-[10px]">
            <tr>
              <th class="px-3 py-2.5">No. Order</th>
              <th class="px-3 py-2.5">Pelanggan</th>
              <th class="px-3 py-2.5">Item</th>
              <th class="px-3 py-2.5">Total</th>
              <th class="px-3 py-2.5">Pembayaran</th>
              <th class="px-3 py-2.5">Pengiriman</th>
              <th class="px-3 py-2.5">Bukti Bayar</th>
              <th class="px-3 py-2.5">Kurir / Resi</th>
              <th class="px-3 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${orderList.map((o) => {
              const itemsStr = (o.items || []).map((i) => `${i.sku?.sku_code || '-'} x${i.qty}`).join(', ');
              const waNum = normalizeWaPhone(o.customer?.phone);
              const waResiLink = waNum && o.tracking_number
                ? `https://wa.me/${waNum}?text=${encodeURIComponent(renderWaTemplate(settings.wa_tpl_resi, {
                    nama: o.customer?.full_name || '',
                    brand: settings.brand_name,
                    no_order: o.order_number,
                    kurir: o.courier || '-',
                    resi: o.tracking_number || '-',
                  }))}`
                : '';
              return `
                <tr>
                  <td class="px-3 py-2.5 font-mono font-semibold whitespace-nowrap">
                    ${escapeHtml(o.order_number)}
                    <div class="text-[10px] text-slate-400 font-sans font-normal">${formatDate(o.order_date)}</div>
                  </td>
                  <td class="px-3 py-2.5">
                    <div class="font-bold text-slate-900">${escapeHtml(o.customer?.full_name || '-')}</div>
                    <div class="text-[10px] text-slate-500">${escapeHtml(o.channel)}</div>
                  </td>
                  <td class="px-3 py-2.5 text-slate-600 max-w-[160px] truncate" title="${escapeHtml(itemsStr)}">${escapeHtml(itemsStr || '-')}</td>
                  <td class="px-3 py-2.5 font-bold tabular-nums whitespace-nowrap">${formatRupiah(o.total_amount)}</td>
                  <td class="px-3 py-2.5">
                    <select data-pay-id="${o.id}" class="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold">
                      <option value="menunggu_pembayaran" ${o.payment_status === 'menunggu_pembayaran' ? 'selected' : ''}>Menunggu</option>
                      <option value="lunas" ${o.payment_status === 'lunas' ? 'selected' : ''}>Lunas</option>
                      <option value="batal" ${o.payment_status === 'batal' ? 'selected' : ''}>Batal</option>
                    </select>
                  </td>
                  <td class="px-3 py-2.5">
                    <select data-ship-id="${o.id}" class="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold">
                      <option value="menunggu" ${o.status === 'menunggu' ? 'selected' : ''}>Menunggu</option>
                      <option value="diproses" ${o.status === 'diproses' ? 'selected' : ''}>Diproses</option>
                      <option value="packing" ${o.status === 'packing' ? 'selected' : ''}>Packing</option>
                      <option value="dikirim" ${o.status === 'dikirim' ? 'selected' : ''}>Dikirim</option>
                      <option value="selesai" ${o.status === 'selesai' ? 'selected' : ''}>Selesai</option>
                      <option value="retur" ${o.status === 'retur' ? 'selected' : ''}>Retur</option>
                      <option value="dibatalkan" ${o.status === 'dibatalkan' ? 'selected' : ''}>Dibatalkan</option>
                    </select>
                  </td>
                  <td class="px-3 py-2.5 whitespace-nowrap">
                    ${o.payment_proof_url
                      ? `<a href="${escapeHtml(o.payment_proof_url)}" target="_blank" rel="noopener" class="inline-block px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-bold hover:underline">Lihat Bukti</a>`
                      : '<span class="text-[10px] text-slate-400">Belum ada</span>'}
                    <button data-upload-proof="${o.id}" data-ordnum="${escapeHtml(o.order_number)}" class="block text-[10px] text-emerald-700 font-semibold hover:underline mt-0.5">${o.payment_proof_url ? 'Ganti' : 'Upload'}</button>
                  </td>
                  <td class="px-3 py-2.5 whitespace-nowrap">
                    <div class="text-[11px] font-semibold">${escapeHtml(o.courier || '-')}</div>
                    <div class="text-[10px] font-mono text-slate-500">${escapeHtml(o.tracking_number || 'Belum ada resi')}</div>
                    ${o.has_complaint ? `<span class="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-bold">Komplain: ${escapeHtml(o.complaint_type || 'ya')}</span>` : ''}
                  </td>
                  <td class="px-3 py-2.5 text-right whitespace-nowrap space-x-1.5">
                    <button data-resi-id="${o.id}" data-courier="${escapeHtml(o.courier || '')}" data-resi="${escapeHtml(o.tracking_number || '')}" class="text-blue-600 hover:underline font-semibold">Resi</button>
                    ${waResiLink ? `<a href="${waResiLink}" target="_blank" rel="noopener" class="text-emerald-700 hover:underline font-semibold">WA</a>` : ''}
                    <button data-komplain-id="${o.id}" class="text-amber-700 hover:underline font-semibold">Retur</button>
                    ${isOwner ? `<button data-del-order="${o.id}" class="text-rose-600 hover:underline font-semibold">Hapus</button>` : ''}
                  </td>
                </tr>
              `;
            }).join('') || '<tr><td colspan="9" class="px-4 py-6 text-center text-slate-400">Belum ada pesanan.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const custSel = container.querySelector('select[name="customer_id"]');
  const addrInput = container.querySelector('input[name="shipping_address"]');
  custSel.addEventListener('change', () => {
    const opt = custSel.selectedOptions[0];
    if (opt && opt.dataset.addr && !addrInput.value) addrInput.value = opt.dataset.addr;
  });

  container.querySelector('#form-add-order').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const skuSel = e.target.querySelector('select[name="sku_id"]');
    const skuOpt = skuSel.selectedOptions[0];
    const unitPrice = Number(skuOpt?.dataset.price || 0);
    const unitCost = Number(skuOpt?.dataset.cost || 0);
    const qty = Number(fd.get('qty') || 1);
    const shipCost = Number(fd.get('shipping_cost') || 0);
    const orderNum = `ZT-${Date.now().toString().slice(-6)}`;

    const { data: ord, error: ordErr } = await supabase.from('orders').insert({
      order_number: orderNum,
      customer_id: fd.get('customer_id'),
      channel: fd.get('channel'),
      payment_method: fd.get('payment_method'),
      payment_status: fd.get('payment_status'),
      status: 'diproses',
      shipping_address: fd.get('shipping_address').trim(),
      shipping_cost: shipCost,
      total_amount: unitPrice * qty + shipCost,
      created_by: userId,
    }).select('id').single();

    if (ordErr) return showToast('Gagal membuat pesanan: ' + ordErr.message, 'error');

    const { error: itemErr } = await supabase.from('order_items').insert({
      order_id: ord.id,
      sku_id: fd.get('sku_id'),
      qty,
      unit_price: unitPrice,
      unit_cost: unitCost,
    });
    if (itemErr) return showToast('Pesanan dibuat tapi item gagal: ' + itemErr.message, 'error');

    showToast(`Pesanan ${orderNum} berhasil ditambahkan & stok berkurang otomatis.`, 'success');
    renderPengiriman(container, { role, userId });
  });

  container.querySelectorAll('[data-pay-id]').forEach((sel) => sel.addEventListener('change', async () => {
    const { error } = await supabase.from('orders').update({ payment_status: sel.value }).eq('id', sel.dataset.payId);
    if (error) return showToast('Gagal update pembayaran: ' + error.message, 'error');
    showToast('Status pembayaran diperbarui.', 'success');
  }));

  container.querySelectorAll('[data-ship-id]').forEach((sel) => sel.addEventListener('change', async () => {
    const { error } = await supabase.from('orders').update({ status: sel.value }).eq('id', sel.dataset.shipId);
    if (error) return showToast('Gagal update status kirim: ' + error.message, 'error');
    showToast('Status pengiriman diperbarui.', 'success');
  }));

  container.querySelectorAll('[data-resi-id]').forEach((btn) => btn.addEventListener('click', async () => {
    const courier = prompt('Nama Kurir (JNE/J&T/SiCepat/dll):', btn.dataset.courier || 'J&T');
    if (courier === null) return;
    const resi = prompt('Nomor Resi:', btn.dataset.resi || '');
    if (resi === null) return;
    const { error } = await supabase.from('orders').update({
      courier: courier.trim(),
      tracking_number: resi.trim(),
      status: resi.trim() ? 'dikirim' : 'packing',
    }).eq('id', btn.dataset.resiId);
    if (error) return showToast('Gagal simpan resi: ' + error.message, 'error');
    showToast('Kurir & resi berhasil disimpan.', 'success');
    renderPengiriman(container, { role, userId });
  }));

  container.querySelectorAll('[data-komplain-id]').forEach((btn) => btn.addEventListener('click', async () => {
    const reason = prompt('Catatan komplain / alasan retur (contoh: ukuran kekecilan):', '');
    if (reason === null || !reason.trim()) return;
    const { error } = await supabase.from('orders').update({
      has_complaint: true,
      complaint_type: 'ukuran',
      complaint_notes: reason.trim(),
      status: 'retur',
    }).eq('id', btn.dataset.komplainId);
    if (error) return showToast('Gagal mencatat retur: ' + error.message, 'error');
    showToast('Komplain/retur dicatat.', 'success');
    renderPengiriman(container, { role, userId });
  }));


  const hiddenInput = document.createElement('input');
  hiddenInput.type = 'file';
  hiddenInput.accept = 'image/*,.pdf';
  hiddenInput.className = 'hidden';
  container.appendChild(hiddenInput);
  let activeOrderForProof = null;

  container.querySelectorAll('[data-upload-proof]').forEach((btn) => btn.addEventListener('click', () => {
    activeOrderForProof = { id: btn.dataset.uploadProof, num: btn.dataset.ordnum };
    hiddenInput.value = '';
    hiddenInput.click();
  }));

  hiddenInput.addEventListener('change', async () => {
    const file = hiddenInput.files[0];
    if (!file || !activeOrderForProof) return;
    if (file.size > 5 * 1024 * 1024) return showToast('Ukuran file maksimal 5 MB.', 'error');

    const ext = file.name.split('.').pop();
    const path = `${activeOrderForProof.num.toLowerCase()}-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from(PAYMENT_PROOFS_BUCKET).upload(path, file, { upsert: true });
    if (upErr) return showToast('Gagal upload bukti: ' + upErr.message, 'error');

    const publicUrl = supabase.storage.from(PAYMENT_PROOFS_BUCKET).getPublicUrl(path).data.publicUrl;
    const { error: dbErr } = await supabase.from('orders').update({
      payment_proof_url: publicUrl,
      payment_proof_uploaded_at: new Date().toISOString(),
    }).eq('id', activeOrderForProof.id);

    if (dbErr) return showToast('Gagal menyimpan bukti ke order: ' + dbErr.message, 'error');
    showToast(`Bukti pembayaran ${activeOrderForProof.num} tersimpan!`, 'success');
    renderPengiriman(container, { role, userId });
  });

  container.querySelector('#btn-export-orders').addEventListener('click', () => {
    exportToCsv(
      `pesanan-zerotwin-${new Date().toISOString().slice(0, 10)}.csv`,
      ['No Order', 'Tanggal', 'Pelanggan', 'No WA', 'Channel', 'Item', 'Total', 'Metode Bayar', 'Status Bayar', 'Status Kirim', 'Kurir', 'Resi', 'Bukti Bayar'],
      orderList.map((o) => [
        o.order_number,
        formatDate(o.order_date),
        o.customer?.full_name || '',
        o.customer?.phone || '',
        o.channel,
        (o.items || []).map((i) => `${i.sku?.sku_code || '-'} x${i.qty}`).join('; '),
        o.total_amount,
        o.payment_method,
        o.payment_status,
        o.status,
        o.courier || '',
        o.tracking_number || '',
        o.payment_proof_url || '',
      ])
    );
  });

  if (isOwner) {
    container.querySelectorAll('[data-del-order]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!confirm('Hapus transaksi pesanan ini? (Data item di dalamnya ikut terhapus)')) return;
      const { error } = await supabase.from('orders').delete().eq('id', btn.dataset.delOrder);
      if (error) return showToast('Gagal menghapus: ' + error.message, 'error');
      showToast('Transaksi berhasil dihapus.', 'success');
      renderPengiriman(container, { role, userId });
    }));
  }
}
