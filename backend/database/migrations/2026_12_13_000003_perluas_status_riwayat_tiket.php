<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            // Append new labels to keep the existing ENUM positions on TiDB.
            DB::statement(
                "ALTER TABLE riwayat_status_tiket MODIFY COLUMN status_sebelumnya ENUM('dilaporkan','dikerjakan','menunggu_stok_suku_cadang','selesai','menunggu_kelengkapan','menunggu_suku_cadang','ditolak') NULL"
            );
            DB::statement(
                "ALTER TABLE riwayat_status_tiket MODIFY COLUMN status_baru ENUM('dilaporkan','dikerjakan','menunggu_stok_suku_cadang','selesai','menunggu_kelengkapan','menunggu_suku_cadang','ditolak') NOT NULL"
            );
        }
    }

    public function down(): void
    {
        if (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            DB::table('riwayat_status_tiket')
                ->whereIn('status_sebelumnya', ['menunggu_kelengkapan', 'menunggu_suku_cadang', 'ditolak'])
                ->update(['status_sebelumnya' => 'dilaporkan']);
            DB::table('riwayat_status_tiket')
                ->whereIn('status_baru', ['menunggu_kelengkapan', 'menunggu_suku_cadang', 'ditolak'])
                ->update(['status_baru' => 'dilaporkan']);

            DB::statement(
                "ALTER TABLE riwayat_status_tiket MODIFY COLUMN status_sebelumnya ENUM('dilaporkan','dikerjakan','menunggu_stok_suku_cadang','selesai') NULL"
            );
            DB::statement(
                "ALTER TABLE riwayat_status_tiket MODIFY COLUMN status_baru ENUM('dilaporkan','dikerjakan','menunggu_stok_suku_cadang','selesai') NOT NULL"
            );
        }
    }
};
