<?php

namespace App\Http\Controllers;

use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RekapController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        abort_unless($request->user()->peran === 'kepala_bagian_umum', 403);
        $data = $request->validate(['bulan' => 'required|date_format:Y-m']);
        $awal = CarbonImmutable::createFromFormat('!Y-m', $data['bulan'], config('app.timezone'));
        $akhir = $awal->addMonth();
        $tiket = DB::table('tiket')->where('waktu_dibuat', '>=', $awal)->where('waktu_dibuat', '<', $akhir);
        $fasilitas = (clone $tiket)
            ->join('fasilitas', 'fasilitas.id', '=', 'tiket.id_fasilitas')
            ->join('ruangan', 'ruangan.id', '=', 'fasilitas.id_ruangan')
            ->select(
                'fasilitas.id as id_fasilitas',
                'fasilitas.kode',
                'fasilitas.nama',
                'ruangan.gedung',
                'ruangan.kode as kode_ruangan'
            )
            ->selectRaw('COUNT(*) AS jumlah')
            ->groupBy(
                'fasilitas.id',
                'fasilitas.kode',
                'fasilitas.nama',
                'ruangan.gedung',
                'ruangan.kode'
            )
            ->orderByDesc('jumlah')
            ->orderBy('fasilitas.id')
            ->get();

        $pemakaian = DB::table('pemakaian_suku_cadang as p')
            ->join('suku_cadang as s', 's.id', '=', 'p.id_suku_cadang')
            ->where('p.waktu_pemakaian', '>=', $awal)->where('p.waktu_pemakaian', '<', $akhir)
            ->select('s.id', 's.kode', 's.nama', 's.satuan')
            ->selectRaw('SUM(p.jumlah) AS jumlah')
            ->groupBy('s.id', 's.kode', 's.nama', 's.satuan')->orderBy('s.id')->get();

        $kategori = (clone $tiket)->select('kategori')->selectRaw('COUNT(*) AS jumlah')
            ->groupBy('kategori')->orderBy('kategori')->get();

        return response()->json([
            'bulan' => $data['bulan'],
            'laporan_masuk' => $tiket->count(),
            'status_laporan_masuk' => (clone $tiket)->whereNull('waktu_penolakan')->select('status')->selectRaw('COUNT(*) AS jumlah')->groupBy('status')->pluck('jumlah', 'status'),
            'perbaikan_selesai' => DB::table('tiket')->where('waktu_selesai', '>=', $awal)->where('waktu_selesai', '<', $akhir)->count(),
            'fasilitas' => $fasilitas,
            'kategori' => $kategori,
            'laporan_ditolak' => (clone $tiket)->whereNotNull('waktu_penolakan')->count(),
            'pemakaian_suku_cadang' => $pemakaian,
        ]);
    }
}

