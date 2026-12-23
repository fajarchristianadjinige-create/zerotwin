# SIM ZEROTWIN — “Satu Desain, Satu Pembeli”

Aplikasi web manajemen eksklusif **ZEROTWIN** lengkap dengan **katalog publik (`katalog.html`)**, alur penguncian desain otomatis (`Available` → `Reserved` → `Sold`), serta **5 peran akun** khusus (**Owner**, **Admin**, **Desainer**, **Produksi**, dan **Gudang**).

## File Penting
- `katalog.html` — Halaman katalog publik (hanya menampilkan desain `Available` yang sudah diberi harga jual + tombol pesan WhatsApp).
- `login.html` — Halaman masuk (tanpa daftar publik; semua akun didaftarkan oleh **Owner**).
- `index.html` — Aplikasi internal SIM ZEROTWIN sesuai peran akun.
- `js/supabase-config.js` — Sudah terisi URL & Publishable Key Supabase Anda. **Ganti `WHATSAPP_NUMBER`** dengan nomor WhatsApp Business Anda (format `62812...`).

## Langkah Deploy
1. Jalankan `zerotwin_schema_supabase.sql` di **Supabase Dashboard → SQL Editor → Run**.
2. Buat akun pertama (Owner) di **Supabase Dashboard → Authentication → Users → Add User** (centang *Auto Confirm User*).
3. Jadikan akun tersebut `owner` di SQL Editor:
   ```sql
   UPDATE public.profiles SET role = 'owner' WHERE email = 'email-anda@domain.com';
   ```
4. Push folder `zerotwin-web/` ke GitHub dari Acode/Termux, lalu deploy di Vercel (Framework Preset: **Other**).
5. Masuk sebagai **Owner** → buka menu **Pengguna** untuk mendaftarkan akun `admin`, `desainer`, `produksi`, dan `gudang`.
