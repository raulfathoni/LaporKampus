<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class TiketController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = DB::table('tiket')->orderByDesc('id');
        if ($user->peran !== 'admin_sarpras') {
            $this->pelapor($request);
            $query->where('id_pelapor', $user->id);
        }
        return response()->json($query->paginate(20));
    }

    public function store(Request $request): JsonResponse
    {
        $this->pelapor($request);
        $data = $request->validate([
            'id_fasilitas' => 'required|integer|exists:fasilitas,id',
            'deskripsi' => 'required|string|max:5000',
        ]);

        $id = DB::transaction(function () use ($data, $request) {
            $userId = $request->user()->id;
            $id = DB::table('tiket')->insertGetId($data + [
                'id_pelapor' => $userId,
                'nomor_tiket' => 'LK-'.Str::ulid(),
            ]);
            $this->riwayat($id, $userId, null, 'dilaporkan');

            return $id;
        });

        return response()->json($this->tiket($id), 201);
    }

    public function show(Request $request, int $tiket): JsonResponse
    {
        $data = $this->tiket($tiket);
        if ($request->user()->peran !== 'admin_sarpras') {
            $this->pelapor($request);
            abort_unless((int) $data->id_pelapor === (int) $request->user()->id, 403);
        }

        return response()->json([
            'tiket' => $data,
            'riwayat' => DB::table('riwayat_status_tiket')->where('id_tiket', $tiket)->orderBy('id')->get(),
            'kelengkapan' => DB::table('permintaan_kelengkapan_tiket')->where('id_tiket', $tiket)->orderBy('id')->get(),
            'pemakaian' => DB::table('pemakaian_suku_cadang')->where('id_tiket', $tiket)->orderBy('id')->get(),
        ]);
    }

    public function mintaKelengkapan(Request $request, int $tiket): JsonResponse
    {
        $this->admin($request);
        $data = $request->validate(['pesan' => 'required|string|max:5000']);
        $id = DB::transaction(function () use ($request, $tiket, $data) {
            $row = $this->tiket($tiket, true);
            abort_unless($row->status === 'dilaporkan' && $row->waktu_verifikasi === null, 409, 'Tiket sudah diverifikasi atau dikerjakan.');
            abort_if($this->adaPermintaanTerbuka($tiket), 409, 'Masih ada permintaan yang belum dijawab.');

            return DB::table('permintaan_kelengkapan_tiket')->insertGetId($data + [
                'id_tiket' => $tiket,
                'diminta_oleh' => $request->user()->id,
            ]);
        });
        return response()->json(['id' => $id], 201);
    }

    public function jawab(Request $request, int $tiket, int $permintaan): JsonResponse
    {
        $this->pelapor($request);
        $data = $request->validate(['jawaban' => 'required|string|max:5000']);
        DB::transaction(function () use ($request, $tiket, $permintaan, $data) {
            $row = $this->tiket($tiket, true);
            abort_unless((int) $row->id_pelapor === (int) $request->user()->id, 403);
            $query = DB::table('permintaan_kelengkapan_tiket')->where('id_tiket', $tiket)->where('id', $permintaan);
            abort_unless($query->exists(), 404);
            abort_unless($row->status === 'dilaporkan' && $row->waktu_verifikasi === null, 409);
            abort_unless($query->whereNull('waktu_dijawab')->update($data + ['waktu_dijawab' => now()]), 409, 'Permintaan sudah dijawab.');
        });
        return response()->json(['pesan' => 'Kelengkapan tersimpan.']);
    }

    public function verifikasi(Request $request, int $tiket): JsonResponse
    {
        $this->admin($request);
        return $this->ubah($tiket, function ($row) use ($request, $tiket) {
            abort_unless($row->status === 'dilaporkan' && $row->waktu_verifikasi === null, 409, 'Tiket sudah diverifikasi atau dikerjakan.');
            abort_if($this->adaPermintaanTerbuka($tiket), 409, 'Kelengkapan masih menunggu jawaban.');

            return ['diverifikasi_oleh' => $request->user()->id, 'waktu_verifikasi' => now()];
        });
    }

    public function kondisi(Request $request, int $tiket): JsonResponse
    {
        $this->admin($request);
        $data = $request->validate([
            'kondisi_suku_cadang' => 'required|in:belum_tersedia,tersedia,tidak_diperlukan',
        ]);

        return $this->ubah($tiket, function ($row) use ($data) {
            $this->siapDiperiksa($row);
            return $data;
        });
    }

    public function mulai(Request $request, int $tiket): JsonResponse
    {
        $this->admin($request);
        return $this->ubah($tiket, function ($row) use ($request, $tiket) {
            $this->siapDiperiksa($row);
            abort_unless(in_array($row->kondisi_suku_cadang, ['tersedia', 'tidak_diperlukan'], true), 409, 'Suku cadang masih menunggu konfirmasi.');
            $this->riwayat($tiket, $request->user()->id, $row->status, 'dikerjakan');

            return ['status' => 'dikerjakan'];
        });
    }

    public function pemakaian(Request $request, int $tiket): JsonResponse
    {
        $this->admin($request);
        $data = $request->validate([
            'items' => 'required|array|min:1|max:50',
            'items.*.id_suku_cadang' => 'required|integer|distinct|exists:suku_cadang,id',
            'items.*.jumlah' => 'required|integer|min:1|max:2147483647',
        ]);

        $hasil = DB::transaction(function () use ($request, $tiket, $data) {
            $row = $this->tiket($tiket, true);
            abort_unless($row->status === 'dikerjakan', 409, 'Tiket harus sedang dikerjakan.');

            $hasil = [];
            foreach (collect($data['items'])->sortBy('id_suku_cadang', SORT_NUMERIC) as $item) {
                $stok = DB::table('suku_cadang')->where('id', $item['id_suku_cadang']);
                $komponen = $stok->lockForUpdate()->first();
                abort_unless($komponen, 404);
                $jumlah = (int) $item['jumlah'];
                abort_if($komponen->stok < $jumlah, 409, "Stok {$komponen->nama} tidak cukup.");
                $id = DB::table('pemakaian_suku_cadang')->insertGetId([
                    'id_tiket' => $tiket,
                    'id_suku_cadang' => $komponen->id,
                    'dicatat_oleh' => $request->user()->id,
                    'jumlah' => $jumlah,
                ]);
                $stok->decrement('stok', $jumlah);
                $hasil[] = ['id' => $id, 'id_suku_cadang' => $komponen->id, 'jumlah' => $jumlah];
            }

            return $hasil;
        }, 3);

        return response()->json(['pemakaian' => $hasil], 201);
    }

    public function selesai(Request $request, int $tiket): JsonResponse
    {
        $this->admin($request);
        return $this->ubah($tiket, function ($row) use ($request, $tiket) {
            abort_unless($row->status === 'dikerjakan', 409, 'Tiket harus sedang dikerjakan.');
            $this->riwayat($tiket, $request->user()->id, $row->status, 'selesai');

            return ['status' => 'selesai', 'waktu_selesai' => now()];
        });
    }

    private function ubah(int $id, callable $perubahan): JsonResponse
    {
        $data = DB::transaction(function () use ($id, $perubahan) {
            $values = $perubahan($this->tiket($id, true));
            DB::table('tiket')->where('id', $id)->update($values);

            return $this->tiket($id);
        }, 3);
        return response()->json($data);
    }

    private function tiket(int $id, bool $kunci = false): object
    {
        $query = DB::table('tiket')->where('id', $id);
        if ($kunci) {
            $query->lockForUpdate();
        }
        return $query->first() ?? abort(404);
    }

    private function adaPermintaanTerbuka(int $id): bool
    {
        return DB::table('permintaan_kelengkapan_tiket')->where('id_tiket', $id)->whereNull('waktu_dijawab')->exists();
    }

    private function siapDiperiksa(object $tiket): void
    {
        abort_unless($tiket->status === 'dilaporkan' && $tiket->waktu_verifikasi !== null, 409, 'Tiket harus sudah diverifikasi dan belum dikerjakan.');
    }

    private function riwayat(int $id, int $aktor, ?string $asal, string $tujuan): void
    {
        DB::table('riwayat_status_tiket')->insert([
            'id_tiket' => $id,
            'diubah_oleh' => $aktor,
            'status_sebelumnya' => $asal,
            'status_baru' => $tujuan,
        ]);
    }

    private function pelapor(Request $request): void
    {
        abort_unless(in_array($request->user()->peran, ['mahasiswa', 'dosen'], true), 403);
    }

    private function admin(Request $request): void
    {
        abort_unless($request->user()->peran === 'admin_sarpras', 403);
    }
}

