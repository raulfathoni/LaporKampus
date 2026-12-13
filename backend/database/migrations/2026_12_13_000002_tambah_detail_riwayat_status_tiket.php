<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('riwayat_status_tiket', function (Blueprint $table) {
            $table->text('catatan')->nullable();
            $table->unsignedBigInteger('id_suku_cadang')->nullable();
            $table->string('nama_suku_cadang', 120)->nullable();
            $table->string('satuan_suku_cadang', 30)->nullable();
            $table->unsignedInteger('jumlah_dibutuhkan')->nullable();
            $table->unsignedInteger('stok_saat_penundaan')->nullable();

            $table->foreign('id_suku_cadang')
                ->references('id')
                ->on('suku_cadang')
                ->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('riwayat_status_tiket', function (Blueprint $table) {
            $table->dropForeign(['id_suku_cadang']);
            $table->dropColumn([
                'catatan',
                'id_suku_cadang',
                'nama_suku_cadang',
                'satuan_suku_cadang',
                'jumlah_dibutuhkan',
                'stok_saat_penundaan',
            ]);
        });
    }
};
