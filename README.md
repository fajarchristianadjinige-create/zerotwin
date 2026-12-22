# SIM ZEWOTWIN — Dashboard KPI & 6 Modul SIM

Proyek ini sudah terhubung ke Supabase Anda (`https://mtmnnzrvzqqyzebdctvz.supabase.co`) menggunakan **Publishable Key** (`sb_publishable_...`) dan bucket Storage **`product-images`**.

## Fitur Keamanan & Perubahan Terbaru
- **Tidak ada fitur daftar publik di `login.html`:** hanya halaman **Masuk**.
- **Menu Pengguna (khusus `owner`):** owner dapat mendaftarkan akun baru (`staff` / `admin` / `owner`) dan mengubah peran pengguna langsung dari aplikasi tanpa ter-logout.
- **Hapus Produk & Hapus SKU:** tersedia di modul **Produk & SKU** dengan peringatan otomatis jika produk/SKU sudah dipakai di pesanan atau batch produksi.

## Langkah Deploy Cepat
1. Pastikan `supabase_schema_sim.sql` dan `supabase_storage_product_images.sql` sudah dijalankan di Supabase SQL Editor.
2. Buat akun pertama (Owner) lewat **Supabase Dashboard → Authentication → Users → Add User** (centang *Auto Confirm User*).
3. Ubah peran akun pertama menjadi `owner` di SQL Editor:
   ```sql
   UPDATE public.profiles SET role = 'owner' WHERE email = 'email-anda@domain.com';
   ```
4. Push folder `sim-zewotwin/` ke GitHub dari Acode/Termux, lalu deploy di Vercel dengan Framework Preset **Other**.
