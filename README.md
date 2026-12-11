# Implementasi Backend LaporKampus

Modul Laravel 12 menggunakan nama tabel dari Database Kasus 1/schema.sql. API ini menggunakan autentikasi sesi Laravel untuk frontend dengan origin yang sama.

## Integrasi lokal

1. Salin app/, database/migrations/, dan routes/ ke proyek Laravel 12.
2. Impor schema.sql ke database MySQL kosong. Atur koneksi MySQL di .env dan samakan zona waktu aplikasi serta database. Jalankan php artisan migrate untuk menambah kondisi_suku_cadang. Data contoh dari sample_records.sql bersifat opsional dan harus diimpor sebelum migration tambahan jika INSERT tanpa daftar kolom digunakan.
3. Atur provider Eloquent pada config/auth.php ke App\Models\Pengguna. Login sesi tersedia melalui POST /api/auth/login. Buat hash kata sandi sungguhan dengan Hash::make untuk akun uji. Untuk instalasi tanpa tabel sessions, gunakan SESSION_DRIVER=file.
4. Tambahkan require __DIR__.'/laporkampus.php'; ke routes/web.php. Untuk request melalui browser, kirim Accept: application/json, cookie sesi, dan token CSRF pada request perubahan data.
5. Cek registrasi dengan php artisan route:list --path=api.

## Alur utama

1. Mahasiswa atau dosen membuat tiket lewat POST /api/tiket dengan id_fasilitas dan deskripsi. GET /api/tiket menampilkan tiket miliknya.
2. Admin memverifikasi lewat POST /api/tiket/{id}/verifikasi. Bila perlu kelengkapan, kirim pesan lewat POST /api/tiket/{id}/kelengkapan. Pelapor menjawab lewat PATCH /api/tiket/{id}/kelengkapan/{permintaan} dengan jawaban.
3. Admin menyimpan kondisi lewat PATCH /api/tiket/{id}/kondisi-suku-cadang. Nilai yang diterima ialah belum_tersedia, tersedia, dan tidak_diperlukan. Koordinasi gudang dilakukan di luar sistem.
4. POST /api/tiket/{id}/mulai menerima tiket terverifikasi dengan kondisi tersedia atau tidak_diperlukan. Backend mengubah status menjadi dikerjakan dan mencatat riwayat.
5. POST /api/tiket/{id}/pemakaian menerima payload {"items":[{"id_suku_cadang":1,"jumlah":2}]}. Semua item disimpan dan stok dikurangi dalam satu transaksi. Jika satu item kekurangan stok, seluruh perubahan dibatalkan.
6. POST /api/tiket/{id}/selesai menutup pekerjaan. Kepala Bagian Umum melihat rekap lewat GET /api/rekap?bulan=2026-12.

## Cakupan

Modul menyediakan API transaksi inti dan rekap. Login sesi dan pencarian data master untuk form tersedia. CRUD data master dan tampilan frontend perlu dihubungkan pada aplikasi Laravel utama. Skema desain lama memuat tabel rencana kebutuhan. API ini memakai konfirmasi manual Admin pada tiket dan mencatat jumlah saat pemakaian aktual.


## Integrasi frontend

Baca [Panduan API](docs/PANDUAN-API.md) dan impor koleksi Postman di folder docs.

