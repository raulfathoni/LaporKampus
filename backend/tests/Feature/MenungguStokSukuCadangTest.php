<?php

namespace Tests\Feature;

use App\Models\Pengguna;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class MenungguStokSukuCadangTest extends TestCase
{
    private Pengguna $pelapor;
    private Pengguna $admin;
    private int $tiketId;
    private int $partHabisId;
    private int $partTerbatasId;

    public static function setUpBeforeClass(): void
    {
        parent::setUpBeforeClass();
        @class_exists(\Illuminate\Session\ArraySessionHandler::class);
    }

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'database.default' => 'sqlite',
            'database.connections.sqlite.database' => ':memory:',
        ]);
        DB::purge('sqlite');
        DB::reconnect('sqlite');

        $this->createBaseSchema();

        $migration = require database_path('migrations/2026_12_09_000001_tambah_kondisi_suku_cadang.php');
        $migration->up();

        $migration2 = require database_path('migrations/2026_12_12_000001_sesuaikan_data_tiket_dengan_frontend.php');
        $migration2->up();

        $migration3 = require database_path('migrations/2026_12_13_000001_tambah_status_menunggu_stok_suku_cadang.php');
        $migration3->up();

        $migration4 = require database_path('migrations/2026_12_13_000002_tambah_detail_riwayat_status_tiket.php');
        $migration4->up();

        $migration5 = require database_path('migrations/2026_12_13_000003_perluas_status_riwayat_tiket.php');
        $migration5->up();

        $migrationFoto = require database_path('migrations/2026_12_13_000003_simpan_foto_tiket_di_database.php');
        $migrationFoto->up();

        $pelaporId = DB::table('pengguna')->insertGetId([
            'nama' => 'Mahasiswa Uji',
            'surel' => 'mahasiswa@laporkampus.ac.id',
            'kata_sandi' => bcrypt('Secret123!'),
            'peran' => 'mahasiswa',
        ]);
        $adminId = DB::table('pengguna')->insertGetId([
            'nama' => 'Admin Sarpras Uji',
            'surel' => 'admin@laporkampus.ac.id',
            'kata_sandi' => bcrypt('Secret123!'),
            'peran' => 'admin_sarpras',
        ]);

        $this->pelapor = Pengguna::findOrFail($pelaporId);
        $this->admin = Pengguna::findOrFail($adminId);

        $ruanganId = DB::table('ruangan')->insertGetId([
            'gedung' => 'Gedung A',
            'kode' => 'A101',
            'nama' => 'Ruang Kuliah A101',
        ]);
        $fasilitasId = DB::table('fasilitas')->insertGetId([
            'id_ruangan' => $ruanganId,
            'kode' => 'PRY-A101',
            'nama' => 'Proyektor',
        ]);

        $this->partHabisId = DB::table('suku_cadang')->insertGetId([
            'kode' => 'KBL-01',
            'nama' => 'Kabel HDMI',
            'satuan' => 'unit',
            'stok' => 0,
        ]);
        $this->partTerbatasId = DB::table('suku_cadang')->insertGetId([
            'kode' => 'LMP-01',
            'nama' => 'Lampu Proyektor',
            'satuan' => 'unit',
            'stok' => 2,
        ]);

        $this->tiketId = DB::table('tiket')->insertGetId([
            'nomor_tiket' => 'LK-TEST-001',
            'id_pelapor' => $this->pelapor->id,
            'id_fasilitas' => $fasilitasId,
            'deskripsi' => 'Proyektor tidak menyala',
            'status' => 'dikerjakan',
            'kondisi_suku_cadang' => 'tersedia',
            'diverifikasi_oleh' => $this->admin->id,
            'waktu_verifikasi' => now(),
            'progres' => 40,
        ]);
    }

    private function createBaseSchema(): void
    {
        Schema::create('pengguna', function (Blueprint $table) {
            $table->id();
            $table->string('nama', 120);
            $table->string('surel', 191)->unique();
            $table->string('kata_sandi');
            $table->string('peran', 30);
        });

        Schema::create('ruangan', function (Blueprint $table) {
            $table->id();
            $table->string('gedung', 100);
            $table->string('kode', 30);
            $table->string('nama', 100);
        });

        Schema::create('fasilitas', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('id_ruangan');
            $table->string('kode', 40)->unique();
            $table->string('nama', 120);
        });

        Schema::create('tiket', function (Blueprint $table) {
            $table->id();
            $table->string('nomor_tiket', 40)->unique();
            $table->unsignedBigInteger('id_pelapor');
            $table->unsignedBigInteger('id_fasilitas');
            $table->text('deskripsi');
            $table->string('status', 40)->default('dilaporkan');
            $table->unsignedBigInteger('diverifikasi_oleh')->nullable();
            $table->dateTime('waktu_verifikasi')->nullable();
            $table->dateTime('waktu_selesai')->nullable();
            $table->dateTime('waktu_dibuat')->useCurrent();
            $table->dateTime('waktu_diperbarui')->useCurrent();
        });

        Schema::create('permintaan_kelengkapan_tiket', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('id_tiket');
            $table->unsignedBigInteger('diminta_oleh');
            $table->text('pesan');
            $table->text('jawaban')->nullable();
            $table->dateTime('waktu_dibuat')->useCurrent();
            $table->dateTime('waktu_dijawab')->nullable();
        });

        Schema::create('riwayat_status_tiket', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('id_tiket');
            $table->unsignedBigInteger('diubah_oleh');
            $table->string('status_sebelumnya', 40)->nullable();
            $table->string('status_baru', 40);
            $table->dateTime('waktu_dibuat')->useCurrent();
        });

        Schema::create('suku_cadang', function (Blueprint $table) {
            $table->id();
            $table->string('kode', 40)->unique();
            $table->string('nama', 120);
            $table->string('satuan', 30);
            $table->unsignedInteger('stok')->default(0);
        });

        Schema::create('pemakaian_suku_cadang', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('id_tiket');
            $table->unsignedBigInteger('id_suku_cadang');
            $table->unsignedBigInteger('dicatat_oleh');
            $table->unsignedInteger('jumlah');
            $table->dateTime('waktu_pemakaian')->useCurrent();
        });
    }

    public function test_foto_database_tetap_privat_dan_bisa_diambil(): void
    {
        config(['filesystems.foto_tiket_database' => true]);
        $gambar = \Illuminate\Http\UploadedFile::fake()->image('bukti.png', 8, 8);
        $gambarAsli = $gambar->get();
        $idFasilitas = DB::table('fasilitas')->value('id');

        $baru = $this->actingAs($this->pelapor)->post('/api/tiket', [
            'id_fasilitas' => $idFasilitas,
            'deskripsi' => 'Uji unggah foto',
            'foto' => [$gambar],
        ], ['Accept' => 'application/json'])->assertCreated();
        $id = $baru->json('id');
        $detail = $this->getJson("/api/tiket/$id")->assertOk();
        $url = $detail->json('foto.0.url');
        $detail->assertJsonMissingPath('foto.0.isi_base64');
        $this->assertSame($gambarAsli, $this->get($url)->assertOk()->streamedContent());
        $this->actingAs($this->admin)->get($url)->assertOk();
        $this->assertSame($gambarAsli, base64_decode(DB::table('foto_tiket')->where('id_tiket',$id)->value('isi_base64'), true));
    }

    public function test_pemakaian_gagal_jika_stok_habis_atau_tidak_cukup_dan_stok_tidak_negatif(): void
    {
        $this->actingAs($this->admin)
            ->postJson("/api/tiket/{$this->tiketId}/pemakaian", [
                'items' => [['id_suku_cadang' => $this->partHabisId, 'jumlah' => 1]],
            ])
            ->assertStatus(409);

        $this->actingAs($this->admin)
            ->postJson("/api/tiket/{$this->tiketId}/pemakaian", [
                'items' => [['id_suku_cadang' => $this->partTerbatasId, 'jumlah' => 5]],
            ])
            ->assertStatus(409);

        $this->assertSame(0, DB::table('suku_cadang')->where('id', $this->partHabisId)->value('stok'));
        $this->assertSame(2, DB::table('suku_cadang')->where('id', $this->partTerbatasId)->value('stok'));
        $this->assertSame(0, DB::table('pemakaian_suku_cadang')->count());
    }

    public function test_non_admin_tidak_dapat_mengubah_status_menunggu_stok_atau_lanjutkan(): void
    {
        $this->actingAs($this->pelapor)
            ->postJson("/api/tiket/{$this->tiketId}/menunggu-stok", [])
            ->assertStatus(403);

        $this->actingAs($this->pelapor)
            ->postJson("/api/tiket/{$this->tiketId}/lanjutkan", [])
            ->assertStatus(403);
    }

    public function test_alur_lengkap_menunggu_stok_dan_lanjutkan_pekerjaan(): void
    {
        // Ubah status menjadi menunggu_stok_suku_cadang karena stok tidak mencukupi (tersedia 2, butuh 4)
        $response = $this->actingAs($this->admin)
            ->postJson("/api/tiket/{$this->tiketId}/menunggu-stok", [
                'id_suku_cadang' => $this->partTerbatasId,
                'jumlah_dibutuhkan' => 4,
                'catatan' => 'Butuh 2 unit tambahan',
            ])
            ->assertOk()
            ->assertJsonPath('status', 'menunggu_stok_suku_cadang')
            ->assertJsonPath('id_suku_cadang_tunggu', $this->partTerbatasId)
            ->assertJsonPath('jumlah_suku_cadang_tunggu', 4);

        $this->assertSame('menunggu_stok_suku_cadang', $response->json('status'));

        // Verifikasi catatan penundaan dan detail suku cadang tersimpan di riwayat_status_tiket
        $riwayatTunda = DB::table('riwayat_status_tiket')
            ->where('id_tiket', $this->tiketId)
            ->where('status_baru', 'menunggu_stok_suku_cadang')
            ->first();
        $this->assertNotNull($riwayatTunda);
        $this->assertSame('Butuh 2 unit tambahan', $riwayatTunda->catatan);
        $this->assertSame($this->partTerbatasId, (int) $riwayatTunda->id_suku_cadang);
        $this->assertSame('Lampu Proyektor', $riwayatTunda->nama_suku_cadang);
        $this->assertSame('unit', $riwayatTunda->satuan_suku_cadang);
        $this->assertSame(4, (int) $riwayatTunda->jumlah_dibutuhkan);
        $this->assertSame(2, (int) $riwayatTunda->stok_saat_penundaan);
        $this->assertSame($this->admin->id, (int) $riwayatTunda->diubah_oleh);
        $this->assertNotNull($riwayatTunda->waktu_dibuat);

        // Pastikan GET /api/tiket/{id} mengembalikan detail riwayat beserta nama_admin
        $detailSaatTunda = $this->actingAs($this->admin)
            ->getJson("/api/tiket/{$this->tiketId}")
            ->assertOk();
        $this->assertSame('Admin Sarpras Uji', $detailSaatTunda->json('riwayat.0.nama_admin'));
        $this->assertSame('Butuh 2 unit tambahan', $detailSaatTunda->json('riwayat.0.catatan'));
        $this->assertSame('Lampu Proyektor', $detailSaatTunda->json('riwayat.0.nama_suku_cadang'));
        $this->assertSame(4, $detailSaatTunda->json('riwayat.0.jumlah_dibutuhkan'));
        $this->assertSame(2, $detailSaatTunda->json('riwayat.0.stok_saat_penundaan'));

        // Saat menunggu stok, tidak bisa mencatat pemakaian atau menyelesaikan pekerjaan
        $this->actingAs($this->admin)
            ->postJson("/api/tiket/{$this->tiketId}/pemakaian", [
                'items' => [['id_suku_cadang' => $this->partTerbatasId, 'jumlah' => 1]],
            ])
            ->assertStatus(409);

        $this->actingAs($this->admin)
            ->postJson("/api/tiket/{$this->tiketId}/selesai", [
                'catatan_penyelesaian' => 'Selesai',
            ])
            ->assertStatus(409);

        // Tidak dapat melanjutkan pekerjaan selama stok masih kurang dari jumlah dibutuhkan
        $this->actingAs($this->admin)
            ->postJson("/api/tiket/{$this->tiketId}/lanjutkan")
            ->assertStatus(409);

        // Tambah stok suku cadang menjadi mencukupi (5 >= 4)
        DB::table('suku_cadang')->where('id', $this->partTerbatasId)->update(['stok' => 5]);

        // Lanjutkan pekerjaan kembali ke status dikerjakan
        $this->actingAs($this->admin)
            ->postJson("/api/tiket/{$this->tiketId}/lanjutkan")
            ->assertOk()
            ->assertJsonPath('status', 'dikerjakan')
            ->assertJsonPath('id_suku_cadang_tunggu', null);

        // Catat pemakaian 4 unit dan pastikan stok berkurang menjadi 1 (tidak negatif)
        $this->actingAs($this->admin)
            ->postJson("/api/tiket/{$this->tiketId}/pemakaian", [
                'items' => [['id_suku_cadang' => $this->partTerbatasId, 'jumlah' => 4, 'keterangan' => 'Penggantian lampu']],
            ])
            ->assertCreated();

        $this->assertSame(1, DB::table('suku_cadang')->where('id', $this->partTerbatasId)->value('stok'));

        // Selesaikan pekerjaan
        $this->actingAs($this->admin)
            ->postJson("/api/tiket/{$this->tiketId}/selesai", [
                'catatan_penyelesaian' => 'Lampu proyektor sudah diganti dan berfungsi normal.',
            ])
            ->assertOk()
            ->assertJsonPath('status', 'selesai')
            ->assertJsonPath('progres', 100);

        $riwayatStatuses = DB::table('riwayat_status_tiket')
            ->where('id_tiket', $this->tiketId)
            ->orderBy('id')
            ->pluck('status_baru')
            ->all();

        $this->assertSame(['menunggu_stok_suku_cadang', 'dikerjakan', 'selesai'], $riwayatStatuses);

        // Pastikan riwayat penundaan tetap tersimpan dan tidak terhapus setelah dilanjutkan & selesai
        $detailAkhir = $this->actingAs($this->admin)
            ->getJson("/api/tiket/{$this->tiketId}")
            ->assertOk();
        $this->assertCount(3, $detailAkhir->json('riwayat'));
        $this->assertSame('menunggu_stok_suku_cadang', $detailAkhir->json('riwayat.0.status_baru'));
        $this->assertSame('Butuh 2 unit tambahan', $detailAkhir->json('riwayat.0.catatan'));
        $this->assertSame(2, $detailAkhir->json('riwayat.0.stok_saat_penundaan'));
        $this->assertSame('Admin Sarpras Uji', $detailAkhir->json('riwayat.0.nama_admin'));
    }

    public function test_menunggu_stok_ditolak_jika_stok_cukup_dan_mendukung_tanpa_item(): void
    {
        // Stok partTerbatasId = 2, kebutuhan = 1 -> masih mencukupi -> 409
        $this->actingAs($this->admin)
            ->postJson("/api/tiket/{$this->tiketId}/menunggu-stok", [
                'id_suku_cadang' => $this->partTerbatasId,
                'jumlah_dibutuhkan' => 1,
            ])
            ->assertStatus(409);

        // Tanpa id_suku_cadang (hanya catatan) -> berhasil menunggu stok lalu lanjutkan
        $this->actingAs($this->admin)
            ->postJson("/api/tiket/{$this->tiketId}/menunggu-stok", [
                'catatan' => 'Menunggu suku cadang eksternal',
            ])
            ->assertOk()
            ->assertJsonPath('status', 'menunggu_stok_suku_cadang')
            ->assertJsonPath('id_suku_cadang_tunggu', null);

        $this->actingAs($this->admin)
            ->postJson("/api/tiket/{$this->tiketId}/lanjutkan")
            ->assertOk()
            ->assertJsonPath('status', 'dikerjakan');
    }
}
