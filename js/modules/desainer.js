import { supabase, STORAGE_BUCKET } from '../supabase-config.js';
import { escapeHtml, getStatusBadge, showToast } from '../utils.js';

export async function loadDesainer(currentProfile) {
  const container = document.getElementById('section-desainer');
  if (!supabase) return;

  try {
    const { data, error } = await supabase
      .from('designs')
      .select('id, design_code, design_name, design_type, description, image_url, print_file_url, selling_price, status, created_at')
      .order('created_at', { ascending: false });
    if (error) throw error;

    const designs = data || [];

    container.innerHTML = `
      <div class="mb-5">
        <p class="text-[11px] font-bold uppercase tracking-widest text-blue-600">Ruang Kerja Desainer</p>
        <h2 class="text-2xl font-extrabold text-neutral-950">Upload Desain Eksklusif</h2>
        <p class="text-xs text-zinc-500">Anda cukup mengunggah karya, foto katalog, dan link file siap cetak. Harga jual akan ditetapkan oleh <strong>Owner / Admin</strong> sebelum tayang di katalog publik.</p>
      </div>

      <form id="form-designer-upload" class="bg-white rounded-2xl border border-zinc-200 p-5 mb-6 space-y-3">
        <h3 class="text-sm font-bold text-neutral-950">Tambah Desain Baru</h3>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label class="block text-xs text-zinc-600 mb-1">Kode Unik Desain</label>
            <input name="design_code" required placeholder="ZT-006" class="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs text-zinc-600 mb-1">Nama Desain</label>
            <input name="design_name" required placeholder="Chrome Wave Tee" class="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs text-zinc-600 mb-1">Jenis / Gaya Desain</label>
            <input name="design_type" required placeholder="Streetwear / Minimalis / Tipografi" class="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm" />
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs text-zinc-600 mb-1">Link File Desain Siap Cetak (Canva / Google Drive)</label>
            <input name="print_file_url" type="url" placeholder="https://drive.google.com/..." class="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs text-zinc-600 mb-1">Foto Katalog (JPG/PNG/WebP, maks. 5 MB)</label>
            <input name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif"
              class="w-full text-xs text-zinc-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-zinc-100 file:text-zinc-800 file:font-semibold" />
          </div>
        </div>
        <div>
          <label class="block text-xs text-zinc-600 mb-1">Deskripsi Konsep Karya</label>
          <input name="description" placeholder="Catatan singkat konsep desain untuk pembeli" class="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm" />
        </div>
        <button type="submit" class="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition">
          Upload Desain
        </button>
      </form>

      <div class="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div class="p-4 border-b border-zinc-100"><h3 class="text-sm font-bold text-neutral-950">Daftar Desain (${designs.length})</h3></div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-zinc-50 text-zinc-500">
              <tr>
                <th class="p-3">Preview</th>
                <th class="p-3">Kode &amp; Nama</th>
                <th class="p-3">Jenis</th>
                <th class="p-3">File Cetak</th>
                <th class="p-3">Status</th>
                <th class="p-3 text-right">Harga</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-100">
              ${designs.map((d) => `
                <tr>
                  <td class="p-3">
                    ${d.image_url
                      ? `<img src="${escapeHtml(d.image_url)}" alt="${escapeHtml(d.design_code)}" class="w-11 h-11 rounded-lg object-cover border border-zinc-200" />`
                      : `<div class="w-11 h-11 rounded-lg bg-zinc-100 flex items-center justify-center text-[10px] font-bold text-zinc-400">${escapeHtml(d.design_code)}</div>`}
                  </td>
                  <td class="p-3 font-semibold text-neutral-900">${escapeHtml(d.design_code)}<div class="text-[11px] font-normal text-zinc-500">${escapeHtml(d.design_name)}</div></td>
                  <td class="p-3 text-zinc-600">${escapeHtml(d.design_type)}</td>
                  <td class="p-3">${d.print_file_url ? `<a href="${escapeHtml(d.print_file_url)}" target="_blank" rel="noopener" class="text-blue-600 font-semibold hover:underline">Buka File →</a>` : '<span class="text-zinc-400">-</span>'}</td>
                  <td class="p-3">${getStatusBadge(d.status)}</td>
                  <td class="p-3 text-right">
                    ${Number(d.selling_price) > 0
                      ? `<span class="text-emerald-700 font-semibold">Sudah Ditetapkan</span>`
                      : `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold">Menunggu Harga</span>`}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('form-designer-upload')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const code = fd.get('design_code').trim().toUpperCase();
      const file = fd.get('photo');
      let imageUrl = null;
      try {
        if (file && file.size > 0) {
          if (file.size > 5 * 1024 * 1024) throw new Error('Ukuran foto maksimal 5 MB');
          const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
          const path = `designs/${code.replace(/[^a-zA-Z0-9_-]/g, '')}-${Date.now()}.${ext}`;
          const { error: upErr } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, { upsert: true, contentType: file.type });
          if (upErr) throw upErr;
          imageUrl = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl;
        }
        const { error } = await supabase.from('designs').insert({
          design_code: code,
          design_name: fd.get('design_name').trim(),
          design_type: fd.get('design_type').trim(),
          description: fd.get('description').trim() || null,
          print_file_url: fd.get('print_file_url').trim() || null,
          image_url: imageUrl,
          selling_price: 0, // Ditetapkan oleh Owner / Admin
          estimated_cost: 0,
          status: 'available',
          created_by: currentProfile?.id || null,
        });
        if (error) throw error;
        showToast('Desain berhasil diunggah! Menunggu penetapan harga Owner/Admin.', 'success');
        loadDesainer(currentProfile);
      } catch (err) {
        showToast(err.message || 'Gagal mengunggah desain', 'error');
      }
    });
  } catch (err) {
    showToast(err.message || 'Gagal memuat halaman desainer', 'error');
  }
}
