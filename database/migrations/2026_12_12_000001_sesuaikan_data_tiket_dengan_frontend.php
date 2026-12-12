<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tiket', function (Blueprint $table) {
            $table->string('kategori', 30)->nullable();
            $table->unsignedTinyInteger('progres')->nullable();
            $table->text('catatan_penyelesaian')->nullable();
            $table->text('alasan_penolakan')->nullable();
            $table->unsignedBigInteger('ditolak_oleh')->nullable();
            $table->dateTime('waktu_penolakan')->nullable();
        });

        Schema::table('tiket', function (Blueprint $table) {
            $table->foreign('ditolak_oleh')->references('id')->on('pengguna')->restrictOnDelete();
        });

        Schema::table('pemakaian_suku_cadang', function (Blueprint $table) {
            $table->text('keterangan')->nullable();
        });

        Schema::create('foto_tiket', function (Blueprint $table) {
            $table->id();
            $table->foreignId('id_tiket')->constrained('tiket')->restrictOnDelete();
            $table->string('path');
            $table->string('nama');
            $table->string('mime', 80);
            $table->unsignedInteger('ukuran');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('foto_tiket');
        Schema::table('pemakaian_suku_cadang', function (Blueprint $table) {
            $table->dropColumn('keterangan');
        });
        Schema::table('tiket', function (Blueprint $table) {
            $table->dropForeign(['ditolak_oleh']);
        });
        Schema::table('tiket', function (Blueprint $table) {
            $table->dropColumn(['kategori', 'progres', 'catatan_penyelesaian', 'alasan_penolakan', 'ditolak_oleh', 'waktu_penolakan']);
        });
    }
};
