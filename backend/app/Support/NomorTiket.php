<?php

namespace App\Support;

class NomorTiket
{
    public static function dariId(int|string $id): string
    {
        return 'LK-'.str_pad((string) $id, 6, '0', STR_PAD_LEFT);
    }
}
