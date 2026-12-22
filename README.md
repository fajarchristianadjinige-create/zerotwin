# SIM ZEWOTWIN & Dashboard KPI (Siap Deploy)

Proyek ini sudah terhubung ke proyek Supabase Anda (`https://mtmnnzrvzqqyzebdctvz.supabase.co`) menggunakan **Publishable Key** (`sb_publishable_...`) dan bucket Storage **`product-images`**.

## Struktur Folder
- `index.html` — Dashboard 7 KPI + 6 Modul SIM (responsif HP & desktop)
- `login.html` — Halaman Masuk & Daftar akun (Supabase Auth)
- `vercel.json` — Konfigurasi hosting statis Vercel
- `css/style.css` — Gaya tambahan ringan
- `js/supabase-config.js` — Konfigurasi Supabase (sudah terisi URL & Publishable Key)
- `js/dashboard.js` — 7 KPI + grafik Chart.js (`v_kpi_summary` & `v_kpi_sales_per_sku`)
- `js/modules/` — `produk.js`, `stok.js`, `crm.js`, `produksi.js`, `pengiriman.js`, `keuangan.js`

## Langkah Menjadikan Website Live

1. **Pastikan SQL Sudah Dijalankan di Supabase**
   - Jalankan `supabase_schema_sim.sql` di Supabase Dashboard → **SQL Editor**.
   - Jalankan `supabase_storage_product_images.sql` untuk bucket `product-images`.

2. **Push Folder Ini ke GitHub (dari Acode / Termux)**
   ```bash
   git init
   git add .
   git commit -m "SIM ZEWOTWIN dashboard & 6 modul siap pakai"
   git branch -M main
   git remote add origin https://github.com/USERNAME/NAMA-REPO.git
   git push -u origin main
   ```

3. **Deploy ke Vercel**
   - Buka https://vercel.com → **Add New Project** → pilih repo GitHub Anda.
   - Framework Preset: **Other** (HTML + JS statis, tanpa build command).
   - Klik **Deploy**.

4. **Daftar Akun Pertama & Jadikan `owner`**
   - Buka URL Vercel Anda → klik tab **Daftar** di halaman login → buat akun.
   - Di **Supabase SQL Editor**, jalankan:
     ```sql
     UPDATE public.profiles SET role = 'owner' WHERE email = 'email-anda@domain.com';
     ```
   - Muat ulang aplikasi: Anda akan langsung bisa mengelola semua modul termasuk upload foto SKU dan Keuangan.
