<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('tiket', function (Blueprint $table) {
            $table->enum('kondisi_suku_cadang', [
                'belum_dicek', 'belum_tersedia', 'tersedia', 'tidak_diperlukan',
            ])->default('belum_dicek');
        });
    }

    public function down(): void
    {
        Schema::table('tiket', function (Blueprint $table) {
            $table->dropColumn('kondisi_suku_cadang');
        });
    }
};

