<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('foto_tiket', function (Blueprint $table) {
            $table->mediumText('isi_base64')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('foto_tiket', function (Blueprint $table) {
            $table->dropColumn('isi_base64');
        });
    }
};
