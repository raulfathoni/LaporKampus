<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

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

        abort_unless(Auth::attempt($data), 422, 'Surel atau kata sandi salah.');
        $request->session()->regenerate();

        return $this->profil($request);
    }

    public function profil(Request $request): JsonResponse
    {
        $data = $request->user()->only(['id', 'nama', 'surel', 'peran']);

        return response()->json($data + ['csrf_token' => csrf_token()])
            ->header('Cache-Control', 'no-store');
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['pesan' => 'Sesi berakhir.']);
    }
}

