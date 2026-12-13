# Backend LaporKampus

API Laravel 12 untuk pelaporan kerusakan fasilitas kampus, penanganan tiket oleh Admin Sarpras, dan rekap Kepala Bagian Umum. API memakai autentikasi sesi Laravel dan database MySQL atau TiDB Cloud.

## Menjalankan backend

1. Dari folder yang berisi `artisan`, jalankan `composer install`.
2. Untuk instalasi baru, salin `.env.example` menjadi `.env`, lalu jalankan `php artisan key:generate`. Isi koneksi database di `.env`. Untuk endpoint publik TiDB, gunakan username lengkap dengan prefix dan atur `MYSQL_ATTR_SSL_CA` ke path absolut sertifikat [certs/isrgrootx1.pem](certs/isrgrootx1.pem). Contoh di Windows: `MYSQL_ATTR_SSL_CA="C:/proyek/laporkampus/backend/certs/isrgrootx1.pem"`.
3. Pada database **baru dan kosong**, impor [schema.sql](Database%20sql/schema.sql). [sample_records.sql](Database%20sql/sample_records.sql) opsional untuk data dummy. Impor data dummy setelah skema dasar dan sebelum migration tambahan. Akun dummy memakai `hash_dummy`, sehingga perlu password uji yang di-hash dengan Laravel sebelum dapat dipakai login.
4. Jalankan `php artisan migrate`. Untuk database yang sudah berisi tabel aplikasi, cek `php artisan migrate:status` dan jalankan migration yang masih tertunda.
5. Jalankan `php artisan route:list --path=api` untuk memeriksa rute dan `php artisan serve` untuk memulai server pengembangan.

`.env` dan dump database yang berisi data akun atau transaksi disimpan di luar commit. Gunakan `SESSION_DRIVER=file` bila database tidak memiliki tabel sesi.

## Menghubungkan frontend

Baca [Panduan API](docs/PANDUAN-API.md) dan gunakan [koleksi Postman](docs/LaporKampus.postman_collection.json) untuk mencoba endpoint. Frontend dapat memakai URL relatif `/api` melalui proxy Vite saat pengembangan. Kirim cookie sesi Laravel dan token CSRF pada request yang mengubah data.

Alur inti meliputi pembuatan tiket, permintaan kelengkapan, verifikasi, penanganan perbaikan, pemakaian suku cadang, penyelesaian, serta rekap bulanan. Lihat panduan untuk unggah foto, penolakan, progres, dan profil.
