# SIM ZEROTWIN — Berbasis Tabel 4.4 & 4.5

Sistem Informasi Manajemen berbasis stok & SKU (tanpa *one design one buyer*), lengkap dengan:
- **Dashboard Manajer 3 Lapis (4.5)** dengan indikator lampu lalu lintas (**Hijau / Kuning / Merah**) dan panel rekomendasi aksi.
- **6 Modul SIM (4.4):** Produk & SKU, Persediaan, Pelanggan/CRM, Produksi & QC, Keuangan & Trafik, serta Pengiriman & Komplain.
- **4 Peran Akun (tanpa daftar publik):** `owner`, `admin`, `produksi`, `gudang`.
- **Hak Penuh Owner:** Tambah & hapus transaksi, produk/SKU, batch produksi, pelanggan, mutasi stok, catatan keuangan, dan log CRM.
- **Halaman Pengaturan Website (Owner):** Upload logo website, ubah nama brand, nomor WhatsApp Admin, dan semua template pesan WhatsApp.
- **Katalog Publik (`katalog.html`):** Marketplace berbasis stok SKU + keranjang + checkout QRIS/Transfer otomatis masuk ke Pesanan & redirect ke WhatsApp Admin.

## Cara Deploy
1. Jalankan `zerotwin_sim_44_45_supabase.sql` di Supabase **SQL Editor → Run**.
2. Buat akun pertama di Supabase **Authentication → Users → Add User** (*Auto Confirm User*).
3. Jadikan `owner`: `UPDATE public.profiles SET role = 'owner' WHERE email = 'email-anda@domain.com';`
4. Push folder `zerotwin-sim-web/` ke GitHub dari Acode/Termux, lalu deploy di Vercel (Framework Preset: **Other**).
