<?php

use App\Http\Controllers\DataMasterController;
use App\Http\Controllers\RekapController;
use App\Http\Controllers\SesiController;
use App\Http\Controllers\TiketController;
use Illuminate\Support\Facades\Route;

Route::prefix('api')->group(function () {
    Route::get('auth/csrf', [SesiController::class, 'csrf']);
    Route::post('auth/login', [SesiController::class, 'login'])->middleware('throttle:10,1');

    Route::middleware('auth')->group(function () {
        Route::get('auth/me', [SesiController::class, 'profil']);
        Route::patch('auth/profil', [SesiController::class, 'ubahNama']);
        Route::patch('auth/password', [SesiController::class, 'ubahPassword'])->middleware('throttle:10,1');
        Route::post('auth/logout', [SesiController::class, 'logout']);
        Route::get('ruangan', [DataMasterController::class, 'ruangan']);
        Route::get('ruangan/{ruangan}/fasilitas', [DataMasterController::class, 'fasilitas'])->whereNumber('ruangan');
        Route::get('suku-cadang', [DataMasterController::class, 'sukuCadang']);
        Route::patch('suku-cadang/{sukuCadang}/stok', [DataMasterController::class, 'ubahStok'])->whereNumber('sukuCadang');
        Route::get('rekap', RekapController::class);
        Route::get('tiket', [TiketController::class, 'index']);
        Route::post('tiket', [TiketController::class, 'store']);

        Route::prefix('tiket/{tiket}')->where(['tiket' => '[0-9]+'])->group(function () {
            Route::get('/', [TiketController::class, 'show']);
            Route::post('kelengkapan', [TiketController::class, 'mintaKelengkapan']);
            Route::patch('kelengkapan/{permintaan}', [TiketController::class, 'jawab'])->whereNumber('permintaan');
            Route::post('verifikasi', [TiketController::class, 'verifikasi']);
            Route::patch('kondisi-suku-cadang', [TiketController::class, 'kondisi']);
            Route::get('foto/{foto}', [TiketController::class, 'foto'])->whereNumber('foto');
            Route::patch('progres', [TiketController::class, 'progres']);
            Route::post('tolak', [TiketController::class, 'tolak']);
            Route::post('mulai', [TiketController::class, 'mulai']);
            Route::post('menunggu-stok', [TiketController::class, 'menungguStok']);
            Route::post('lanjutkan', [TiketController::class, 'lanjutkan']);
            Route::post('pemakaian', [TiketController::class, 'pemakaian']);
            Route::post('selesai', [TiketController::class, 'selesai']);
        });
    });
});

