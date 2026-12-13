<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::view('/docs', 'swagger');
Route::get('/docs/openapi.json', function () {
    $specification = json_decode(file_get_contents(resource_path('openapi.json')), flags: JSON_THROW_ON_ERROR);
    $specification->components->securitySchemes->LaravelSession->name = config('session.cookie');

    return response()->json($specification);
});

require __DIR__.'/laporkampus.php';
