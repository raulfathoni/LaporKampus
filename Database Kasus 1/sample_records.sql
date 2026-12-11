-- Jalankan sekali setelah schema.sql di database uji kosong.
-- Placeholder hash. Buat hash lewat Laravel jika akun perlu dipakai untuk login.
START TRANSACTION;
INSERT INTO pengguna VALUES
(1,'Mahasiswa Contoh','mahasiswa@example.test','hash_dummy','mahasiswa'),
(2,'Dosen Contoh','dosen@example.test','hash_dummy','dosen'),
(3,'Admin Contoh','admin@example.test','hash_dummy','admin_sarpras'),
(4,'Kepala Bagian Contoh','kabag@example.test','hash_dummy','kepala_bagian_umum');
INSERT INTO ruangan VALUES (1,'Gedung A','A101','Ruang Kuliah A101');
INSERT INTO fasilitas VALUES (1,1,'PRY-A101','Proyektor'),(2,1,'AC-A101','AC');
INSERT INTO suku_cadang VALUES (1,'LMP-01','Lampu Proyektor','unit',5),(2,'KBL-01','Kabel HDMI','unit',0);
INSERT INTO tiket (id,nomor_tiket,id_pelapor,id_fasilitas,deskripsi,status,diverifikasi_oleh,waktu_verifikasi,waktu_selesai,waktu_dibuat)
VALUES (1,'LK-000001',1,1,'Proyektor tidak menampilkan gambar','dilaporkan',NULL,NULL,NULL,'2026-12-01 08:00:00'),
       (2,'LK-000002',2,1,'Port proyektor tidak berfungsi','dilaporkan',3,'2026-12-04 09:00:00',NULL,'2026-12-04 08:00:00');
INSERT INTO riwayat_status_tiket (id_tiket,diubah_oleh,status_sebelumnya,status_baru,waktu_dibuat)
VALUES (1,1,NULL,'dilaporkan','2026-12-01 08:00:00'),(2,2,NULL,'dilaporkan','2026-12-04 08:00:00');
INSERT INTO permintaan_kelengkapan_tiket (id_tiket,diminta_oleh,pesan,jawaban,waktu_dibuat,waktu_dijawab)
VALUES (1,3,'Apakah lampu indikator menyala?','Indikator berkedip merah.','2026-12-01 09:00:00','2026-12-01 10:00:00');
UPDATE tiket SET diverifikasi_oleh=3,waktu_verifikasi='2026-12-01 11:00:00',status='dikerjakan' WHERE id=1;
INSERT INTO kebutuhan_suku_cadang_tiket (id_tiket,id_suku_cadang,jumlah) VALUES (1,1,1),(2,2,1);
INSERT INTO pemakaian_suku_cadang (id_tiket,id_suku_cadang,dicatat_oleh,jumlah,waktu_pemakaian)
VALUES (1,1,3,1,'2026-12-02 09:00:00');
UPDATE suku_cadang SET stok=stok-1 WHERE id=1;
UPDATE tiket SET status='selesai',waktu_selesai='2026-12-02 10:00:00' WHERE id=1;
INSERT INTO riwayat_status_tiket (id_tiket,diubah_oleh,status_sebelumnya,status_baru,waktu_dibuat)
VALUES (1,3,'dilaporkan','dikerjakan','2026-12-01 11:00:00'),(1,3,'dikerjakan','selesai','2026-12-02 10:00:00');
COMMIT;

-- Rekap Desember. Hasil yang diharapkan: Proyektor 2 laporan, lampu 1 unit, 1 perbaikan selesai.
SELECT f.kode,f.nama,COUNT(*) AS jumlah_laporan
FROM tiket t JOIN fasilitas f ON f.id=t.id_fasilitas
WHERE t.waktu_dibuat >= '2026-12-01' AND t.waktu_dibuat < '2027-01-01'
GROUP BY f.id,f.kode,f.nama ORDER BY jumlah_laporan DESC;
SELECT s.kode,s.nama,s.satuan,SUM(p.jumlah) AS total_pemakaian
FROM pemakaian_suku_cadang p JOIN suku_cadang s ON s.id=p.id_suku_cadang
WHERE p.waktu_pemakaian >= '2026-12-01' AND p.waktu_pemakaian < '2027-01-01'
GROUP BY s.id,s.kode,s.nama,s.satuan;
SELECT COUNT(*) AS perbaikan_selesai FROM tiket
WHERE waktu_selesai >= '2026-12-01' AND waktu_selesai < '2027-01-01';

-- Data master tambahan untuk pilihan form dan pengujian stok.
START TRANSACTION;
INSERT INTO ruangan (gedung,kode,nama) VALUES
('Gedung A','A102','Ruang Seminar'),
('Gedung B','B201','Laboratorium Komputer'),
('Gedung B','B202','Laboratorium Elektronika'),
('Perpustakaan','P101','Ruang Baca');

INSERT INTO fasilitas (id_ruangan,kode,nama)
SELECT r.id, d.kode, d.nama
FROM (
    SELECT 'Gedung A' AS gedung, 'A102' AS ruang, 'MIC-A102' AS kode, 'Mikrofon' AS nama
    UNION ALL SELECT 'Gedung A','A102','SPK-A102','Pengeras Suara'
    UNION ALL SELECT 'Gedung B','B201','PC-B201','Komputer Praktikum'
    UNION ALL SELECT 'Gedung B','B201','LAN-B201','Switch Jaringan'
    UNION ALL SELECT 'Gedung B','B202','OSC-B202','Osiloskop'
    UNION ALL SELECT 'Gedung B','B202','PSU-B202','Catu Daya'
    UNION ALL SELECT 'Perpustakaan','P101','LMP-P101','Lampu Baca'
    UNION ALL SELECT 'Perpustakaan','P101','KIP-P101','Kipas Angin'
) AS d
JOIN ruangan AS r ON r.gedung=d.gedung AND r.kode=d.ruang;

INSERT INTO suku_cadang (kode,nama,satuan,stok) VALUES
('LED-01','Lampu LED','unit',12),
('LAN-01','Kabel LAN','meter',30),
('RJ45-01','Konektor RJ45','buah',24),
('MIC-01','Kabel Mikrofon','unit',2),
('FAN-01','Kipas Pendingin Komputer','unit',3);
COMMIT;
