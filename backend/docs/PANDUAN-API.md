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
| PATCH /suku-cadang/{sukuCadang}/stok | Admin | Jumlah akhir di stok dan nilai yang terakhir dilihat di stok_sebelumnya. 200, data komponen terbaru. 409 jika stok sudah berubah |
| GET /tiket?page=1 | Mahasiswa, Dosen, Admin | Paginasi 20 baris. Array tiket di data. Pelapor hanya melihat tiket sendiri |
| POST /tiket | Mahasiswa, Dosen | id_fasilitas, deskripsi. 201, objek tiket |
| GET /tiket/{tiket} | Pelapor pemilik, Admin | Objek tiket, riwayat, kelengkapan, dan pemakaian |
| POST /tiket/{tiket}/kelengkapan | Admin | pesan. 201 dengan id permintaan |
| PATCH /tiket/{tiket}/kelengkapan/{permintaan} | Pelapor pemilik | jawaban. 200 dengan pesan |
| POST /tiket/{tiket}/verifikasi | Admin | Tanpa body. 200, objek tiket terbaru |
| PATCH /tiket/{tiket}/kondisi-suku-cadang | Admin | kondisi_suku_cadang. 200, objek tiket terbaru |
| POST /tiket/{tiket}/mulai | Admin | Tanpa body. 200, objek tiket terbaru |
| POST /tiket/{tiket}/menunggu-stok | Admin | Opsional id_suku_cadang, jumlah_dibutuhkan, catatan. 200, objek tiket terbaru |
| POST /tiket/{tiket}/lanjutkan | Admin | Tanpa body. 200, objek tiket terbaru |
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


## Kontrak integrasi frontend

Pertahankan cookie sesi, header Accept: application/json, dan token CSRF untuk
aksi POST/PATCH. Pakai respons GET /api/auth/me untuk memilih halaman peran:
mahasiswa/dosen adalah pelapor, admin_sarpras adalah Admin, dan
kepala_bagian_umum adalah Kabag. Data akun dan tiket berasal dari API.

### Laporan dan foto

POST /api/tiket tetap menerima JSON dengan id_fasilitas dan deskripsi.
Alternatifnya, kirim nama_fasilitas, gedung, dan ruangan (kode ruang) untuk
mencocokkan fasilitas yang sudah terdaftar. Lokasi yang belum terdaftar atau
cocok dengan lebih dari satu fasilitas mendapat 422. Gunakan pilihan master
ruangan/fasilitas agar input pasti cocok.

Kategori opsional menerima Elektrikal, Bangunan, Furniture, Internet, atau
Kebersihan. Laporan lama dapat memiliki kategori null.

Untuk mengunggah foto, pakai FormData dan isikan foto[] untuk tiap file.
Browser perlu menetapkan boundary Content-Type secara otomatis. Maksimal
5 gambar JPEG, PNG, atau WebP dan 4 MB per file. Server juga perlu menerima
ukuran request gabungan tersebut. File disimpan pada disk privat local.
Saat deploy, arahkan disk tersebut ke volume persisten.

Daftar dan detail tiket memuat nama_fasilitas, id_ruangan, gedung,
kode_ruangan, nama_ruangan, nama_pelapor, surel_pelapor, peran_pelapor,
dan menunggu_kelengkapan (0/1). Detail memuat array foto dengan id, nama,
mime, ukuran, url serta nama dan satuan suku cadang pada pemakaian.
Akses foto melalui URL dari respons dengan cookie sesi. Foto hanya tersedia
untuk pemilik tiket dan Admin Sarpras.

### Aksi Admin Sarpras

| Endpoint | Body JSON |
|---|---|
| PATCH /api/tiket/{id}/progres | {"progres":60}, bilangan bulat 0–99 saat tiket dikerjakan |
| POST /api/tiket/{id}/tolak | {"alasan_penolakan":"Laporan duplikat"}, sebelum verifikasi |
| POST /api/tiket/{id}/menunggu-stok | {"id_suku_cadang":1,"jumlah_dibutuhkan":2,"catatan":"Menunggu stok"} |
| POST /api/tiket/{id}/lanjutkan | Tanpa body, melanjutkan pekerjaan dari status menunggu_stok_suku_cadang |
| POST /api/tiket/{id}/pemakaian | {"items":[{"id_suku_cadang":1,"jumlah":2,"keterangan":"Ganti lampu"}]} |
| POST /api/tiket/{id}/selesai | {"catatan_penyelesaian":"Lampu sudah diganti","items":[{"id_suku_cadang":1,"jumlah":2}]} |

Jika frontend menyimpan pemakaian sekaligus menyelesaikan, kirim item yang
baru dipakai hanya pada /selesai. Jika sudah tersimpan lewat /pemakaian,
hilangkan items dari /selesai. Persediaan, pemakaian, dan penyelesaian dalam
satu request /selesai diproses dalam satu transaksi. Body kosong pada /selesai
tetap didukung. Progres menjadi 100 setelah tiket selesai.

Gunakan waktu_penolakan untuk label Ditolak dan alasan_penolakan untuk
keterangannya. Nilai status dasar tetap dilaporkan, dikerjakan, atau selesai.
Jika tidak ditolak, periksa menunggu_kelengkapan untuk label Menunggu Kelengkapan,
lalu kondisi_suku_cadang untuk label Menunggu Suku Cadang. Verifikasi dan kondisi
siap pakai tetap diperlukan sebelum memulai pekerjaan.

### Profil dan rekap

PATCH /api/auth/profil menerima {"nama":"Nama Baru"}. PATCH /api/auth/password
menerima password_lama dan password_baru. Respons mengembalikan profil serta
csrf_token terbaru. Password baru minimal 8 karakter dengan huruf besar,
huruf kecil, angka, dan simbol.

GET /api/rekap?bulan=YYYY-MM juga mengembalikan kategori (array kategori dan
jumlah) serta laporan_ditolak. Kategori null bisa ditampilkan sebagai
Tanpa kategori. status_laporan_masuk tetap memakai status dasar untuk
kompatibilitas dengan pengguna kontrak lama.

Jalankan migration 2026_12_12_000001_sesuaikan_data_tiket_dengan_frontend
setelah skema dasar tiket tersedia. File .env dan data produksi tetap lokal.
