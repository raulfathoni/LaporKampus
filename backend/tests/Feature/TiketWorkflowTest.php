<?php

namespace Tests\Feature;

use App\Models\Pengguna;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\Feature\Concerns\WithLaporKampusSchema;
use Tests\TestCase;

class TiketWorkflowTest extends TestCase
{
    use WithLaporKampusSchema;

    private Pengguna $mahasiswa;
    private Pengguna $dosen;
    private Pengguna $admin;
    private Pengguna $kabag;
    private int $fasilitas1Id;
    private int $fasilitas2Id;
    private int $partTersediaId;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $seeded = $this->initLaporKampusDatabase();
        $this->mahasiswa = $seeded['mahasiswa'];
        $this->dosen = $seeded['dosen'];
        $this->admin = $seeded['admin'];
        $this->kabag = $seeded['kabag'];
        $this->fasilitas1Id = $seeded['fasilitas1_id'];
        $this->fasilitas2Id = $seeded['fasilitas2_id'];
        $this->partTersediaId = $seeded['part_tersedia_id'];
    }

    public function test_pembuatan_tiket_dengan_foto_dan_validasi_peran(): void
    {
        // Admin dan Kabag tidak boleh membuat laporan
        $this->actingAs($this->admin)->postJson('/api/tiket', [
            'id_fasilitas' => $this->fasilitas1Id,
            'deskripsi' => 'Tes admin',
        ])->assertStatus(403);

        $this->actingAs($this->kabag)->postJson('/api/tiket', [
            'id_fasilitas' => $this->fasilitas1Id,
            'deskripsi' => 'Tes kabag',
        ])->assertStatus(403);

        // Input kosong / kategori tidak valid -> 422
        $this->actingAs($this->mahasiswa)->postJson('/api/tiket', [
            'id_fasilitas' => $this->fasilitas1Id,
            'kategori' => 'KategoriSalah',
            'deskripsi' => '',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['kategori', 'deskripsi']);

        // Nama fasilitas tidak ditemukan -> 422
        $this->actingAs($this->mahasiswa)->postJson('/api/tiket', [
            'nama_fasilitas' => 'Tidak Ada',
            'gedung' => 'Gedung A',
            'ruangan' => 'A101',
            'deskripsi' => 'Rusak',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['nama_fasilitas']);

        // Pembuatan tiket mahasiswa beserta foto bukti
        $foto = UploadedFile::fake()->image('bukti.png', 300, 300);
        $created = $this->actingAs($this->mahasiswa)->post('/api/tiket', [
            'id_fasilitas' => $this->fasilitas1Id,
            'kategori' => 'Elektrikal',
            'deskripsi' => 'Proyektor tidak tampil',
            'foto' => [$foto],
        ], ['Accept' => 'application/json'])
            ->assertStatus(201)
            ->assertJsonPath('status', 'dilaporkan')
            ->assertJsonPath('kategori', 'Elektrikal');

        $tiketId = $created->json('id');
        $created->assertJsonPath('nomor_tiket', sprintf('LK-%06d', $tiketId));

        // Pembuatan tiket dosen menggunakan nama_fasilitas + gedung + ruangan
        $this->actingAs($this->dosen)->postJson('/api/tiket', [
            'nama_fasilitas' => 'AC Ruang',
            'gedung' => 'Gedung B',
            'ruangan' => 'B201',
            'deskripsi' => 'AC tidak dingin',
        ])->assertStatus(201);

        // Isolasi daftar tiket: pelapor hanya melihat miliknya, admin melihat semua, kabag 403
        $this->actingAs($this->mahasiswa)->getJson('/api/tiket')->assertOk()->assertJsonPath('total', 1);
        $this->actingAs($this->dosen)->getJson('/api/tiket')->assertOk()->assertJsonPath('total', 1);
        $this->actingAs($this->admin)->getJson('/api/tiket')->assertOk()->assertJsonPath('total', 2);
        $this->actingAs($this->kabag)->getJson('/api/tiket')->assertStatus(403);

        // Akses detail & foto: pemilik & admin boleh, pelapor lain 403
        $detail = $this->actingAs($this->mahasiswa)->getJson("/api/tiket/{$tiketId}")->assertOk();
        $fotoId = $detail->json('foto.0.id');
        $this->actingAs($this->dosen)->getJson("/api/tiket/{$tiketId}")->assertStatus(403);
        $this->actingAs($this->dosen)->get("/api/tiket/{$tiketId}/foto/{$fotoId}")->assertStatus(403);
        $this->actingAs($this->admin)->get("/api/tiket/{$tiketId}/foto/{$fotoId}")->assertOk();
        $this->actingAs($this->admin)->get("/api/tiket/{$tiketId}/foto/99999")->assertStatus(404);
        $this->actingAs($this->admin)->getJson('/api/tiket/99999')->assertStatus(404);

        // Hapus file fisik di storage -> harus 404
        $fotoPath = DB::table('foto_tiket')->where('id', $fotoId)->value('path');
        Storage::disk('local')->delete($fotoPath);
        $this->actingAs($this->admin)->get("/api/tiket/{$tiketId}/foto/{$fotoId}")->assertStatus(404);

        // Uji rollback cleanup file foto ketika transaksi database gagal
        DB::statement('DROP TABLE foto_tiket');
        $fotoRollback = UploadedFile::fake()->image('rollback.jpg', 200, 200);
        $this->actingAs($this->mahasiswa)->post('/api/tiket', [
            'id_fasilitas' => $this->fasilitas1Id,
            'deskripsi' => 'Uji rollback foto',
            'foto' => [$fotoRollback],
        ], ['Accept' => 'application/json'])->assertStatus(500);
        $this->assertCount(0, Storage::disk('local')->allFiles('foto-tiket'));
    }

    public function test_migrasi_menyeragamkan_nomor_tiket_tanpa_mengubah_id_atau_tanggal(): void
    {
        $data = [
            'id_pelapor' => $this->mahasiswa->id,
            'id_fasilitas' => $this->fasilitas1Id,
            'deskripsi' => 'Laporan lama',
            'waktu_diperbarui' => '2026-12-12 12:00:00',
        ];
        DB::table('tiket')->insert([
            $data + ['id' => 41, 'nomor_tiket' => 'LK-000042'],
            $data + ['id' => 42, 'nomor_tiket' => 'LK-2025-003'],
            $data + ['id' => 43, 'nomor_tiket' => 'LK-000043'],
        ]);
        $migration = require database_path('migrations/2026_12_13_000004_seragamkan_nomor_tiket.php');
        $migration->up();
        $migration->up();

        foreach ([41, 42, 43] as $id) {
            $this->assertDatabaseHas('tiket', [
                'id' => $id,
                'nomor_tiket' => sprintf('LK-%06d', $id),
                'waktu_diperbarui' => $data['waktu_diperbarui'],
            ]);
        }
    }

    public function test_alur_kelengkapan_verifikasi_kondisi_progres_dan_selesai(): void
    {
        $tiketRes = $this->actingAs($this->mahasiswa)->postJson('/api/tiket', [
            'id_fasilitas' => $this->fasilitas2Id,
            'kategori' => 'Bangunan',
            'deskripsi' => 'AC bocor',
        ])->assertStatus(201);
        $tiketId = $tiketRes->json('id');

        // Mulai sebelum verifikasi harus gagal 409
        $this->actingAs($this->admin)->postJson("/api/tiket/{$tiketId}/mulai")->assertStatus(409);

        // Admin minta kelengkapan
        $kelRes = $this->actingAs($this->admin)->postJson("/api/tiket/{$tiketId}/kelengkapan", [
            'pesan' => 'Apakah air menetes terus?',
        ])->assertStatus(201);
        $permintaanId = $kelRes->json('id');

        // Tidak boleh minta kelengkapan ganda saat masih terbuka, dan tidak boleh verifikasi
        $this->actingAs($this->admin)->postJson("/api/tiket/{$tiketId}/kelengkapan", [
            'pesan' => 'Permintaan kedua',
        ])->assertStatus(409);
        $this->actingAs($this->admin)->postJson("/api/tiket/{$tiketId}/verifikasi")->assertStatus(409);

        // Pelapor lain tidak boleh menjawab kelengkapan -> 403
        $this->actingAs($this->dosen)->patchJson("/api/tiket/{$tiketId}/kelengkapan/{$permintaanId}", [
            'jawaban' => 'Bukan punya saya',
        ])->assertStatus(403);

        // Pemilik menjawab kelengkapan; menjawab ulang -> 409
        $this->actingAs($this->mahasiswa)->patchJson("/api/tiket/{$tiketId}/kelengkapan/{$permintaanId}", [
            'jawaban' => 'Ya, menetes saat dinyalakan.',
        ])->assertOk();
        $this->actingAs($this->mahasiswa)->patchJson("/api/tiket/{$tiketId}/kelengkapan/{$permintaanId}", [
            'jawaban' => 'Jawab ulang',
        ])->assertStatus(409);

        // Verifikasi tiket berhasil; verifikasi ulang atau tolak sesudah verifikasi -> 409
        $this->actingAs($this->admin)->postJson("/api/tiket/{$tiketId}/verifikasi")->assertOk();
        $this->actingAs($this->admin)->postJson("/api/tiket/{$tiketId}/verifikasi")->assertStatus(409);
        $this->actingAs($this->admin)->postJson("/api/tiket/{$tiketId}/tolak", [
            'alasan_penolakan' => 'Terlambat tolak',
        ])->assertStatus(409);

        // Kondisi suku cadang: belum_tersedia tidak bisa mulai -> 409
        $this->actingAs($this->admin)->patchJson("/api/tiket/{$tiketId}/kondisi-suku-cadang", [
            'kondisi_suku_cadang' => 'belum_tersedia',
        ])->assertOk();
        $this->actingAs($this->admin)->postJson("/api/tiket/{$tiketId}/mulai")->assertStatus(409);

        // Ubah ke tersedia lalu mulai perbaikan
        $this->actingAs($this->admin)->patchJson("/api/tiket/{$tiketId}/kondisi-suku-cadang", [
            'kondisi_suku_cadang' => 'tersedia',
        ])->assertOk();
        $this->actingAs($this->admin)->postJson("/api/tiket/{$tiketId}/mulai")
            ->assertOk()
            ->assertJsonPath('status', 'dikerjakan');

        // Update progres valid (65) dan invalid (100 -> 422)
        $this->actingAs($this->admin)->patchJson("/api/tiket/{$tiketId}/progres", ['progres' => 100])->assertStatus(422);
        $this->actingAs($this->admin)->patchJson("/api/tiket/{$tiketId}/progres", ['progres' => 65])
            ->assertOk()
            ->assertJsonPath('progres', 65);

        // Selesaikan sekaligus catat pemakaian 2 unit
        $this->actingAs($this->admin)->postJson("/api/tiket/{$tiketId}/selesai", [
            'catatan_penyelesaian' => 'Saluran pembuangan dan lampu diperbaiki.',
            'items' => [
                ['id_suku_cadang' => $this->partTersediaId, 'jumlah' => 2, 'keterangan' => 'Penggantian komponen'],
            ],
        ])->assertOk()
            ->assertJsonPath('status', 'selesai')
            ->assertJsonPath('progres', 100);

        $this->assertSame(3, (int) DB::table('suku_cadang')->where('id', $this->partTersediaId)->value('stok'));

        // Pastikan riwayat mencatat seluruh transisi (termasuk kelengkapan, verifikasi, kondisi, mulai, selesai)
        $riwayatStatuses = DB::table('riwayat_status_tiket')
            ->where('id_tiket', $tiketId)
            ->orderBy('id')
            ->pluck('status_baru')
            ->all();
        $this->assertSame([
            'dilaporkan',
            'menunggu_kelengkapan',
            'dilaporkan',
            'dilaporkan',
            'menunggu_suku_cadang',
            'dilaporkan',
            'dikerjakan',
            'selesai',
        ], $riwayatStatuses);
    }

    public function test_penolakan_tiket_sebelum_verifikasi(): void
    {
        $tiketRes = $this->actingAs($this->mahasiswa)->postJson('/api/tiket', [
            'id_fasilitas' => $this->fasilitas1Id,
            'deskripsi' => 'Laporan duplikat',
        ])->assertStatus(201);
        $tiketId = $tiketRes->json('id');

        // Alasan kosong -> 422
        $this->actingAs($this->admin)->postJson("/api/tiket/{$tiketId}/tolak", [
            'alasan_penolakan' => '',
        ])->assertStatus(422);

        // Tolak berhasil -> tidak bisa diverifikasi lagi
        $this->actingAs($this->admin)->postJson("/api/tiket/{$tiketId}/tolak", [
            'alasan_penolakan' => 'Sudah ada laporan yang sama.',
        ])->assertOk()
            ->assertJsonPath('alasan_penolakan', 'Sudah ada laporan yang sama.');

        $this->actingAs($this->admin)->postJson("/api/tiket/{$tiketId}/verifikasi")->assertStatus(409);

        // Pastikan riwayat mencatat penolakan
        $riwayatTolak = DB::table('riwayat_status_tiket')
            ->where('id_tiket', $tiketId)
            ->orderByDesc('id')
            ->first();
        $this->assertSame('ditolak', $riwayatTolak->status_baru);
        $this->assertSame('Sudah ada laporan yang sama.', $riwayatTolak->catatan);
    }
}
