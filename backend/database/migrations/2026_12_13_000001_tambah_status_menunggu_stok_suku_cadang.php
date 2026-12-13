<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            DB::statement(
                "ALTER TABLE tiket MODIFY COLUMN status ENUM('dilaporkan','dikerjakan','menunggu_stok_suku_cadang','selesai') NOT NULL DEFAULT 'dilaporkan'"
            );
            DB::statement(
                "ALTER TABLE riwayat_status_tiket MODIFY COLUMN status_sebelumnya ENUM('dilaporkan','dikerjakan','menunggu_stok_suku_cadang','selesai') NULL"
            );
            DB::statement(
                "ALTER TABLE riwayat_status_tiket MODIFY COLUMN status_baru ENUM('dilaporkan','dikerjakan','menunggu_stok_suku_cadang','selesai') NOT NULL"
            );
        }

        Schema::table('tiket', function (Blueprint $table) {
            $table->unsignedBigInteger('id_suku_cadang_tunggu')->nullable();
            $table->unsignedInteger('jumlah_suku_cadang_tunggu')->nullable();
            $table->text('catatan_tunggu_stok')->nullable();

            $table->foreign('id_suku_cadang_tunggu')
                ->references('id')
                ->on('suku_cadang')
                ->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('tiket', function (Blueprint $table) {
            $table->dropForeign(['id_suku_cadang_tunggu']);
            $table->dropColumn([
                'id_suku_cadang_tunggu',
                'jumlah_suku_cadang_tunggu',
                'catatan_tunggu_stok',
            ]);
        });

        if (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            DB::table('tiket')
                ->where('status', 'menunggu_stok_suku_cadang')
                ->update(['status' => 'dikerjakan']);
            DB::table('riwayat_status_tiket')
                ->where('status_sebelumnya', 'menunggu_stok_suku_cadang')
                ->update(['status_sebelumnya' => 'dikerjakan']);
            DB::table('riwayat_status_tiket')
                ->where('status_baru', 'menunggu_stok_suku_cadang')
                ->update(['status_baru' => 'dikerjakan']);

            DB::statement(
                "ALTER TABLE tiket MODIFY COLUMN status ENUM('dilaporkan','dikerjakan','selesai') NOT NULL DEFAULT 'dilaporkan'"
            );
            DB::statement(
                "ALTER TABLE riwayat_status_tiket MODIFY COLUMN status_sebelumnya ENUM('dilaporkan','dikerjakan','selesai') NULL"
            );
            DB::statement(
                "ALTER TABLE riwayat_status_tiket MODIFY COLUMN status_baru ENUM('dilaporkan','dikerjakan','selesai') NOT NULL"
            );
        }
    }
};
