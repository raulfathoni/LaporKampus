<?php

use App\Support\NomorTiket;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        DB::transaction(function () {
            // Free any canonical number that an older ticket used for a different ID.
            DB::table('tiket')->select('id', 'nomor_tiket')->lockForUpdate()->chunkById(200, function ($tickets) {
                foreach ($tickets as $ticket) {
                    if ($ticket->nomor_tiket !== NomorTiket::dariId($ticket->id)) {
                        $this->ubahNomor($ticket->id, 'NORMALISASI-'.Str::ulid());
                    }
                }
            });

            DB::table('tiket')->select('id')->where('nomor_tiket', 'like', 'NORMALISASI-%')
                ->chunkById(200, function ($tickets) {
                    foreach ($tickets as $ticket) {
                        $this->ubahNomor($ticket->id, NomorTiket::dariId($ticket->id));
                    }
                });
        }, 3);
    }

    public function down(): void
    {
        // Ticket numbers are permanent references once issued.
    }

    private function ubahNomor(int|string $id, string $nomor): void
    {
        DB::table('tiket')->where('id', $id)->update([
            'nomor_tiket' => $nomor,
            'waktu_diperbarui' => DB::raw('waktu_diperbarui'),
        ]);
    }
};
