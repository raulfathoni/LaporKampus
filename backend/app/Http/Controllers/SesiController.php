<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class SesiController extends Controller
{
    public function csrf(): JsonResponse
    {
        return response()->json(['token' => csrf_token()])
            ->header('Cache-Control', 'no-store');
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'surel' => 'required|email|max:191',
            'password' => 'required|string|max:255',
        ]);

        if (!Auth::attempt($data)) {
            throw ValidationException::withMessages([
                'surel' => 'Surel atau kata sandi salah.',
            ]);
        }
        $request->session()->regenerate();

        return $this->profil($request);
    }

    public function profil(Request $request): JsonResponse
    {
        $data = $request->user()->only(['id', 'nama', 'surel', 'peran']);

        return response()->json($data + ['csrf_token' => csrf_token()])
            ->header('Cache-Control', 'no-store');
    }

    public function ubahNama(Request $request): JsonResponse
    {
        $data = $request->validate(['nama' => 'required|string|max:120']);
        $user = $request->user();
        $user->nama = $data['nama'];
        $user->save();

        return $this->profil($request);
    }

    public function ubahPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'password_lama' => 'required|string|max:255',
            'password_baru' => ['required', 'string', 'max:72', 'different:password_lama',
                Password::min(8)->mixedCase()->numbers()->symbols()],
        ]);

        DB::transaction(function () use ($request, $data) {
            $user = $request->user()->newQuery()->lockForUpdate()->findOrFail($request->user()->id);
            try {
                $sesuai = Hash::check($data['password_lama'], $user->getAuthPassword());
            } catch (\RuntimeException) {
                $sesuai = false;
            }
            if (!$sesuai) {
                throw ValidationException::withMessages(['password_lama' => 'Kata sandi lama salah.']);
            }
            $user->kata_sandi = $data['password_baru'];
            $user->save();
            $request->setUserResolver(fn () => $user);
        });
        $request->session()->regenerate();

        return $this->profil($request);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['pesan' => 'Sesi berakhir.']);
    }
}

