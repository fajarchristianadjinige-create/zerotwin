import { supabase, STORAGE_BUCKET } from '../supabase-config.js';
import { formatRupiah, formatNumber, escapeHtml, showToast } from '../utils.js';

export async function loadProduk() {
  const container = document.getElementById('section-produk');
  if (!supabase) {
    container.innerHTML = `<div class="p-6 bg-white rounded-2xl border border-slate-200 text-sm text-slate-600">Hubungkan Supabase di <code>js/supabase-config.js</code> untuk mengelola Produk &amp; SKU.</div>`;
    return;
  }

  try {
    const [prodRes, skuRes] = await Promise.all([
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase
        .from('product_skus')
        .select('*, products(design_name, product_code, category)')
        .order('created_at', { ascending: false }),
    ]);

    if (prodRes.error) throw prodRes.error;
    if (skuRes.error) throw skuRes.error;

    const products = prodRes.data || [];
    const skus = skuRes.data || [];

    container.innerHTML = `
      <div class="mb-5">
        <h2 class="text-xl font-bold text-slate-900">Produk &amp; SKU</h2>
        <p class="text-xs text-slate-500">Atur katalog desain, variasi warna/ukuran, harga, HPP, hapus produk/SKU, dan foto di bucket <code>${STORAGE_BUCKET}</code></p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <!-- Form Tambah Produk Induk -->
        <form id="form-add-product" class="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <h3 class="text-sm font-semibold text-slate-900">Tambah Desain Produk Induk</h3>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs text-slate-600 mb-1">Kode Produk</label>
              <input name="product_code" required placeholder="PRD-004" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs text-slate-600 mb-1">Kategori</label>
              <input name="category" required value="Atasan" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <div>
            <label class="block text-xs text-slate-600 mb-1">Nama Desain</label>
            <input name="design_name" required placeholder="Jaket Harrington Kanvas" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs text-slate-600 mb-1">Deskripsi</label>
            <input name="description" placeholder="Keterangan bahan / potongan" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <button type="submit" class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">
            Simpan Produk
          </button>
        </form>

        <!-- Form Tambah SKU + Upload Foto -->
        <form id="form-add-sku" class="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <h3 class="text-sm font-semibold text-slate-900">Tambah Variasi SKU &amp; Upload Foto</h3>
          <div>
            <label class="block text-xs text-slate-600 mb-1">Pilih Produk Induk</label>
            <select name="product_id" required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
              <option value="">-- Pilih Desain --</option>
              ${products.map((p) => `<option value="${p.id}">${escapeHtml(p.product_code)} — ${escapeHtml(p.design_name)}</option>`).join('')}
            </select>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="block text-xs text-slate-600 mb-1">Kode SKU</label>
              <input name="sku_code" required placeholder="JKT-HR-HTM-L" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs text-slate-600 mb-1">Warna</label>
              <input name="color" required placeholder="Hitam" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs text-slate-600 mb-1">Ukuran</label>
              <input name="size" required placeholder="L" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="block text-xs text-slate-600 mb-1">Harga Jual</label>
              <input name="selling_price" type="number" min="0" required placeholder="249000" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs text-slate-600 mb-1">Biaya / HPP</label>
              <input name="variable_cost" type="number" min="0" required placeholder="125000" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs text-slate-600 mb-1">Min. Stok</label>
              <input name="min_stock_alert" type="number" min="0" value="5" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <div>
            <label class="block text-xs text-slate-600 mb-1">Foto Produk (JPG/PNG/WebP, maks. 5 MB)</label>
            <input name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif"
              class="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-700 file:font-medium hover:file:bg-slate-200" />
          </div>
          <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">
            Simpan SKU
          </button>
        </form>
      </div>

      <!-- Tabel Produk Induk -->
      <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden mb-6">
        <div class="p-4 border-b border-slate-100">
          <h3 class="text-sm font-semibold text-slate-900">Daftar Produk Induk (${products.length})</h3>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 text-slate-500">
              <tr>
                <th class="p-3">Kode</th>
                <th class="p-3">Nama Desain</th>
                <th class="p-3">Kategori</th>
                <th class="p-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${products.map((p) => `
                <tr>
                  <td class="p-3 font-medium text-slate-900">${escapeHtml(p.product_code)}</td>
                  <td class="p-3 text-slate-700">${escapeHtml(p.design_name)}<div class="text-[11px] text-slate-400">${escapeHtml(p.description || '')}</div></td>
                  <td class="p-3 text-slate-600">${escapeHtml(p.category)}</td>
                  <td class="p-3 text-right">
                    <button type="button" class="btn-delete-product px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-medium"
                      data-id="${p.id}" data-name="${escapeHtml(p.design_name)}">
                      Hapus
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Tabel Katalog SKU -->
      <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div class="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 class="text-sm font-semibold text-slate-900">Katalog SKU (${skus.length})</h3>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 text-slate-500">
              <tr>
                <th class="p-3">Foto</th>
                <th class="p-3">SKU &amp; Desain</th>
                <th class="p-3">Varian</th>
                <th class="p-3 text-right">Harga Jual</th>
                <th class="p-3 text-right">HPP</th>
                <th class="p-3 text-right">Stok</th>
                <th class="p-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${skus.map((s) => `
                <tr>
                  <td class="p-3">
                    ${s.image_url
                      ? `<img src="${escapeHtml(s.image_url)}" alt="${escapeHtml(s.sku_code)}" class="w-11 h-11 rounded-lg object-cover border border-slate-200" />`
                      : `<div class="w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center text-[10px] text-slate-400">No Img</div>`}
                  </td>
                  <td class="p-3 font-medium text-slate-900">
                    ${escapeHtml(s.sku_code)}
                    <div class="text-[11px] font-normal text-slate-500">${escapeHtml(s.products?.design_name || '-')}</div>
                  </td>
                  <td class="p-3 text-slate-700">${escapeHtml(s.color)} / ${escapeHtml(s.size)}</td>
                  <td class="p-3 text-right tabular-nums">${formatRupiah(s.selling_price)}</td>
                  <td class="p-3 text-right tabular-nums text-slate-500">${formatRupiah(s.variable_cost)}</td>
                  <td class="p-3 text-right tabular-nums font-semibold ${s.stock_qty <= s.min_stock_alert ? 'text-rose-600' : 'text-slate-900'}">${formatNumber(s.stock_qty)}</td>
                  <td class="p-3 text-right whitespace-nowrap space-x-1">
                    <label class="inline-block px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer">
                      Foto
                      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" class="hidden input-upload-row"
                        data-sku-id="${s.id}" data-sku-code="${escapeHtml(s.sku_code)}" />
                    </label>
                    <button type="button" class="btn-delete-sku px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-medium"
                      data-id="${s.id}" data-code="${escapeHtml(s.sku_code)}">
                      Hapus
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('form-add-product')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const { error } = await supabase.from('products').insert({
        product_code: fd.get('product_code').trim(),
        design_name: fd.get('design_name').trim(),
        category: fd.get('category').trim(),
        description: fd.get('description').trim() || null,
      });
      if (error) return showToast(error.message, 'error');
      showToast('Produk induk berhasil ditambahkan', 'success');
      loadProduk();
    });

    document.getElementById('form-add-sku')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const skuCode = fd.get('sku_code').trim().toUpperCase();
      const photoFile = fd.get('photo');
      let imageUrl = null;

      try {
        if (photoFile && photoFile.size > 0) {
          imageUrl = await uploadSkuImage(photoFile, skuCode);
        }

        const { error } = await supabase.from('product_skus').insert({
          product_id: fd.get('product_id'),
          sku_code: skuCode,
          color: fd.get('color').trim(),
          size: fd.get('size').trim(),
          selling_price: Number(fd.get('selling_price')),
          variable_cost: Number(fd.get('variable_cost')),
          min_stock_alert: Number(fd.get('min_stock_alert') || 5),
          image_url: imageUrl,
        });
        if (error) throw error;
        showToast('SKU berhasil disimpan', 'success');
        loadProduk();
      } catch (err) {
        showToast(err.message || 'Gagal menyimpan SKU', 'error');
      }
    });

    document.querySelectorAll('.btn-delete-product').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm(`Hapus produk "${btn.dataset.name}" beserta seluruh SKU di dalamnya?`)) return;
        const { error } = await supabase.from('products').delete().eq('id', btn.dataset.id);
        if (error) {
          if (error.code === '23503') {
            return showToast('Produk tidak bisa dihapus karena SKU-nya sudah dipakai di pesanan atau batch produksi.', 'error');
          }
          return showToast(error.message || 'Gagal menghapus produk', 'error');
        }
        showToast('Produk berhasil dihapus', 'success');
        loadProduk();
      });
    });

    document.querySelectorAll('.btn-delete-sku').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm(`Hapus SKU "${btn.dataset.code}"?`)) return;
        const { error } = await supabase.from('product_skus').delete().eq('id', btn.dataset.id);
        if (error) {
          if (error.code === '23503') {
            return showToast('SKU tidak bisa dihapus karena sudah tercatat di pesanan atau batch produksi.', 'error');
          }
          return showToast(error.message || 'Gagal menghapus SKU', 'error');
        }
        showToast('SKU berhasil dihapus', 'success');
        loadProduk();
      });
    });

    document.querySelectorAll('.input-upload-row').forEach((input) => {
      input.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const skuId = input.dataset.skuId;
        const skuCode = input.dataset.skuCode;
        try {
          showToast('Mengunggah foto...', 'info');
          const publicUrl = await uploadSkuImage(file, skuCode);
          const { error } = await supabase
            .from('product_skus')
            .update({ image_url: publicUrl })
            .eq('id', skuId);
          if (error) throw error;
          showToast('Foto SKU berhasil diperbarui', 'success');
          loadProduk();
        } catch (err) {
          showToast(err.message || 'Gagal mengunggah foto', 'error');
        }
      });
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat modul produk', 'error');
  }
}

async function uploadSkuImage(file, skuCode) {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Ukuran foto maksimal 5 MB.');
  }
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const safeCode = skuCode.replace(/[^a-zA-Z0-9_-]/g, '');
  const path = `sku/${safeCode}-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
