<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;

class Pengguna extends Authenticatable
{
    protected $table = 'pengguna';

    public $timestamps = false;

    protected $hidden = ['kata_sandi'];

    protected $casts = ['kata_sandi' => 'hashed'];

    public function getAuthPasswordName(): string
    {
        return 'kata_sandi';
    }
}

