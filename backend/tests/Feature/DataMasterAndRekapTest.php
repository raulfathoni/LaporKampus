<?php

namespace Tests\Feature;

use App\Models\Pengguna;
use Illuminate\Support\Facades\DB;
use Tests\Feature\Concerns\WithLaporKampusSchema;
use Tests\TestCase;

class DataMasterAndRekapTest extends TestCase
{
    use WithLaporKampusSchema;

    private Pengguna $mahasiswa;
    private Pengguna $dosen;
    private Pengguna $admin;
    private Pengguna $kabag;
    private int $ruangan1Id;
    private int $fasilitas1Id;
    private int $partTersediaId;

    protected function setUp(): void
    {
        parent::setUp();
        $seeded = $this->initLaporKampusDatabase();
        $this->mahasiswa = $seeded['mahasiswa'];
        $this->dosen = $seeded['dosen'];
        $this->admin = $seeded['admin'];
        $this->kabag = $seeded['kabag'];
        $this->ruangan1Id = $seeded['ruangan1_id'];
        $this->fasilitas1Id = $seeded['fasilitas1_id'];
        $this->partTersediaId = $seeded['part_tersedia_id'];
    }

    public function test_hak_akses_master_ruangan_fasilitas_dan_suku_cadang(): void
    {
        // Ruangan & fasilitas boleh diakses mahasiswa, dosen, admin; ditolak untuk kabag
        $this->actingAs($this->mahasiswa)->getJson('/api/ruangan')->assertOk()->assertJsonCount(2);
        $this->actingAs($this->dosen)->getJson("/api/ruangan/{$this->ruangan1Id}/fasilitas")->assertOk()->assertJsonCount(1);
        $this->actingAs($this->admin)->getJson('/api/ruangan')->assertOk();
        $this->actingAs($this->kabag)->getJson('/api/ruangan')->assertStatus(403);
        $this->actingAs($this->kabag)->getJson("/api/ruangan/{$this->ruangan1Id}/fasilitas")->assertStatus(403);

        // Ruangan tidak ditemukan -> 404
        $this->actingAs($this->admin)->getJson('/api/ruangan/99999/fasilitas')->assertStatus(404);

        // Suku cadang hanya boleh admin_sarpras
        $this->actingAs($this->admin)->getJson('/api/suku-cadang')->assertOk()->assertJsonCount(2);
        $this->actingAs($this->mahasiswa)->getJson('/api/suku-cadang')->assertStatus(403);
        $this->actingAs($this->kabag)->getJson('/api/suku-cadang')->assertStatus(403);
    }

    public function test_rekap_bulanan_otorisasi_validasi_dan_perhitungan(): void
    {
        // Non-kabag ditolak 403
        $this->actingAs($this->admin)->getJson('/api/rekap?bulan=2026-12')->assertStatus(403);
        $this->actingAs($this->mahasiswa)->getJson('/api/rekap?bulan=2026-12')->assertStatus(403);

        // Format bulan tidak valid -> 422
        $this->actingAs($this->kabag)->getJson('/api/rekap?bulan=2026/12')->assertStatus(422);
        $this->actingAs($this->kabag)->getJson('/api/rekap')->assertStatus(422);

        // Seed data tiket dan pemakaian pada bulan 2026-12
        $t1 = DB::table('tiket')->insertGetId([
            'nomor_tiket' => 'LK-REKAP-01',
            'id_pelapor' => $this->mahasiswa->id,
            'id_fasilitas' => $this->fasilitas1Id,
            'kategori' => 'Elektrikal',
            'deskripsi' => 'Lampu mati',
            'status' => 'selesai',
            'diverifikasi_oleh' => $this->admin->id,
            'waktu_verifikasi' => '2026-12-05 09:00:00',
            'waktu_selesai' => '2026-12-06 10:00:00',
            'waktu_dibuat' => '2026-12-05 08:00:00',
        ]);
        DB::table('tiket')->insert([
            'nomor_tiket' => 'LK-REKAP-02',
            'id_pelapor' => $this->dosen->id,
            'id_fasilitas' => $this->fasilitas1Id,
            'kategori' => null,
            'deskripsi' => 'Duplikat',
            'status' => 'dilaporkan',
            'ditolak_oleh' => $this->admin->id,
            'waktu_penolakan' => '2026-12-07 10:00:00',
            'alasan_penolakan' => 'Laporan ganda',
            'waktu_dibuat' => '2026-12-07 08:00:00',
        ]);
        DB::table('pemakaian_suku_cadang')->insert([
            'id_tiket' => $t1,
            'id_suku_cadang' => $this->partTersediaId,
            'dicatat_oleh' => $this->admin->id,
            'jumlah' => 2,
            'waktu_pemakaian' => '2026-12-06 09:30:00',
        ]);

        $response = $this->actingAs($this->kabag)
            ->getJson('/api/rekap?bulan=2026-12')
            ->assertOk()
            ->assertJsonPath('bulan', '2026-12')
            ->assertJsonPath('laporan_masuk', 2)
            ->assertJsonPath('perbaikan_selesai', 1)
            ->assertJsonPath('laporan_ditolak', 1)
            ->assertJsonPath('fasilitas.0.jumlah', 2)
            ->assertJsonPath('pemakaian_suku_cadang.0.jumlah', 2);

        $this->assertArrayHasKey('selesai', $response->json('status_laporan_masuk'));
        $this->assertArrayNotHasKey('dilaporkan', $response->json('status_laporan_masuk'));
    }

    public function test_admin_mengubah_stok_dengan_validasi_dan_pemeriksaan_stok_terbaru(): void
    {
        $url = "/api/suku-cadang/{$this->partTersediaId}/stok";
        $awal = (int) DB::table('suku_cadang')->where('id', $this->partTersediaId)->value('stok');
        $payload = ['stok' => 0, 'stok_sebelumnya' => $awal];

        $this->patchJson($url, $payload)->assertUnauthorized();
        $this->actingAs($this->mahasiswa)->patchJson($url, $payload)->assertForbidden();
        $this->actingAs($this->admin)->patchJson($url, ['stok' => -1, 'stok_sebelumnya' => $awal])
            ->assertUnprocessable()->assertJsonValidationErrors('stok');
        $this->patchJson('/api/suku-cadang/99999/stok', $payload)->assertNotFound();
        $this->patchJson($url, $payload)->assertOk()->assertJsonPath('stok', 0);
        $this->assertDatabaseHas('suku_cadang', ['id' => $this->partTersediaId, 'stok' => 0]);

        $this->patchJson($url, ['stok' => 7, 'stok_sebelumnya' => $awal])->assertConflict();
        $this->assertDatabaseHas('suku_cadang', ['id' => $this->partTersediaId, 'stok' => 0]);
        $this->patchJson($url, ['stok' => 7, 'stok_sebelumnya' => 0])->assertOk()->assertJsonPath('stok', 7);
        $this->assertDatabaseHas('suku_cadang', ['id' => $this->partTersediaId, 'stok' => 7]);
    }
}
