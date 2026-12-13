# Laporan Pengujian Sistem LaporKampus

**Tanggal Pengujian:** 13 Desember 2026  
**Lingkungan Pengujian:**  
- **Backend:** Laravel 12 (`PHP 8.6.0`, `PHPUnit 11.5.58`), database uji terisolasi **SQLite `:memory:`** + `Storage::fake('local')` (tidak mengubah data MySQL/production yang sudah ada).  
- **Frontend:** React 19 + TypeScript 6 + Vite 8.4.2 (`tsc -b && vite build`, ESLint `eslint .`).  
- **Catatan Keamanan Data:** Tidak ada perintah migrasi, seeding, atau mutasi yang dijalankan terhadap database MySQL lokal/production. Seluruh pengujian eksekusi menggunakan akun uji terisolasi di dalam SQLite `:memory:`.

---

## Ringkasan Eksekutif

| Jenis Pengujian | Ruang Lingkup | Hasil Terukur |
|---|---|---|
| **Black Box Testing (Backend API)** | 4 file Feature Test (14 skenario end-to-end, 182 assertions) mencakup Auth, Profil, Data Master, Tiket, Kelengkapan, Verifikasi, Suku Cadang, Menunggu Stok, Lanjutkan, Selesai, dan Rekap | **14/14 Test Lulus** (`182 assertions`, `0 failures`, `1 PHP 8.6 vendor deprecation warning`) |
| **Black Box Testing (Frontend Build & Static Check)** | Kompilasi TypeScript, bundle Vite, dan linting React/Hooks | **`tsc -b && vite build` Lulus**, **`eslint .` Lulus (0 error, 0 warning)** |
| **Black Box Testing (Browser UI Interaktif)** | Interaksi browser langsung terhadap Vite + Laravel + MySQL live | **Belum dieksekusi di browser live** (menunggu konfirmasi & konfigurasi server/database lokal agar tidak mengubah data yang ada) |
| **White Box Testing (Statement Coverage Backend)** | Diukur langsung dengan `phpdbg` oplog pada seluruh controller & model utama (pasca-perbaikan bug) | **249 / 249 executable lines (100.00%)** |
| **White Box Testing (Branch Coverage Backend)** | Analisis seluruh percabangan (`if`, `abort_if`, `abort_unless`, `try/catch`, ternary/null-coalescing) pasca-perbaikan bug | **123 / 160 branches (76.88%)** |
| **Temuan Bug / Cacat Kode** | Analisis statis & hasil uji pada source code | **Bug #1–#8 telah diperbaiki dan diverifikasi ulang** (Bug #10 merupakan notice vendor PHP 8.6) |

---

# Bagian A: Black Box Testing

## A.1 Identifikasi Seluruh Fitur Berdasarkan Source Code

