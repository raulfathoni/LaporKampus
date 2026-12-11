# Panduan API LaporKampus

Panduan ini menjelaskan cara menghubungkan frontend ke API Laravel LaporKampus.

## URL dan sesi

Gunakan path relatif `/api` untuk frontend satu origin. Jika Vite berjalan di port 5173 dan Laravel di port 8000, atur `server.proxy['/api'] = 'http://localhost:8000'` dan kirim request ke path relatif. Untuk Postman, atur `baseUrl` ke `http://localhost:8000/api`. Jalankan modul dari `routes/web.php` agar middleware sesi dan CSRF aktif.

1. GET /api/auth/csrf mengembalikan `{"token":"..."}` dan memulai sesi.
2. POST /api/auth/login menerima `{"surel":"...","password":"..."}`. Kirim cookie dan header X-CSRF-TOKEN dari langkah pertama. Respons memuat `id`, `nama`, `surel`, `peran`, dan `csrf_token`.
3. Pakai `csrf_token` terbaru dari login atau GET /api/auth/me untuk POST dan PATCH berikutnya. Sertakan cookie sesi. POST /api/auth/logout mengakhiri sesi.
4. Kirim Accept: application/json. Untuk input JSON, tambahkan Content-Type: application/json.

```js
const base = '/api';
let csrfToken;

async function api(path, method = 'GET', body) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;

  const response = await fetch(base + path, {
    method,
    credentials: 'same-origin',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.message ?? 'Permintaan gagal'), {
    status: response.status, errors: data.errors ?? {},
  });
  return data;
}

async function login(surel, password) {
  csrfToken = (await api('/auth/csrf')).token;
  const pengguna = await api('/auth/login', 'POST', { surel, password });
  csrfToken = pengguna.csrf_token;
  return pengguna;
}

async function pulihkanSesi() {
  const pengguna = await api('/auth/me');
  csrfToken = pengguna.csrf_token;
  return pengguna;
}
```

## Endpoint

Semua path di bawah berawalan `/api`. Gunakan ID numerik tiket dari field `id` pada URL. `nomor_tiket` dipakai untuk tampilan.

| Method dan path | Peran | Input dan hasil |
|---|---|---|
| GET /ruangan | Mahasiswa, Dosen, Admin | Array ruangan berisi id, gedung, kode, nama |
| GET /ruangan/{ruangan}/fasilitas | Mahasiswa, Dosen, Admin | Array fasilitas berisi id, id_ruangan, kode, nama |
| GET /suku-cadang | Admin | Array id, kode, nama, satuan, stok |
| GET /tiket?page=1 | Mahasiswa, Dosen, Admin | Paginasi 20 baris. Array tiket di data. Pelapor hanya melihat tiket sendiri |
| POST /tiket | Mahasiswa, Dosen | id_fasilitas, deskripsi. 201, objek tiket |
| GET /tiket/{tiket} | Pelapor pemilik, Admin | Objek tiket, riwayat, kelengkapan, dan pemakaian |
| POST /tiket/{tiket}/kelengkapan | Admin | pesan. 201 dengan id permintaan |
| PATCH /tiket/{tiket}/kelengkapan/{permintaan} | Pelapor pemilik | jawaban. 200 dengan pesan |
| POST /tiket/{tiket}/verifikasi | Admin | Tanpa body. 200, objek tiket terbaru |
| PATCH /tiket/{tiket}/kondisi-suku-cadang | Admin | kondisi_suku_cadang. 200, objek tiket terbaru |
| POST /tiket/{tiket}/mulai | Admin | Tanpa body. 200, objek tiket terbaru |
| POST /tiket/{tiket}/pemakaian | Admin | items, array id_suku_cadang dan jumlah. 201 dengan pemakaian |
| POST /tiket/{tiket}/selesai | Admin | Tanpa body. 200, objek tiket terbaru |
| GET /rekap?bulan=2026-12 | Kepala Bagian Umum | Objek bulan, laporan_masuk, status_laporan_masuk, perbaikan_selesai, fasilitas, dan pemakaian_suku_cadang |

## Form dan status

- Untuk membuat tiket, pilih ruangan → fasilitas → isi deskripsi. Kirim contoh `{"id_fasilitas":1,"deskripsi":"Proyektor tidak menyala"}`.
- Status API adalah `dilaporkan`, `dikerjakan`, dan `selesai`. Kondisi awal suku cadang adalah `belum_dicek`. Setelah verifikasi, Admin dapat mengirim `belum_tersedia`, `tersedia`, atau `tidak_diperlukan`.
- Tampilkan **Menunggu suku cadang** jika status masih `dilaporkan` dan kondisi `belum_tersedia`. Aktifkan **Mulai Perbaikan** hanya jika tiket terverifikasi dan kondisi mendukung. Backend tetap memeriksa aturan ini.
- Kirim pemakaian setelah mulai, misalnya `{"items":[{"id_suku_cadang":1,"jumlah":2}]}`. Gunakan satu baris per jenis pada setiap request. Seluruh request dibatalkan jika stok satu jenis kurang. Setelah berhasil, muat ulang tiket dan stok.
- Timestamp dari MySQL berbentuk `YYYY-MM-DD HH:mm:ss`. Samakan zona waktu database dan aplikasi ke WIB untuk kontrak ini. Bulan rekap memakai `YYYY-MM`.

## Respons dan kesalahan

Respons sukses berupa objek atau array langsung sesuai tabel endpoint. Paginasi memakai objek bawaan Laravel dengan `data`, `current_page`, `last_page`, dan `total`. Error berupa `{"message":"..."}`. Validasi input juga dapat membawa `errors` berupa peta nama field ke array pesan. Untuk item, nama field dapat berbentuk `items.0.jumlah`.

| Status | Tindakan frontend |
|---|---|
| 401 | Minta pengguna login ulang. |
| 403 | Tampilkan informasi akses ditolak. |
| 404 | Tampilkan data tidak ditemukan. |
| 409 | Tampilkan pesan konflik dan muat ulang tiket atau stok. |
| 419 | Ambil token CSRF baru. Periksa sesi sebelum pengguna mengulangi aksi. |
| 422 | Tampilkan pesan pada kolom terkait. Untuk login salah, tampilkan pesan umum dari server. |
| 429 | Tampilkan pesan batas percobaan dan tunggu sebelum mencoba lagi. |

## Postman

Impor `LaporKampus.postman_collection.json`. Isi akun dan ID data uji pada variabel koleksi. Siapkan pengguna dengan hash kata sandi valid terlebih dahulu. Jalankan **Ambil CSRF** dan **Login** setiap ganti akun. Contoh alur normal menggunakan tiket baru dan stok yang cukup. Respons sukses dan penolakan dapat diperiksa pada nama request Postman. Gunakan database uji karena beberapa request membuat tiket atau mengurangi stok.

