<?php

namespace App\Http\Controllers;

use App\Support\NomorTiket;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class TiketController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = $this->tampilanTiket()->orderByDesc('tiket.id');
        if ($user->peran !== 'admin_sarpras') {
            $this->pelapor($request);
            $query->where('tiket.id_pelapor', $user->id);
        }
        return response()->json($query->paginate(20));
    }

    public function store(Request $request): JsonResponse
    {
        $this->pelapor($request);
        $data = $request->validate([
            'id_fasilitas' => 'nullable|integer|exists:fasilitas,id',
            'nama_fasilitas' => 'required_without:id_fasilitas|nullable|string|max:120',
            'gedung' => 'required_without:id_fasilitas|nullable|string|max:100',
            'ruangan' => 'required_without:id_fasilitas|nullable|string|max:30',
            'kategori' => ['nullable', Rule::in(['Elektrikal', 'Bangunan', 'Furniture', 'Internet', 'Kebersihan'])],
            'deskripsi' => 'required|string|max:5000',
            'foto' => 'sometimes|array|max:5',
            'foto.*' => 'required|image|mimes:jpeg,png,webp|max:4096',
        ]);

        $idFasilitas = $data['id_fasilitas'] ?? $this->cariFasilitas($data);
        $foto = [];
        $files = $request->file('foto', []);
        $simpanDiDatabase = config('filesystems.foto_tiket_database');
        if ($simpanDiDatabase && collect($files)->sum(fn ($file) => $file->getSize()) > 4_000_000) {
            throw ValidationException::withMessages(['foto' => 'Total foto maksimal 4 MB per laporan.']);
        }
        try {
            foreach ($files as $file) {
                $nama = mb_substr(basename(str_replace(chr(92), '/', $file->getClientOriginalName())), 0, 255);
                $mime = $file->getMimeType();
                $ukuran = $file->getSize();
                if ($simpanDiDatabase) {
                    $isi = $file->get();
                    abort_unless(is_string($isi), 500, 'Foto gagal dibaca.');
                    $foto[] = compact('nama', 'mime', 'ukuran') + [
                        'path' => 'database/'.Str::uuid(),
                        'isi_base64' => base64_encode($isi),
                    ];
                } else {
                    $path = $file->store('foto-tiket', 'local');
                    abort_unless($path, 500, 'Foto gagal disimpan.');
                    $foto[] = compact('path', 'nama', 'mime', 'ukuran');
                }
            }

            $id = DB::transaction(function () use ($data, $request, $idFasilitas, $foto) {
                $userId = $request->user()->id;
                $id = DB::table('tiket')->insertGetId([
                    'id_fasilitas' => $idFasilitas,
                    'deskripsi' => $data['deskripsi'],
                    'kategori' => $data['kategori'] ?? null,
                    'id_pelapor' => $userId,
                    'nomor_tiket' => 'TEMP-'.Str::ulid(),
                ]);
                DB::table('tiket')->where('id', $id)->update(['nomor_tiket' => NomorTiket::dariId($id)]);
                $this->riwayat($id, $userId, null, 'dilaporkan');
                foreach ($foto as $item) {
                    DB::table('foto_tiket')->insert($item + ['id_tiket' => $id]);
                }

                return $id;
            });
        } catch (Throwable $exception) {
            if (!$simpanDiDatabase) {
                Storage::disk('local')->delete(array_column($foto, 'path'));
            }
            throw $exception;
        }

        return response()->json($this->tampilanTiket()->where('tiket.id', $id)->first(), 201);
    }

    public function show(Request $request, int $tiket): JsonResponse
    {
        $data = $this->tampilanTiket()->where('tiket.id', $tiket)->first() ?? abort(404);
        $this->bolehMelihat($request, $data);

        return response()->json([
            'tiket' => $data,
            'riwayat' => DB::table('riwayat_status_tiket as rs')
                ->leftJoin('pengguna as adm', 'adm.id', '=', 'rs.diubah_oleh')
                ->where('rs.id_tiket', $tiket)
                ->orderBy('rs.id')
                ->get(['rs.*', 'adm.nama as nama_admin']),
            'kelengkapan' => DB::table('permintaan_kelengkapan_tiket')->where('id_tiket', $tiket)->orderBy('id')->get(),
            'pemakaian' => DB::table('pemakaian_suku_cadang as p')
                ->join('suku_cadang as s', 's.id', '=', 'p.id_suku_cadang')
                ->where('p.id_tiket', $tiket)->orderBy('p.id')
                ->get(['p.*', 's.nama as nama_suku_cadang', 's.satuan']),
            'foto' => DB::table('foto_tiket')->where('id_tiket', $tiket)->orderBy('id')
                ->get(['id', 'nama', 'mime', 'ukuran'])->map(function ($foto) use ($tiket) {
                    $foto->url = "/api/tiket/{$tiket}/foto/{$foto->id}";
                    return $foto;
                }),
        ]);
    }

    public function foto(Request $request, int $tiket, int $foto): StreamedResponse
    {
        $this->bolehMelihat($request, $this->tiket($tiket));
        $file = DB::table('foto_tiket')->where('id_tiket', $tiket)->where('id', $foto)->first() ?? abort(404);
        $headers = [
            'Content-Type' => $file->mime,
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ];
        if (($file->isi_base64 ?? null) !== null) {
            $isi = base64_decode($file->isi_base64, true);
            abort_unless(is_string($isi), 404);

            return response()->stream(static function () use ($isi): void {
                echo $isi;
            }, 200, $headers);
        }

        $disk = Storage::disk('local');
        abort_unless($disk->exists($file->path), 404);

        return $disk->response($file->path, null, $headers);
    }

    private function tampilanTiket(): Builder
    {
        return DB::table('tiket')
            ->join('fasilitas as f', 'f.id', '=', 'tiket.id_fasilitas')
            ->join('ruangan as r', 'r.id', '=', 'f.id_ruangan')
            ->join('pengguna as p', 'p.id', '=', 'tiket.id_pelapor')
            ->leftJoin('suku_cadang as sc_tunggu', 'sc_tunggu.id', '=', 'tiket.id_suku_cadang_tunggu')
            ->select('tiket.*', 'f.nama as nama_fasilitas', 'r.id as id_ruangan', 'r.gedung',
                'r.kode as kode_ruangan', 'r.nama as nama_ruangan',
                'p.nama as nama_pelapor', 'p.surel as surel_pelapor', 'p.peran as peran_pelapor',
                'sc_tunggu.nama as nama_suku_cadang_tunggu',
                'sc_tunggu.satuan as satuan_suku_cadang_tunggu',
                'sc_tunggu.stok as stok_suku_cadang_tunggu')
            ->selectRaw('CASE WHEN EXISTS (SELECT 1 FROM permintaan_kelengkapan_tiket k WHERE k.id_tiket = tiket.id AND k.waktu_dijawab IS NULL) THEN 1 ELSE 0 END as menunggu_kelengkapan');
    }

    private function cariFasilitas(array $data): int
    {
        $ids = DB::table('fasilitas as f')->join('ruangan as r', 'r.id', '=', 'f.id_ruangan')
            ->where('f.nama', $data['nama_fasilitas'])->where('r.gedung', $data['gedung'])
            ->where('r.kode', $data['ruangan'])->limit(2)->pluck('f.id');

        if ($ids->count() !== 1) {
            throw ValidationException::withMessages([
                'nama_fasilitas' => 'Fasilitas tidak ditemukan atau memiliki nama ganda di ruangan ini. Pilih fasilitas dari daftar.',
            ]);
        }

        return (int) $ids->first();
    }

    private function bolehMelihat(Request $request, object $data): void
    {
        if ($request->user()->peran !== 'admin_sarpras') {
            $this->pelapor($request);
            abort_unless((int) $data->id_pelapor === (int) $request->user()->id, 403);
        }
    }

    public function mintaKelengkapan(Request $request, int $tiket): JsonResponse
    {
        $this->admin($request);
        $data = $request->validate(['pesan' => 'required|string|max:5000']);
        $id = DB::transaction(function () use ($request, $tiket, $data) {
            $row = $this->tiket($tiket, true);
            abort_unless($row->waktu_penolakan === null && $row->status === 'dilaporkan' && $row->waktu_verifikasi === null, 409, 'Tiket sudah diverifikasi atau dikerjakan.');
            abort_if($this->adaPermintaanTerbuka($tiket), 409, 'Masih ada permintaan yang belum dijawab.');

            $id = DB::table('permintaan_kelengkapan_tiket')->insertGetId($data + [
                'id_tiket' => $tiket,
                'diminta_oleh' => $request->user()->id,
            ]);
            $this->riwayat($tiket, $request->user()->id, $row->status, 'menunggu_kelengkapan', [
                'catatan' => $data['pesan'],
            ]);

            return $id;
        });
        return response()->json(['id' => $id], 201);
    }


