# LaporKampus

Aplikasi pelaporan kerusakan fasilitas kampus dengan frontend React, backend Laravel, dan database TiDB atau MySQL.

- [`backend/`](backend/) berisi Laravel, migration, skema SQL, dan dokumentasi API.
- [`frontend/`](frontend/) berisi React, konfigurasi Vite, aset, dan referensi desain.

## Menjalankan secara lokal

1. Ikuti [panduan backend](backend/README.md) untuk menyiapkan `backend/.env`, dependensi PHP, dan database. Jalankan `php artisan serve` dari folder `backend/`.
2. Di terminal kedua, masuk ke folder `frontend/`, lalu jalankan `npm ci` dan `npm run dev`.
3. Buka [http://127.0.0.1:5173](http://127.0.0.1:5173). Vite meneruskan request `/api` ke Laravel di port `8000`.

Lihat [panduan API](backend/docs/PANDUAN-API.md) dan [koleksi Postman](backend/docs/LaporKampus.postman_collection.json) untuk pengujian.

Saat Laravel berjalan, buka [Swagger UI](http://127.0.0.1:8000/docs) untuk membaca dan mencoba endpoint. Spesifikasi OpenAPI tersedia di /docs/openapi.json. Gunakan operasi Masuk ke akun untuk memulai sesi pengujian. Swagger UI mengelola token CSRF untuk request POST dan PATCH di browser.
