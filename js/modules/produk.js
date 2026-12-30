import { supabase, STORAGE_BUCKET } from '../supabase-config.js';
import { formatRupiah, escapeHtml, showToast, openEditModal } from '../utils.js';

export async function renderProduk(container, { role }) {
  const isOwner = role === 'owner';
  container.innerHTML = `<div class="py-12 text-center text-sm text-slate-500">Memuat data Produk &amp; SKU...</div>`;

  const [{ data: products }, { data: skus }] = await Promise.all([
    supabase.from('products').select('*').order('created_at', { ascending: false }),
    supabase.from('product_skus').select('*, product:products(product_code, design_name, category)').order('created_at', { ascending: false }),
  ]);

  const prodList = products || [];
  const skuList = skus || [];

  container.innerHTML = `
    <div class="mb-6">
      <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Produk &amp; SKU</h1>
      <p class="text-xs text-slate-500 mt-0.5">Kelola kode desain produk, variasi warna/ukuran, harga jual, dan biaya variabel (HPP).</p>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
      <!-- Form Tambah Produk -->
      <form id="form-add-product" class="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-sm">
        <h2 class="font-bold text-sm text-slate-900">+ Tambah Induk Produk (Desain)</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input name="product_code" required placeholder="Kode Produk (mis. ZT-004)" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <input name="design_name" required placeholder="Nama Desain" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <select name="category" class="rounded-xl border border-slate-200 px-3 py-2 text-xs">
            <option value="Jaket">Jaket (Boxy Outerwear)</option>
            <option value="Kemeja">Kemeja (Workshirt Zipper)</option>
          </select>
          <select name="material" class="rounded-xl border border-slate-200 px-3 py-2 text-xs">
            <option value="Cotton Canvas">Kain: Cotton Canvas</option>
            <option value="Baby Canvas">Kain: Baby Canvas</option>
            <option value="Cotton Twill">Kain: Cotton Twill</option>
            <option value="American Drill">Kain: American Drill</option>
          </select>
          <input name="description" placeholder="Deskripsi singkat (potongan, detail zipper/kerah)" class="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-2" />
        </div>
        <button type="submit" class="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2 transition">Simpan Produk</button>
      </form>

      <!-- Form Tambah SKU -->
      <form id="form-add-sku" class="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-sm">
        <h2 class="font-bold text-sm text-slate-900">+ Tambah Variasi SKU</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select name="product_id" required class="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-2">
            <option value="">-- Pilih Produk Induk --</option>
            ${prodList.map((p) => `<option value="${p.id}">${escapeHtml(p.product_code)} — ${escapeHtml(p.design_name)}</option>`).join('')}
          </select>
          <input name="sku_code" required placeholder="Kode SKU (mis. ZT004-HTM-L)" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <input name="color" required placeholder="Warna (Navy/Hitam/Krem/Sage/Beige/Putih)" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <input name="size" required placeholder="Ukuran (mis. M / L / XL)" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <input name="stock_qty" type="number" min="0" value="0" placeholder="Stok Awal" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <input name="selling_price" type="number" min="0" required placeholder="Harga Jual (Rp)" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <input name="variable_cost" type="number" min="0" required placeholder="Biaya Variabel / HPP (Rp)" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <input name="min_stock_alert" type="number" min="0" value="5" placeholder="Batas Stok Minimum" class="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
          <input name="image_file" type="file" accept="image/*" class="rounded-xl border border-slate-200 px-3 py-1.5 text-xs bg-slate-50" />
        </div>
        <button type="submit" class="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 transition">Simpan SKU</button>
      </form>
    </div>

    <!-- Daftar Induk Produk -->
    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-6">
      <div class="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
        <h2 class="font-bold text-sm text-slate-900">Daftar Desain Produk (${prodList.length})</h2>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left">
          <thead class="bg-slate-50 text-slate-500 uppercase text-[10px]">
            <tr>
              <th class="px-4 py-2.5">Kode</th>
              <th class="px-4 py-2.5">Nama Desain</th>
              <th class="px-4 py-2.5">Kategori</th>
              <th class="px-4 py-2.5">Kain</th>
              <th class="px-4 py-2.5">Deskripsi</th>
              <th class="px-4 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${prodList.map((p) => `
              <tr>
                <td class="px-4 py-2.5 font-mono font-semibold">${escapeHtml(p.product_code)}</td>
                <td class="px-4 py-2.5 font-bold text-slate-900">${escapeHtml(p.design_name)}</td>
                <td class="px-4 py-2.5 font-semibold">${escapeHtml(p.category)}</td>
                <td class="px-4 py-2.5 text-slate-600">${escapeHtml(p.material || '-')}</td>
                <td class="px-4 py-2.5 text-slate-500">${escapeHtml(p.description || '-')}</td>
                <td class="px-4 py-2.5 text-right whitespace-nowrap space-x-2"><button data-edit-prod="${p.id}" class="text-blue-600 hover:underline font-semibold">Edit</button>${isOwner ? `<button data-del-prod="${p.id}" class="text-rose-600 hover:underline font-semibold">Hapus</button>` : ''}</td>
              </tr>
            `).join('') || '<tr><td colspan="6" class="px-4 py-6 text-center text-slate-400">Belum ada produk.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>

    <!-- Daftar Variasi SKU -->
    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div class="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
        <h2 class="font-bold text-sm text-slate-900">Daftar Variasi SKU (${skuList.length})</h2>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left">
          <thead class="bg-slate-50 text-slate-500 uppercase text-[10px]">
            <tr>
              <th class="px-4 py-2.5">Foto</th>
              <th class="px-4 py-2.5">SKU</th>
              <th class="px-4 py-2.5">Produk</th>
              <th class="px-4 py-2.5">Warna / Ukuran</th>
              <th class="px-4 py-2.5">Harga Jual</th>
              <th class="px-4 py-2.5">HPP</th>
              <th class="px-4 py-2.5">Stok</th>
              <th class="px-4 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${skuList.map((s) => `
              <tr>
                <td class="px-4 py-2">
                  ${s.image_url ? `<img src="${escapeHtml(s.image_url)}" class="w-10 h-10 rounded-lg object-cover border" />` : '<div class="w-10 h-10 rounded-lg bg-slate-100"></div>'}
                </td>
                <td class="px-4 py-2.5 font-mono font-semibold">${escapeHtml(s.sku_code)}</td>
                <td class="px-4 py-2.5 font-semibold">${escapeHtml(s.product?.design_name || '-')}</td>
                <td class="px-4 py-2.5">${escapeHtml(s.color)} / ${escapeHtml(s.size)}</td>
                <td class="px-4 py-2.5 tabular-nums">${formatRupiah(s.selling_price)}</td>
                <td class="px-4 py-2.5 tabular-nums text-slate-500">${formatRupiah(s.variable_cost)}</td>
                <td class="px-4 py-2.5 font-bold ${Number(s.stock_qty) <= Number(s.min_stock_alert) ? 'text-rose-600' : 'text-emerald-700'}">${s.stock_qty}</td>
                <td class="px-4 py-2.5 text-right whitespace-nowrap space-x-2"><button data-edit-sku="${s.id}" class="text-blue-600 hover:underline font-semibold">Edit</button>${isOwner ? `<button data-del-sku="${s.id}" class="text-rose-600 hover:underline font-semibold">Hapus</button>` : ''}</td>
              </tr>
            `).join('') || '<tr><td colspan="8" class="px-4 py-6 text-center text-slate-400">Belum ada SKU.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;

  container.querySelector('#form-add-product').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const { error } = await supabase.from('products').insert({
      product_code: fd.get('product_code').trim().toUpperCase(),
      design_name: fd.get('design_name').trim(),
      category: fd.get('category'),
      material: fd.get('material') || null,
      description: fd.get('description').trim() || null,
    });
    if (error) return showToast('Gagal menambah produk: ' + error.message, 'error');
    showToast('Produk berhasil ditambahkan.', 'success');
    renderProduk(container, { role });
  });

  container.querySelector('#form-add-sku').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    let imageUrl = null;
    const file = fd.get('image_file');
    if (file && file.size > 0) {
      const ext = file.name.split('.').pop();
      const path = `skus/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const { error: upErr } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, { upsert: true });
      if (upErr) return showToast('Upload foto gagal: ' + upErr.message, 'error');
      imageUrl = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl;
    }

    const { error } = await supabase.from('product_skus').insert({
      product_id: fd.get('product_id'),
      sku_code: fd.get('sku_code').trim().toUpperCase(),
      color: fd.get('color').trim(),
      size: fd.get('size').trim().toUpperCase(),
      selling_price: Number(fd.get('selling_price') || 0),
      variable_cost: Number(fd.get('variable_cost') || 0),
      stock_qty: Number(fd.get('stock_qty') || 0),
      min_stock_alert: Number(fd.get('min_stock_alert') || 5),
      image_url: imageUrl,
    });
    if (error) return showToast('Gagal menambah SKU: ' + error.message, 'error');
    showToast('SKU berhasil ditambahkan.', 'success');
    renderProduk(container, { role });
  });

  container.querySelectorAll('[data-edit-prod]').forEach((btn) => btn.addEventListener('click', () => {
    const prod = prodList.find((x) => x.id === btn.dataset.editProd);
    if (!prod) return;
    openEditModal({
      title: `Edit Produk — ${prod.product_code}`,
      fields: [
        { name: 'product_code', label: 'Kode Produk', value: prod.product_code, required: true },
        { name: 'design_name', label: 'Nama Desain', value: prod.design_name, required: true },
        { name: 'category', label: 'Kategori', type: 'select', value: prod.category, options: ['Jaket', 'Kemeja'] },
        { name: 'material', label: 'Jenis Kain / Material', type: 'select', value: prod.material || 'Cotton Canvas', options: ['Cotton Canvas', 'Baby Canvas', 'Cotton Twill', 'American Drill'] },
        { name: 'description', label: 'Deskripsi', type: 'textarea', value: prod.description || '', full: true },
      ],
      onSubmit: async (fd) => {
        const { error } = await supabase.from('products').update({
          product_code: fd.get('product_code').trim().toUpperCase(),
          design_name: fd.get('design_name').trim(),
          category: fd.get('category'),
          material: fd.get('material') || null,
          description: fd.get('description').trim() || null,
        }).eq('id', prod.id);
        if (error) { showToast('Gagal menyimpan perubahan: ' + error.message, 'error'); return false; }
        showToast('Data produk diperbarui.', 'success');
        renderProduk(container, { role });
      },
    });
  }));

  container.querySelectorAll('[data-edit-sku]').forEach((btn) => btn.addEventListener('click', () => {
    const sku = skuList.find((x) => x.id === btn.dataset.editSku);
    if (!sku) return;
    openEditModal({
      title: `Edit SKU — ${sku.sku_code}`,
      fields: [
        { name: 'sku_code', label: 'Kode SKU', value: sku.sku_code, required: true },
        { name: 'color', label: 'Warna', value: sku.color, required: true },
        { name: 'size', label: 'Ukuran', value: sku.size, required: true },
        { name: 'stock_qty', label: 'Stok Saat Ini', type: 'number', min: 0, value: sku.stock_qty, required: true },
        { name: 'selling_price', label: 'Harga Jual (Rp)', type: 'number', min: 0, value: sku.selling_price, required: true },
        { name: 'variable_cost', label: 'Biaya Variabel / HPP (Rp)', type: 'number', min: 0, value: sku.variable_cost, required: true },
        { name: 'min_stock_alert', label: 'Batas Stok Minimum', type: 'number', min: 0, value: sku.min_stock_alert, required: true },
        { name: 'image_file', label: 'Ganti Foto Produk (opsional)', type: 'file', accept: 'image/*' },
      ],
      onSubmit: async (fd) => {
        let imageUrl = sku.image_url || null;
        const file = fd.get('image_file');
        if (file && file.size > 0) {
          const ext = file.name.split('.').pop();
          const path = `skus/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
          const { error: upErr } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, { upsert: true });
          if (upErr) { showToast('Upload foto gagal: ' + upErr.message, 'error'); return false; }
          imageUrl = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl;
        }
        const { error } = await supabase.from('product_skus').update({
          sku_code: fd.get('sku_code').trim().toUpperCase(),
          color: fd.get('color').trim(),
          size: fd.get('size').trim().toUpperCase(),
          stock_qty: Number(fd.get('stock_qty') || 0),
          selling_price: Number(fd.get('selling_price') || 0),
          variable_cost: Number(fd.get('variable_cost') || 0),
          min_stock_alert: Number(fd.get('min_stock_alert') || 5),
          image_url: imageUrl,
        }).eq('id', sku.id);
        if (error) { showToast('Gagal menyimpan perubahan SKU: ' + error.message, 'error'); return false; }
        showToast('Data SKU diperbarui.', 'success');
        renderProduk(container, { role });
      },
    });
  }));

  if (isOwner) {
    container.querySelectorAll('[data-del-prod]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!confirm('Hapus produk beserta seluruh SKU terkait?')) return;
      const { error } = await supabase.from('products').delete().eq('id', btn.dataset.delProd);
      if (error) return showToast('Gagal menghapus: ' + error.message, 'error');
      showToast('Produk dihapus.', 'success');
      renderProduk(container, { role });
    }));

    container.querySelectorAll('[data-del-sku]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!confirm('Hapus SKU ini?')) return;
      const { error } = await supabase.from('product_skus').delete().eq('id', btn.dataset.delSku);
      if (error) return showToast('Gagal menghapus: ' + error.message, 'error');
      showToast('SKU dihapus.', 'success');
      renderProduk(container, { role });
    }));
  }
}