public function jawab(Request $request, int $tiket, int $permintaan): JsonResponse
{
    $this->pelapor($request);

    $data = $request->validate([
        'jawaban' => 'nullable|string|max:5000',
        'foto' => 'sometimes|array|max:5',
        'foto.*' => 'required|image|mimes:jpeg,png,webp|max:4096',
    ]);

    $foto = [];

    try {
        DB::transaction(function () use ($request, $tiket, $permintaan, $data, &$foto) {
            $row = $this->tiket($tiket, true);

            abort_unless(
                (int) $row->id_pelapor === (int) $request->user()->id,
                403
            );

            $query = DB::table('permintaan_kelengkapan_tiket')
                ->where('id_tiket', $tiket)
                ->where('id', $permintaan);

            abort_unless($query->exists(), 404);

            abort_unless(
                $row->waktu_penolakan === null &&
                $row->status === 'dilaporkan' &&
                $row->waktu_verifikasi === null,
                409
            );

            $jawaban = trim((string) ($data['jawaban'] ?? ''));
            $files = $request->file('foto', []);

            abort_if(
                $jawaban === '' && count($files) === 0,
                422,
                'Isi informasi tambahan atau unggah minimal satu foto.'
            );

            $jumlahFotoSaatIni = DB::table('foto_tiket')
                ->where('id_tiket', $tiket)
                ->count();

            abort_if(
                $jumlahFotoSaatIni + count($files) > 5,
                422,
                'Maksimal 5 foto bukti untuk satu laporan.'
            );

            foreach ($files as $file) {
                $nama = mb_substr(
                    basename(str_replace(chr(92), '/', $file->getClientOriginalName())),
                    0,
                    255
                );

                $mime = $file->getMimeType();
                $ukuran = $file->getSize();
                $path = $file->store('foto-tiket', 'local');

                abort_unless($path, 500, 'Foto gagal disimpan.');

                $foto[] = compact('path', 'nama', 'mime', 'ukuran');
            }

            $jawabanData = [
                'jawaban' => $jawaban !== ''
                    ? $jawaban
                    : 'Foto bukti tambahan telah dilampirkan.',
                'waktu_dijawab' => now(),
            ];

            abort_unless(
                $query->whereNull('waktu_dijawab')->update($jawabanData),
                409,
                'Permintaan sudah dijawab.'
            );

            foreach ($foto as $item) {
                DB::table('foto_tiket')->insert(
                    $item + ['id_tiket' => $tiket]
                );
            }

            $catatanRiwayat = $jawaban !== ''
                ? $jawaban
                : 'Foto bukti tambahan telah dilampirkan.';

            if (count($foto) > 0) {
                $catatanRiwayat .= ' (' . count($foto) . ' foto tambahan)';
            }

            $this->riwayat(
                $tiket,
                $request->user()->id,
                'menunggu_kelengkapan',
                'dilaporkan',
                ['catatan' => $catatanRiwayat]
            );
        });
    } catch (Throwable $exception) {
        Storage::disk('local')->delete(array_column($foto, 'path'));
        throw $exception;
    }

    return response()->json([
        'pesan' => 'Kelengkapan tersimpan.',
        'jumlah_foto' => count($foto),
    ]);
}

    public function verifikasi(Request $request, int $tiket): JsonResponse
    {
        $this->admin($request);
        return $this->ubah($tiket, function ($row) use ($request, $tiket) {
            abort_unless($row->waktu_penolakan === null && $row->status === 'dilaporkan' && $row->waktu_verifikasi === null, 409, 'Tiket sudah diverifikasi atau dikerjakan.');
            abort_if($this->adaPermintaanTerbuka($tiket), 409, 'Kelengkapan masih menunggu jawaban.');
            $this->riwayat($tiket, $request->user()->id, $row->status, 'dilaporkan', [
                'catatan' => 'Laporan telah diverifikasi oleh Admin Sarpras.',
            ]);

            return ['diverifikasi_oleh' => $request->user()->id, 'waktu_verifikasi' => now()];
        });
    }

    public function kondisi(Request $request, int $tiket): JsonResponse
    {
        $this->admin($request);
        $data = $request->validate([
            'kondisi_suku_cadang' => 'required|in:belum_tersedia,tersedia,tidak_diperlukan',
        ]);

        return $this->ubah($tiket, function ($row) use ($request, $tiket, $data) {
            $this->siapDiperiksa($row);
            $statusBaru = $data['kondisi_suku_cadang'] === 'belum_tersedia'
                ? 'menunggu_suku_cadang'
                : 'dilaporkan';
            $catatan = match ($data['kondisi_suku_cadang']) {
                'belum_tersedia' => 'Suku cadang belum tersedia sebelum perbaikan dimulai.',
                'tersedia' => 'Kondisi suku cadang: Tersedia.',
                default => 'Kondisi suku cadang: Tidak Diperlukan.',
            };
            $this->riwayat($tiket, $request->user()->id, $row->status, $statusBaru, [
                'catatan' => $catatan,
            ]);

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

    public function menungguStok(Request $request, int $tiket): JsonResponse
    {
        $this->admin($request);
        $data = $request->validate([
            'id_suku_cadang' => 'nullable|integer|exists:suku_cadang,id',
            'jumlah_dibutuhkan' => 'nullable|integer|min:1|max:2147483647',
            'catatan' => 'nullable|string|max:5000',
        ]);

        return $this->ubah($tiket, function ($row) use ($request, $tiket, $data) {
            $this->sedangDikerjakan($row);
            $idSukuCadang = $data['id_suku_cadang'] ?? null;
            $jumlahDibutuhkan = null;
            $namaSukuCadang = null;
            $satuanSukuCadang = null;
            $stokSaatPenundaan = null;
            $catatan = isset($data['catatan']) && trim($data['catatan']) !== '' ? trim($data['catatan']) : null;

            if ($idSukuCadang !== null) {
                $komponen = DB::table('suku_cadang')->where('id', $idSukuCadang)->lockForUpdate()->first();
                abort_unless($komponen, 404);
                $jumlahDibutuhkan = (int) ($data['jumlah_dibutuhkan'] ?? 1);
                abort_if(
                    $komponen->stok >= $jumlahDibutuhkan,
                    409,
                    "Stok {$komponen->nama} masih mencukupi ({$komponen->stok} {$komponen->satuan})."
                );
                $namaSukuCadang = $komponen->nama;
                $satuanSukuCadang = $komponen->satuan;
                $stokSaatPenundaan = (int) $komponen->stok;
            }

            $this->riwayat($tiket, $request->user()->id, $row->status, 'menunggu_stok_suku_cadang', [
                'catatan' => $catatan,
                'id_suku_cadang' => $idSukuCadang,
                'nama_suku_cadang' => $namaSukuCadang,
                'satuan_suku_cadang' => $satuanSukuCadang,
                'jumlah_dibutuhkan' => $jumlahDibutuhkan,
                'stok_saat_penundaan' => $stokSaatPenundaan,
            ]);

            return [
                'status' => 'menunggu_stok_suku_cadang',
                'kondisi_suku_cadang' => 'belum_tersedia',
                'id_suku_cadang_tunggu' => $idSukuCadang,
                'jumlah_suku_cadang_tunggu' => $jumlahDibutuhkan,
                'catatan_tunggu_stok' => $catatan,
            ];
        });
    }

    public function lanjutkan(Request $request, int $tiket): JsonResponse
    {
        $this->admin($request);

        return $this->ubah($tiket, function ($row) use ($request, $tiket) {
            abort_unless(
                $row->waktu_penolakan === null && $row->status === 'menunggu_stok_suku_cadang',
                409,
                'Tiket tidak sedang menunggu stok suku cadang.'
            );

            $catatanLanjut = 'Pekerjaan dilanjutkan kembali.';
            if ($row->id_suku_cadang_tunggu !== null) {
                $komponen = DB::table('suku_cadang')->where('id', $row->id_suku_cadang_tunggu)->lockForUpdate()->first();
                abort_unless($komponen, 404);
                $jumlahDibutuhkan = (int) ($row->jumlah_suku_cadang_tunggu ?? 1);
                abort_if(
                    $komponen->stok < $jumlahDibutuhkan,
                    409,
                    "Stok {$komponen->nama} masih belum mencukupi (tersedia {$komponen->stok} {$komponen->satuan}, dibutuhkan {$jumlahDibutuhkan} {$komponen->satuan})."
                );
                $catatanLanjut = "Pekerjaan dilanjutkan setelah stok {$komponen->nama} tersedia ({$komponen->stok} {$komponen->satuan}).";
            }

            $this->riwayat($tiket, $request->user()->id, $row->status, 'dikerjakan', [
                'catatan' => $catatanLanjut,
            ]);

            return [
                'status' => 'dikerjakan',
                'kondisi_suku_cadang' => 'tersedia',
                'id_suku_cadang_tunggu' => null,
                'jumlah_suku_cadang_tunggu' => null,
                'catatan_tunggu_stok' => null,
            ];
        });
    }

    public function pemakaian(Request $request, int $tiket): JsonResponse
    {
        $this->admin($request);
        $items = $this->validasiPemakaian($request, true)['items'];
        $hasil = DB::transaction(function () use ($request, $tiket, $items) {
            $this->sedangDikerjakan($this->tiket($tiket, true));

            return $this->simpanPemakaian($tiket, $request->user()->id, $items);
        }, 3);

        return response()->json(['pemakaian' => $hasil], 201);
    }

 
public function tolak(Request $request, int $tiket): JsonResponse
{
    $this->admin($request);

    $data = $request->validate([
        'alasan_penolakan' => 'required|string|max:5000'
    ]);

    return $this->ubah($tiket, function ($row) use ($request, $tiket, $data) {
        abort_unless(
            $row->waktu_penolakan === null
            && $row->status === 'dilaporkan'
            && $row->waktu_verifikasi === null,
            409,
            'Hanya tiket yang belum diverifikasi dapat ditolak.'
        );

        $this->riwayat(
            $tiket,
            $request->user()->id,
            $row->status,
            'ditolak',
            [
                'catatan' => $data['alasan_penolakan'],
            ]
        );

        return $data + [
            'status' => 'ditolak',
            'ditolak_oleh' => $request->user()->id,
            'waktu_penolakan' => now()
        ];
    });
}


    public function progres(Request $request, int $tiket): JsonResponse
    {
        $this->admin($request);
        $data = $request->validate(['progres' => 'required|integer|min:0|max:99']);

        return $this->ubah($tiket, function ($row) use ($data) {
            $this->sedangDikerjakan($row);

            return $data;
        });
    }

    public function selesai(Request $request, int $tiket): JsonResponse
    {
        $this->admin($request);
        $data = $this->validasiPemakaian($request, false);

        return $this->ubah($tiket, function ($row) use ($request, $tiket, $data) {
            $this->sedangDikerjakan($row);
            $aktor = $request->user()->id;
            $this->simpanPemakaian($tiket, $aktor, $data['items'] ?? []);
            $this->riwayat($tiket, $aktor, $row->status, 'selesai');

            return [
                'status' => 'selesai',
                'waktu_selesai' => now(),
                'progres' => 100,
                'catatan_penyelesaian' => $data['catatan_penyelesaian'] ?? null,
            ];
        });
    }

    private function validasiPemakaian(Request $request, bool $wajib): array
    {
        $rules = [
            'items' => ($wajib ? 'required' : 'sometimes').'|array|min:1|max:50',
            'items.*.id_suku_cadang' => 'required|integer|distinct|exists:suku_cadang,id',
            'items.*.jumlah' => 'required|integer|min:1|max:2147483647',
            'items.*.keterangan' => 'nullable|string|max:5000',
        ];
        if (!$wajib) {
            $rules['catatan_penyelesaian'] = 'nullable|string|max:5000';
        }

        return $request->validate($rules);
    }

    private function sedangDikerjakan(object $tiket): void
    {
        abort_unless($tiket->status === 'dikerjakan', 409, 'Tiket harus sedang dikerjakan.');
    }

    private function simpanPemakaian(int $tiket, int $aktor, array $items): array
    {
        $hasil = [];
        foreach (collect($items)->sortBy('id_suku_cadang', SORT_NUMERIC) as $item) {
            $stok = DB::table('suku_cadang')->where('id', $item['id_suku_cadang']);
            $komponen = $stok->lockForUpdate()->first();
            abort_unless($komponen, 404);
            $jumlah = (int) $item['jumlah'];
            abort_if($komponen->stok <= 0, 409, "Stok {$komponen->nama} habis.");
            abort_if($komponen->stok < $jumlah, 409, "Stok {$komponen->nama} tidak cukup.");
            $id = DB::table('pemakaian_suku_cadang')->insertGetId([
                'id_tiket' => $tiket,
                'id_suku_cadang' => $komponen->id,
                'dicatat_oleh' => $aktor,
                'jumlah' => $jumlah,
                'keterangan' => $item['keterangan'] ?? null,
            ]);
            $affected = DB::table('suku_cadang')
                ->where('id', $komponen->id)
                ->where('stok', '>=', $jumlah)
                ->decrement('stok', $jumlah);
            abort_unless($affected === 1, 409, "Stok {$komponen->nama} tidak cukup.");
            $hasil[] = ['id' => $id, 'id_suku_cadang' => $komponen->id, 'jumlah' => $jumlah];
        }

        return $hasil;
    }

    private function ubah(int $id, callable $perubahan): JsonResponse
    {
        $data = DB::transaction(function () use ($id, $perubahan) {
            $values = $perubahan($this->tiket($id, true));
            DB::table('tiket')->where('id', $id)->update($values);

            return $this->tampilanTiket()->where('tiket.id', $id)->first();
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
        abort_unless($tiket->waktu_penolakan === null && $tiket->status === 'dilaporkan' && $tiket->waktu_verifikasi !== null, 409, 'Tiket harus sudah diverifikasi dan belum dikerjakan.');
    }

    private function riwayat(int $id, int $aktor, ?string $asal, string $tujuan, array $extra = []): void
    {
        DB::table('riwayat_status_tiket')->insert(array_merge([
            'id_tiket' => $id,
            'diubah_oleh' => $aktor,
            'status_sebelumnya' => $asal,
            'status_baru' => $tujuan,
        ], $extra));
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

