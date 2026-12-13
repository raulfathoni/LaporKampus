<?php

namespace Tests\Feature\Concerns;

use App\Models\Pengguna;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

trait WithLaporKampusSchema
{
    public static function setUpBeforeClass(): void
    {
        parent::setUpBeforeClass();
        @class_exists(\Illuminate\Session\ArraySessionHandler::class);
    }

    protected function initLaporKampusDatabase(): array
    {
        config([
            'database.default' => 'sqlite',
            'database.connections.sqlite.database' => ':memory:',
        ]);
        DB::purge('sqlite');
        DB::reconnect('sqlite');

        $this->createBaseTables();

        (require database_path('migrations/2026_12_09_000001_tambah_kondisi_suku_cadang.php'))->up();
        (require database_path('migrations/2026_12_12_000001_sesuaikan_data_tiket_dengan_frontend.php'))->up();
        (require database_path('migrations/2026_12_13_000001_tambah_status_menunggu_stok_suku_cadang.php'))->up();
        (require database_path('migrations/2026_12_13_000002_tambah_detail_riwayat_status_tiket.php'))->up();
        (require database_path('migrations/2026_12_13_000003_perluas_status_riwayat_tiket.php'))->up();

        $mahasiswaId = DB::table('pengguna')->insertGetId([
            'nama' => 'Mahasiswa Uji',
            'surel' => 'mahasiswa.uji@laporkampus.ac.id',
            'kata_sandi' => bcrypt('PassUji123!'),
            'peran' => 'mahasiswa',
        ]);
        $dosenId = DB::table('pengguna')->insertGetId([
            'nama' => 'Dosen Uji',
            'surel' => 'dosen.uji@laporkampus.ac.id',
            'kata_sandi' => bcrypt('PassUji123!'),
            'peran' => 'dosen',
        ]);
        $adminId = DB::table('pengguna')->insertGetId([
            'nama' => 'Admin Sarpras Uji',
            'surel' => 'admin.uji@laporkampus.ac.id',
            'kata_sandi' => bcrypt('PassUji123!'),
            'peran' => 'admin_sarpras',
        ]);
        $kabagId = DB::table('pengguna')->insertGetId([
            'nama' => 'Kabag Umum Uji',
            'surel' => 'kabag.uji@laporkampus.ac.id',
            'kata_sandi' => bcrypt('PassUji123!'),
            'peran' => 'kepala_bagian_umum',
        ]);

        $ruangan1Id = DB::table('ruangan')->insertGetId([
            'gedung' => 'Gedung A',
            'kode' => 'A101',
            'nama' => 'Ruang Kuliah A101',
        ]);
        $ruangan2Id = DB::table('ruangan')->insertGetId([
            'gedung' => 'Gedung B',
            'kode' => 'B201',
            'nama' => 'Lab Komputer B201',
        ]);

        $fasilitas1Id = DB::table('fasilitas')->insertGetId([
            'id_ruangan' => $ruangan1Id,
            'kode' => 'PRY-A101',
            'nama' => 'Proyektor',
        ]);
        $fasilitas2Id = DB::table('fasilitas')->insertGetId([
            'id_ruangan' => $ruangan2Id,
            'kode' => 'AC-B201',
            'nama' => 'AC Ruang',
        ]);

        $partTersediaId = DB::table('suku_cadang')->insertGetId([
            'kode' => 'LMP-01',
            'nama' => 'Lampu Proyektor',
            'satuan' => 'unit',
            'stok' => 5,
        ]);
        $partHabisId = DB::table('suku_cadang')->insertGetId([
            'kode' => 'KBL-01',
            'nama' => 'Kabel HDMI',
            'satuan' => 'unit',
            'stok' => 0,
        ]);

        return [
            'mahasiswa' => Pengguna::findOrFail($mahasiswaId),
            'dosen' => Pengguna::findOrFail($dosenId),
            'admin' => Pengguna::findOrFail($adminId),
            'kabag' => Pengguna::findOrFail($kabagId),
            'ruangan1_id' => $ruangan1Id,
            'ruangan2_id' => $ruangan2Id,
            'fasilitas1_id' => $fasilitas1Id,
            'fasilitas2_id' => $fasilitas2Id,
            'part_tersedia_id' => $partTersediaId,
            'part_habis_id' => $partHabisId,
        ];
    }

    private function createBaseTables(): void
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
}
