<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DataMasterController extends Controller
{
    public function ruangan(Request $request): JsonResponse
    {
        $this->bolehMelihatLokasi($request);

        return response()->json(DB::table('ruangan')->orderBy('gedung')->orderBy('kode')->get());
    }

    public function fasilitas(Request $request, int $ruangan): JsonResponse
    {
        $this->bolehMelihatLokasi($request);
        abort_unless(DB::table('ruangan')->where('id', $ruangan)->exists(), 404);

        return response()->json(DB::table('fasilitas')->where('id_ruangan', $ruangan)->orderBy('nama')->get());
    }

    public function sukuCadang(Request $request): JsonResponse
    {
        abort_unless($request->user()->peran === 'admin_sarpras', 403);

        return response()->json(DB::table('suku_cadang')->orderBy('nama')->get());
    }

    public function ubahStok(Request $request, int $sukuCadang): JsonResponse
    {
        abort_unless($request->user()->peran === 'admin_sarpras', 403);
        $data = $request->validate([
            'stok' => 'required|integer|min:0|max:4294967295',
            'stok_sebelumnya' => 'required|integer|min:0|max:4294967295',
        ]);

        $komponen = DB::transaction(function () use ($sukuCadang, $data) {
            $query = DB::table('suku_cadang')->where('id', $sukuCadang);
            $komponen = $query->lockForUpdate()->first() ?? abort(404);
            abort_unless((int) $komponen->stok === (int) $data['stok_sebelumnya'], 409, 'Stok sudah berubah. Muat ulang stok sebelum menyimpan lagi.');

            $komponen->stok = (int) $data['stok'];
            $query->update(['stok' => $komponen->stok]);

            return $komponen;
        }, 3);

        return response()->json($komponen);
    }

    private function bolehMelihatLokasi(Request $request): void
    {
        abort_unless(in_array($request->user()->peran, ['mahasiswa', 'dosen', 'admin_sarpras'], true), 403);
    }
}