Berdasarkan penelusuran [routes/laporkampus.php](file:///Users/annishacaa/Documents/LaporKampus/routes/laporkampus.php), seluruh controller di `app/Http/Controllers/`, dan antarmuka di [App.tsx](file:///Users/annishacaa/Documents/LaporKampus/frontend/src/App.tsx) serta [ProfilePage.tsx](file:///Users/annishacaa/Documents/LaporKampus/frontend/src/components/common/ProfilePage.tsx), fitur sistem LaporKampus terdiri dari:

1. **Autentikasi & Sesi (`SesiController`, `Login`, `AppContext`)**
   - Pengambilan token CSRF (`GET /api/auth/csrf`).
   - Login dengan validasi email & password (`POST /api/auth/login`), redirect berbasis peran (`pelapor`, `admin`, `kabag`).
   - Pemulihan sesi (`GET /api/auth/me`) dan Logout (`POST /api/auth/logout`).
2. **Profil Pengguna (`SesiController`, `ProfilePage`)**
   - Tampilan dua kartu identitas & informasi akun untuk Mahasiswa, Dosen, Admin Sarpras, dan Kepala Bagian Umum.
   - Ubah nama lengkap (`PATCH /api/auth/profil`).
   - Ubah password dengan validasi password lama & kompleksitas password baru (`PATCH /api/auth/password`).
3. **Data Master (`DataMasterController`)**
   - Daftar ruangan (`GET /api/ruangan`) untuk Mahasiswa, Dosen, dan Admin Sarpras.
   - Daftar fasilitas per ruangan (`GET /api/ruangan/{ruangan}/fasilitas`).
   - Daftar suku cadang & stok (`GET /api/suku-cadang`) khusus Admin Sarpras.
4. **Pelaporan Kerusakan oleh Pelapor (`TiketController::index`, `store`, `show`, `foto`)**
   - Pembuatan laporan dengan pilihan ruangan, fasilitas, kategori opsional, deskripsi, serta maksimal 5 foto bukti (`.jpg/.jpeg/.png/.webp`, maks 4 MB).
   - Isolasi daftar laporan (Pelapor hanya melihat laporan miliknya; Admin melihat semua laporan).
   - Preview foto bukti secara privat (hanya pemilik tiket & Admin Sarpras).
5. **Kelengkapan Informasi, Verifikasi & Penolakan (`TiketController::mintaKelengkapan`, `jawab`, `verifikasi`, `tolak`)**
   - Admin meminta pelengkapan informasi (`Menunggu Kelengkapan`), Pelapor mengirim jawaban.
   - Admin memverifikasi laporan atau menolak laporan disertai alasan penolakan (`Ditolak`).
6. **Pemeriksaan Suku Cadang Pra-Perbaikan (`TiketController::kondisi`, `mulai`)**
   - Admin menetapkan kondisi `tersedia`, `tidak_diperlukan`, atau `belum_tersedia` (`Ditunda / Menunggu Suku Cadang`).
   - Tombol `Mulai Perbaikan` mengubah status ke `Dikerjakan`.
7. **Pengelolaan Perbaikan, Menunggu Stok Suku Cadang & Penyelesaian (`TiketController::progres`, `pemakaian`, `menungguStok`, `lanjutkan`, `selesai`)**
   - Pembaruan progres pekerjaan (`0–99%`).
   - Pengecekan stok suku cadang otomatis, penonaktifan pencatatan jika stok `0`/kurang, pengurangan stok atomik tanpa negatif.
   - Penundaan pekerjaan ke `Menunggu Stok Suku Cadang` melalui modal konfirmasi beserta penyimpanan catatan & snapshot stok di `riwayat_status_tiket`.
   - Melanjutkan pekerjaan (`lanjutkan`) setelah stok mencukupi tanpa menghapus riwayat penundaan.
   - Penyelesaian pekerjaan (`selesai`, progres menjadi `100%`).
8. **Dashboard & Rekapitulasi (`RekapController`, `PelaporDashboard`, `AdminDashboard`, `KabagDashboard`, `RecapDamage`, `RecapRepair`)**
   - Ringkasan statistik, grafik status, daftar pekerjaan aktif/menunggu stok, dan rekap bulanan Kepala Bagian Umum (`GET /api/rekap?bulan=YYYY-MM`).

## A.2 Akun dan Data Pengujian

Seluruh pengujian eksekusi menggunakan akun uji terisolasi pada SQLite `:memory:` (`WithLaporKampusSchema`):

| Peran Sistem | Surel Uji | Password Uji |
|---|---|---|
| Mahasiswa (`mahasiswa`) | `mahasiswa.uji@laporkampus.ac.id` | `PassUji123!` |
| Dosen (`dosen`) | `dosen.uji@laporkampus.ac.id` | `PassUji123!` |
| Admin Sarpras (`admin_sarpras`) | `admin.uji@laporkampus.ac.id` | `PassUji123!` |
| Kepala Bagian Umum (`kepala_bagian_umum`) | `kabag.uji@laporkampus.ac.id` | `PassUji123!` |

Data master uji: 2 ruangan (`Gedung A - A101`, `Gedung B - B201`), 2 fasilitas (`Proyektor`, `AC Ruang`), dan 2 suku cadang (`Lampu Proyektor` stok awal 5 unit, `Kabel HDMI` stok awal 0 unit).

## A.3 Daftar Test Case & Hasil Aktual

> **Keterangan Metode Eksekusi:**  
> - Kasus `TC-BB-01` s.d. `TC-BB-27` dieksekusi langsung melalui PHPUnit Feature Tests terhadap router & controller Laravel (tanpa mocking logika bisnis controller).  
> - Kasus `TC-BB-28` s.d. `TC-BB-30` diverifikasi melalui static build & linter (`tsc -b && vite build`, `eslint .`); eksekusi interaktif pada browser live terhadap server MySQL lokal belum dijalankan agar tidak memodifikasi data sebelum ada konfirmasi pengguna.

| ID | Fitur | Input | Langkah Pengujian | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|
| `TC-BB-01` | CSRF Token | Request `GET /api/auth/csrf` | Panggil endpoint CSRF tanpa autentikasi | HTTP 200, JSON berisi `token`, header `Cache-Control` mengandung `no-store` | HTTP 200, JSON memiliki `token`, header `Cache-Control` berisi `no-store` (`AuthAndProfileTest`) | **Lulus** |
| `TC-BB-02` | Proteksi Guest | `GET /api/auth/me`, `PATCH /api/auth/profil`, `GET /api/tiket` tanpa login | Kirim request tanpa sesi login | HTTP 401 Unauthorized | Ketiga endpoint mengembalikan HTTP 401 (`AuthAndProfileTest`) | **Lulus** |
| `TC-BB-03` | Validasi Login | `surel: "bukan-email"`, `password: ""` | `POST /api/auth/login` | HTTP 422 dengan validation errors pada `surel` dan `password` | HTTP 422 dengan error pada `surel` dan `password` (`AuthAndProfileTest`) | **Lulus** |
| `TC-BB-04` | Login Kredensial Salah | `surel` valid, `password: "Salah123!"` | `POST /api/auth/login` | HTTP 422 ditolak | HTTP 422 (`AuthAndProfileTest`) | **Lulus** |
| `TC-BB-05` | Login Valid | `mahasiswa.uji@laporkampus.ac.id` + `PassUji123!` | `POST /api/auth/login` | HTTP 200, mengembalikan `id`, `nama`, `surel`, `peran`, `csrf_token` | HTTP 200, seluruh field sesuai dan `peran: "mahasiswa"` (`AuthAndProfileTest`) | **Lulus** |
| `TC-BB-06` | Profil & Ubah Nama | `nama: ""` lalu `nama: "Mahasiswa Baru"` | `GET /api/auth/me` & `PATCH /api/auth/profil` sebagai Mahasiswa | Nama kosong ditolak 422; nama valid 200 dan tersimpan di DB | Nama kosong 422; nama valid 200 dan `pengguna.nama` terbarui di DB (`AuthAndProfileTest`) | **Lulus** |
| `TC-BB-07` | Validasi & Ubah Password | Password lemah (`lemah123`), lama salah, sama dengan lama, lalu valid (`BaruKuat123!`) | `PATCH /api/auth/password`, `POST /api/auth/logout`, lalu login ulang dengan password baru | 3 kasus invalid ditolak 422; kasus valid 200, logout 200, login ulang password baru 200 | Seluruh 3 validasi ditolak 422; ubah password 200, logout 200, login ulang berhasil 200 (`AuthAndProfileTest`) | **Lulus** |
| `TC-BB-08` | Hak Akses Ruangan & Fasilitas | Request `GET /api/ruangan` & `/api/ruangan/{id}/fasilitas` oleh Mahasiswa, Dosen, Admin, Kabag + ID tidak ada | Uji setiap peran dan ID ruangan `99999` | Mahasiswa/Dosen/Admin 200; Kabag 403; ID tidak ada 404 | Mahasiswa/Dosen/Admin 200; Kabag 403; ID `99999` mengembalikan 404 (`DataMasterAndRekapTest`) | **Lulus** |
| `TC-BB-09` | Hak Akses Suku Cadang | `GET /api/suku-cadang` oleh Admin, Mahasiswa, Kabag | Panggil endpoint untuk tiap peran | Admin 200 (2 item); Mahasiswa & Kabag 403 | Admin 200 (2 item); Mahasiswa & Kabag 403 (`DataMasterAndRekapTest`) | **Lulus** |
| `TC-BB-10` | Otorisasi & Validasi Rekap Kabag | `GET /api/rekap` oleh Admin, Mahasiswa, Kabag dengan format `bulan` salah dan benar (`2026-12`) | Uji hak akses, format `2026/12`, kosong, dan `2026-12` | Non-Kabag 403; format salah 422; Kabag `2026-12` 200 dengan agregat akurat | Non-Kabag 403; format invalid 422; Kabag 200 (`laporan_masuk: 2`, `perbaikan_selesai: 1`, `laporan_ditolak: 1`, `pemakaian_suku_cadang.0.jumlah: 2`) (`DataMasterAndRekapTest`) | **Lulus** |
| `TC-BB-11` | Hak Akses Pembuatan Tiket | `POST /api/tiket` oleh Admin & Kabag | Kirim payload tiket valid sebagai Admin & Kabag | HTTP 403 Forbidden | Admin 403 & Kabag 403 (`TiketWorkflowTest`) | **Lulus** |
| `TC-BB-12` | Validasi Input Tiket & Fasilitas | `kategori: "KategoriSalah"`, `deskripsi: ""`, atau `nama_fasilitas: "Tidak Ada"` | `POST /api/tiket` sebagai Mahasiswa | HTTP 422 dengan error pada field terkait | HTTP 422 untuk `kategori`, `deskripsi`, dan `nama_fasilitas` (`TiketWorkflowTest`) | **Lulus** |
| `TC-BB-13` | Buat Tiket + Upload Foto & Isolasi Daftar | `id_fasilitas`, `kategori: "Elektrikal"`, `foto[]` PNG; tiket kedua via `nama_fasilitas` oleh Dosen | `POST /api/tiket` lalu `GET /api/tiket` oleh semua peran | Tiket 201 (`dilaporkan`), Pelapor melihat tiket sendiri (total 1), Admin melihat semua (total 2), Kabag 403 | Mahasiswa total 1, Dosen total 1, Admin total 2, Kabag 403 (`TiketWorkflowTest`) | **Lulus** |
| `TC-BB-14` | Privasi Detail & Foto Tiket | `GET /api/tiket/{id}` & `/foto/{foto}` oleh Pemilik, Pelapor lain (Dosen), Admin, dan ID `99999` | Uji akses lintas pemilik | Pemilik & Admin 200; Dosen 403; ID `99999` 404 | Pemilik & Admin 200; Dosen 403 untuk detail dan foto; ID `99999` 404 (`TiketWorkflowTest`) | **Lulus** |
| `TC-BB-15` | Permintaan & Jawaban Kelengkapan | Admin minta kelengkapan, minta ganda, verifikasi saat terbuka; Dosen coba jawab; Mahasiswa jawab lalu jawab ulang | Jalankan alur `/kelengkapan` & `/kelengkapan/{id}` | Permintaan 201; ganda/verif terbuka 409; non-pemilik 403; jawab 200; jawab ulang 409 | Seluruh status (201, 409, 403, 200, 409) sesuai (`TiketWorkflowTest`) | **Lulus** |
| `TC-BB-16` | Penolakan Tiket | Alasan kosong `""`; alasan valid sebelum verifikasi; lalu coba verifikasi | `POST /tolak` & `POST /verifikasi` | Kosong 422; tolak valid 200; verifikasi sesudah tolak 409 | Kosong 422; tolak 200 dengan alasan tersimpan; verifikasi ulang 409 (`TiketWorkflowTest`) | **Lulus** |
| `TC-BB-17` | Verifikasi & Larangan Tolak Sesudah Verifikasi | `POST /verifikasi` lalu ulang `POST /verifikasi` & `POST /tolak` | Uji transisi verifikasi | Verifikasi pertama 200; verifikasi ulang 409; tolak sesudah verif 409 | Verifikasi 200; verifikasi ulang 409; tolak sesudah verif 409 (`TiketWorkflowTest`) | **Lulus** |
| `TC-BB-18` | Kondisi Suku Cadang & Mulai Perbaikan | Mulai sebelum verif; set `belum_tersedia` lalu mulai; set `tersedia` lalu mulai | `PATCH /kondisi-suku-cadang` & `POST /mulai` | Mulai sebelum verif/saat `belum_tersedia` 409; setelah `tersedia` 200 (`dikerjakan`) | Seluruh transisi sesuai (`TiketWorkflowTest`) | **Lulus** |
| `TC-BB-19` | Validasi Progres Perbaikan | `progres: 100` lalu `progres: 65` saat `dikerjakan` | `PATCH /api/tiket/{id}/progres` | `100` ditolak 422; `65` diterima 200 | `100` HTTP 422; `65` HTTP 200 (`progres: 65`) (`TiketWorkflowTest`) | **Lulus** |
| `TC-BB-20` | Pemakaian Suku Cadang Stok Habis / Kurang | `Kabel HDMI` (stok 0, jumlah 1) & `Lampu Proyektor` (stok 2, jumlah 5) | `POST /api/tiket/{id}/pemakaian` | HTTP 409, stok tidak berkurang & tidak menjadi negatif | HTTP 409 untuk kedua kasus; stok tetap `0` & `2`, baris pemakaian `0` (`MenungguStokSukuCadangTest`) | **Lulus** |
| `TC-BB-21` | Otorisasi Menunggu Stok & Lanjutkan | Pelapor memanggil `/menunggu-stok` dan `/lanjutkan` | `POST` oleh akun `mahasiswa` | HTTP 403 Forbidden | HTTP 403 untuk kedua endpoint (`MenungguStokSukuCadangTest`) | **Lulus** |
| `TC-BB-22` | Ubah Status ke Menunggu Stok + Simpan Riwayat DB | `id_suku_cadang` (stok 2), `jumlah_dibutuhkan: 4`, `catatan: "Butuh 2 unit tambahan"` | `POST /api/tiket/{id}/menunggu-stok` lalu `GET /api/tiket/{id}` | Tiket menjadi `menunggu_stok_suku_cadang`, catatan, nama suku cadang, jumlah, stok saat penundaan, ID/nama admin & waktu tersimpan di `riwayat_status_tiket` | HTTP 200; DB `riwayat_status_tiket` & JSON `GET /api/tiket/{id}` memuat lengkap `catatan`, `nama_suku_cadang`, `jumlah_dibutuhkan: 4`, `stok_saat_penundaan: 2`, `nama_admin: "Admin Sarpras Uji"`, `waktu_dibuat` (`MenungguStokSukuCadangTest`) | **Lulus** |
| `TC-BB-23` | Larangan Pemakaian/Selesai Saat Menunggu Stok | Kirim `/pemakaian` & `/selesai` saat tiket berstatus `menunggu_stok_suku_cadang` | Uji guard status | HTTP 409 Conflict | Kedua aksi ditolak HTTP 409 (`MenungguStokSukuCadangTest`) | **Lulus** |
| `TC-BB-24` | Melanjutkan Pekerjaan & Persistensi Riwayat | Panggil `/lanjutkan` saat stok masih 2 (< 4), lalu tambah stok menjadi 5 dan panggil `/lanjutkan` lagi | `POST /api/tiket/{id}/lanjutkan` lalu `GET /api/tiket/{id}` | Ditolak 409 saat stok kurang; 200 (`dikerjakan`) saat stok cukup; riwayat penundaan tetap tersimpan | 409 saat stok 2; 200 (`dikerjakan`) saat stok 5; catatan penundaan & `stok_saat_penundaan: 2` tetap ada di `riwayat` (`MenungguStokSukuCadangTest`) | **Lulus** |
| `TC-BB-25` | Pemakaian Valid & Pengurangan Stok | Pakai 4 unit `Lampu Proyektor` dari stok 5 | `POST /api/tiket/{id}/pemakaian` | HTTP 201, stok tersisa menjadi 1 | HTTP 201, stok berkurang tepat menjadi `1` (`MenungguStokSukuCadangTest`) | **Lulus** |
| `TC-BB-26` | Penyelesaian Pekerjaan + Pemakaian Bundling | `POST /selesai` dengan `catatan_penyelesaian` dan `items` (2 unit dari stok 5) | `POST /api/tiket/{id}/selesai` | HTTP 200, `status: "selesai"`, `progres: 100`, stok berkurang menjadi 3 | HTTP 200, `status: "selesai"`, `progres: 100`, stok menjadi `3` (`TiketWorkflowTest`) | **Lulus** |
| `TC-BB-27` | Konsistensi Riwayat Setelah Selesai | Cek `GET /api/tiket/{id}` setelah `menunggu-stok -> lanjutkan -> selesai` | Baca ulang detail tiket | Urutan riwayat `['menunggu_stok_suku_cadang', 'dikerjakan', 'selesai']` utuh | 3 entri riwayat utuh sesuai urutan beserta catatan penundaan (`MenungguStokSukuCadangTest`) | **Lulus** |
| `TC-BB-28` | TypeScript & Build Production Frontend | Seluruh kode `frontend/src/` | Jalankan `npm --prefix frontend run build` (`tsc -b && vite build`) | Kompilasi TS dan bundling Vite selesai tanpa error | Lulus: `tsc -b` bersih, Vite menghasilkan bundle `dist/` dalam 418ms | **Lulus** |
| `TC-BB-29` | ESLint & React Compiler Check | Seluruh kode `frontend/src/` | Jalankan `npm --prefix frontend run lint` (`eslint .`) | 0 error, 0 warning | Lulus: 0 error, 0 warning | **Lulus** |
| `TC-BB-30` | Uji Interaksi UI Browser Live (Login Tagline, Profil 4 Role, Modal Stok) | Interaksi klik & form di browser terhadap backend MySQL | Buka browser ke URL aplikasi & uji tiap halaman | Seluruh UI & API live berjalan lancar | **Belum dijalankan** (membutuhkan konfirmasi user untuk akses DB MySQL lokal/server live agar data tidak berubah) | **Tertunda (Konfirmasi)** |

---

# Bagian B: White Box Testing

## B.1 Analisis Struktur Kode

### Backend (`app/`, `routes/`)
- **[routes/laporkampus.php](file:///Users/annishacaa/Documents/LaporKampus/routes/laporkampus.php)**: 17 endpoint API di bawah prefix `/api`, dibagi menjadi rute publik (`/auth/csrf`, `/auth/login` dengan `throttle:10,1`) dan grup `middleware('auth')` untuk profil, data master, rekap, dan siklus tiket.
- **[SesiController.php](file:///Users/annishacaa/Documents/LaporKampus/app/Http/Controllers/SesiController.php)** (88 baris): 6 metode (`csrf`, `login`, `profil`, `ubahNama`, `ubahPassword`, `logout`) menggunakan session guard + `DB::transaction` + `lockForUpdate()` saat ubah password.
- **[DataMasterController.php](file:///Users/annishacaa/Documents/LaporKampus/app/Http/Controllers/DataMasterController.php)** (38 baris): 3 endpoint read-only (`ruangan`, `fasilitas`, `sukuCadang`) + helper otorisasi `bolehMelihatLokasi()`.
- **[RekapController.php](file:///Users/annishacaa/Documents/LaporKampus/app/Http/Controllers/RekapController.php)** (63 baris): Invokable controller agregasi bulanan (`laporan_masuk`, `status_laporan_masuk`, `perbaikan_selesai`, `fasilitas`, `kategori`, `laporan_ditolak`, `pemakaian_suku_cadang`).
- **[TiketController.php](file:///Users/annishacaa/Documents/LaporKampus/app/Http/Controllers/TiketController.php)** (475 baris): 14 metode publik (`index`, `store`, `show`, `foto`, `mintaKelengkapan`, `jawab`, `verifikasi`, `kondisi`, `mulai`, `menungguStok`, `lanjutkan`, `pemakaian`, `tolak`, `progres`, `selesai` — 15 endpoint publik total termasuk `foto`) dan 9 helper privat (`tampilanTiket`, `cariFasilitas`, `bolehMelihat`, `validasiPemakaian`, `sedangDikerjakan`, `simpanPemakaian`, `ubah`, `tiket`, `adaPermintaanTerbuka`, `siapDiperiksa`, `riwayat`, `pelapor`, `admin`).
- **[Pengguna.php](file:///Users/annishacaa/Documents/LaporKampus/app/Models/Pengguna.php)** (22 baris): Model autentikasi dengan tabel `pengguna`, `$casts['kata_sandi' => 'hashed']`, dan override `getAuthPasswordName()`.

### Frontend (`frontend/src/`)
- **[AppContext.tsx](file:///Users/annishacaa/Documents/LaporKampus/frontend/src/contexts/AppContext.tsx)**: State global untuk sesi user, daftar tiket terpaginasi (`loadAllTickets`), pemetaan status (`mapTiketStatus`, `mapRiwayatStatus`), dan penanganan error HTTP terpusat (`handleApiError` untuk 401/403/404/409/419/422/429).
- **[App.tsx](file:///Users/annishacaa/Documents/LaporKampus/frontend/src/App.tsx)**: Routing berbasis peran (`Protected`), halaman `Login`, dashboard & halaman operasional untuk Pelapor (`PelaporDashboard`, `CreateReport`, `PelaporHistory`), Admin Sarpras (`AdminDashboard`, `AdminReports`, `AdminWork`), Kepala Bagian Umum (`KabagDashboard`, `RecapDamage`, `RecapRepair`), dan `ReportDetail` (dengan logika pemeriksaan stok suku cadang, modal konfirmasi penundaan, serta tampilan timeline & riwayat status).
- **[ProfilePage.tsx](file:///Users/annishacaa/Documents/LaporKampus/frontend/src/components/common/ProfilePage.tsx)**: Komponen profil reusable untuk seluruh peran (Mahasiswa, Dosen, Admin Sarpras, Kepala Bagian Umum).

## B.2 PHPUnit Feature Test yang Dibuat

1. [AuthAndProfileTest.php](file:///Users/annishacaa/Documents/LaporKampus/tests/Feature/AuthAndProfileTest.php) — 5 test methods (CSRF, guest 401, validasi & login, profil & ubah nama, validasi & ubah password + logout).
2. [DataMasterAndRekapTest.php](file:///Users/annishacaa/Documents/LaporKampus/tests/Feature/DataMasterAndRekapTest.php) — 2 test methods (otorisasi master ruangan/fasilitas/suku cadang, otorisasi/validasi/agregasi rekap bulanan).
3. [TiketWorkflowTest.php](file:///Users/annishacaa/Documents/LaporKampus/tests/Feature/TiketWorkflowTest.php) — 3 test methods (pembuatan tiket + upload foto + isolasi daftar & akses foto, alur kelengkapan → verifikasi → kondisi → mulai → progres → selesai, alur penolakan).
4. [MenungguStokSukuCadangTest.php](file:///Users/annishacaa/Documents/LaporKampus/tests/Feature/MenungguStokSukuCadangTest.php) — 3 test methods (guard stok habis/kurang agar tidak negatif, otorisasi, alur lengkap `menunggu-stok` → persistensi `riwayat_status_tiket` → `lanjutkan` → `pemakaian` → `selesai`).
5. Trait pembantu DB terisolasi: [WithLaporKampusSchema.php](file:///Users/annishacaa/Documents/LaporKampus/tests/Feature/Concerns/WithLaporKampusSchema.php).

## B.3 Hasil Statement Coverage & Branch Coverage (Backend)

### Statement Coverage (Diukur dengan `phpdbg` Zend Oplog)

Perintah eksekusi: `phpdbg -qrr -d memory_limit=1G -d "error_reporting=E_ALL & ~E_DEPRECATED" scratch/measure_coverage.php`

| File Backend | Executable Lines | Executed Lines | Statement Coverage | Baris Belum Teruji |
|---|---:|---:|---:|---|
| [SesiController.php](file:///Users/annishacaa/Documents/LaporKampus/app/Http/Controllers/SesiController.php) | 29 | 29 | **100.00%** | — |
| [DataMasterController.php](file:///Users/annishacaa/Documents/LaporKampus/app/Http/Controllers/DataMasterController.php) | 8 | 8 | **100.00%** | — |
| [RekapController.php](file:///Users/annishacaa/Documents/LaporKampus/app/Http/Controllers/RekapController.php) | 41 | 41 | **100.00%** | — |
| [TiketController.php](file:///Users/annishacaa/Documents/LaporKampus/app/Http/Controllers/TiketController.php) | 170 | 170 | **100.00%** | — |
| [Pengguna.php](file:///Users/annishacaa/Documents/LaporKampus/app/Models/Pengguna.php) | 1 | 1 | **100.00%** | — |
| **TOTAL** | **249** | **249** | **100.00%** | **0 baris** |

### Branch Coverage (Analisis Percabangan & Jalur Eksekusi)

| File Backend | Total Branches | Covered Branches | Branch Coverage | Rincian Branch Belum Teruji |
|---|---:|---:|---:|---|
| [SesiController.php](file:///Users/annishacaa/Documents/LaporKampus/app/Http/Controllers/SesiController.php) | 12 | 12 | **100.00%** | — |
| [DataMasterController.php](file:///Users/annishacaa/Documents/LaporKampus/app/Http/Controllers/DataMasterController.php) | 8 | 8 | **100.00%** | — |
| [RekapController.php](file:///Users/annishacaa/Documents/LaporKampus/app/Http/Controllers/RekapController.php) | 4 | 4 | **100.00%** | — |
| [TiketController.php](file:///Users/annishacaa/Documents/LaporKampus/app/Http/Controllers/TiketController.php) | 136 | 99 | **72.79%** | Guard role/validasi 403/422 pada beberapa sub-endpoint, race condition `affected !== 1` (`simpanPemakaian`), `404` pada `tiket()` via POST, `429` throttle |
| **TOTAL** | **160** | **123** | **76.88%** | **37 branches** |

## B.4 Bagian Kode yang Belum Teruji

1. **Backend — Baris Tidak Tereksekusi (`TiketController.php:76-78`)**
   - Blok `catch (Throwable $exception)` pada `store()` yang menghapus foto di `Storage::disk('local')` saat transaksi DB gagal.
2. **Backend — Percabangan Negatif/Edge Case yang Belum Teruji**
   - `SesiController.php:64-66`: `catch (\RuntimeException)` jika `kata_sandi` di database bukan hash bcrypt valid (mis. `'hash_dummy'`).
   - `TiketController.php:51`: gagal simpan file (`abort_unless($path, 500)`).
   - `TiketController.php:107-109`: foto tidak ditemukan di DB atau file hilang dari disk pada `foto()` (`404`).
   - `TiketController.php:136`: `cariFasilitas()` ketika terdapat > 1 fasilitas bernama sama pada satu ruangan (`$ids->count() > 1`).
   - `TiketController.php:157-161`, `200-204`, `213-214`, `309-315`, `322-324`, `335-339`, `347-351`: branch `403` untuk role non-admin pada masing-masing endpoint (`mintaKelengkapan`, `kondisi`, `mulai`, `pemakaian`, `tolak`, `progres`, `selesai`), serta validasi `422` pada `mintaKelengkapan`, `jawab`, `kondisi`, `menungguStok`, `pemakaian`, `selesai`.
   - `TiketController.php:252` & `275`: jalur `menungguStok()` dan `lanjutkan()` ketika admin tidak memilih `id_suku_cadang` (`id_suku_cadang === null`), serta `menungguStok()` ketika stok item terpilih ternyata masih mencukupi (`409`).
   - `TiketController.php:395`: guard defensif konkurensi `abort_unless($affected === 1, 409)` di `simpanPemakaian()`.
   - `TiketController.php:442`: `tiket($id)` mengembalikan `404` saat ID tidak ada pada endpoint `POST/PATCH`.
   - Middleware `throttle:10,1` pada `/auth/login` dan `/auth/password` (respons `429`).
3. **Frontend — Pengujian Unit & E2E Belum Tersedia**
   - Proyek frontend saat ini hanya memiliki `tsc -b`, `vite build`, dan `eslint` (belum memiliki runner Vitest / React Testing Library / Playwright). Akibatnya, branch kondisional pada komponen React (`App.tsx`, `AppContext.tsx`, `ProfilePage.tsx`) baru diverifikasi secara analisis statis dan tipe, belum dengan eksekusi DOM/E2E terotomatisasi.

## B.5 Laporan Bug & Status Perbaikan

| No | Tingkat | File & Baris | Deskripsi Bug / Cacat | Status |
|---:|---|---|---|---|
| 1 | **Sedang** | [App.tsx](file:///Users/annishacaa/Documents/LaporKampus/frontend/src/App.tsx#L1197-L1200), [RekapController.php](file:///Users/annishacaa/Documents/LaporKampus/app/Http/Controllers/RekapController.php#L44), [api.ts](file:///Users/annishacaa/Documents/LaporKampus/frontend/src/services/api.ts#L128) | **Ketidaksesuaian nama key `id` vs `id_suku_cadang`:** `RekapController` mengembalikan `s.id` (`id`), sedangkan `RecapRepair` membaca `item.id_suku_cadang`. | **Diperbaiki** (`item.id ?? item.id_suku_cadang`) |
| 2 | **Sedang** | [RekapController.php](file:///Users/annishacaa/Documents/LaporKampus/app/Http/Controllers/RekapController.php#L53-L58), [App.tsx](file:///Users/annishacaa/Documents/LaporKampus/frontend/src/App.tsx#L1071-L1082), [App.tsx](file:///Users/annishacaa/Documents/LaporKampus/frontend/src/App.tsx#L1168-L1172) | **Double-counting tiket ditolak & status hilang di rekap Kabag:** `status_laporan_masuk` menghitung tiket ditolak dalam `dilaporkan` sekaligus `laporan_ditolak`, dan `menunggu_stok_suku_cadang` belum tampil di grafik Kabag. | **Diperbaiki** (`whereNull('waktu_penolakan')` & grafik Kabag diperbarui) |
| 3 | **Sedang** | [App.tsx](file:///Users/annishacaa/Documents/LaporKampus/frontend/src/App.tsx#L156-L166) | **Race/stale state fasilitas saat ganti ruangan:** `selectedFasilitasId` tidak langsung di-reset saat mengganti ruangan. | **Diperbaiki** (reset langsung pada `onChange`) |
| 4 | **Sedang** | [App.tsx](file:///Users/annishacaa/Documents/LaporKampus/frontend/src/App.tsx#L199-L213) | **Pesan error upload tertimpa & pemotongan foto diam-diam:** Error file invalid tertimpa oleh `setError('')` saat ada file valid bersamaan, dan file ke-6+ terpotong tanpa pesan. | **Diperbaiki** (kumpulkan error validasi & batas 5 foto, tidak membuat Object URL berlebih) |
| 5 | **Sedang** | [TiketController.php](file:///Users/annishacaa/Documents/LaporKampus/app/Http/Controllers/TiketController.php#L157-L211), [TiketController.php](file:///Users/annishacaa/Documents/LaporKampus/app/Http/Controllers/TiketController.php#L322-L333) | **Riwayat tidak mencatat penolakan, kelengkapan, dan verifikasi:** `mintaKelengkapan`, `jawab`, `verifikasi`, `kondisi`, dan `tolak` belum menulis ke `riwayat_status_tiket`. | **Diperbaiki** + ditambah migrasi [2026_12_13_000003_perluas_status_riwayat_tiket.php](file:///Users/annishacaa/Documents/LaporKampus/database/migrations/2026_12_13_000003_perluas_status_riwayat_tiket.php) |
| 6 | **Rendah** | [AppContext.tsx](file:///Users/annishacaa/Documents/LaporKampus/frontend/src/contexts/AppContext.tsx#L38-L45) | **Label status tetap `Menunggu Verifikasi` setelah diverifikasi:** Pengguna kurang mendapat petunjuk setelah verifikasi selesai. | **Diperbaiki** (indikator panduan terverifikasi pada detail laporan) |
| 7 | **Rendah** | [AppContext.tsx](file:///Users/annishacaa/Documents/LaporKampus/frontend/src/contexts/AppContext.tsx#L76), [App.tsx](file:///Users/annishacaa/Documents/LaporKampus/frontend/src/App.tsx#L1032) | **Urutan "Laporan Terbaru" hanya memakai `YYYY-MM-DD`:** Laporan pada hari yang sama tidak terurut berdasarkan timestamp & ID. | **Diperbaiki** (menambahkan `createdAt` + fallback `Number(b.id) - Number(a.id)`) |
| 8 | **Rendah** | [SesiController.php](file:///Users/annishacaa/Documents/LaporKampus/app/Http/Controllers/SesiController.php#L28) | **Inkonsistensi format respons 422 pada login gagal:** Mengembalikan 422 tanpa `errors` object. | **Diperbaiki** (`ValidationException::withMessages(['surel' => ...])`) |
| 9 | **Rendah** | [App.tsx](file:///Users/annishacaa/Documents/LaporKampus/frontend/src/App.tsx#L121) | **Sapaan statis pada Dashboard Pelapor:** Selalu menampilkan `"Selamat pagi"`. | **Diperbaiki** (`getGreeting()` berbasis jam lokal) |
| 10 | **Info / Env** | `vendor/laravel/framework/.../ArraySessionHandler.php:8` & `Container.php:1112` | **Kompatibilitas PHP 8.6.0:** Laravel 12 memicu `E_DEPRECATED` pada PHP 8.6. | **Catatan Environment** (dependensi vendor Laravel) |
