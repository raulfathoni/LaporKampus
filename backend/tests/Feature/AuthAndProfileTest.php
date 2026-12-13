<?php

namespace Tests\Feature;

use App\Models\Pengguna;
use Tests\Feature\Concerns\WithLaporKampusSchema;
use Tests\TestCase;

class AuthAndProfileTest extends TestCase
{
    use WithLaporKampusSchema;

    private Pengguna $mahasiswa;
    private Pengguna $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $seeded = $this->initLaporKampusDatabase();
        $this->mahasiswa = $seeded['mahasiswa'];
        $this->admin = $seeded['admin'];
    }

    public function test_csrf_endpoint_mengembalikan_token_dan_header_no_store(): void
    {
        $response = $this->getJson('/api/auth/csrf')
            ->assertOk()
            ->assertJsonStructure(['token']);

        $this->assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));
    }

    public function test_endpoint_terproteksi_menolak_guest_dengan_401(): void
    {
        $this->getJson('/api/auth/me')->assertStatus(401);
        $this->patchJson('/api/auth/profil', ['nama' => 'Baru'])->assertStatus(401);
        $this->getJson('/api/tiket')->assertStatus(401);
    }

    public function test_login_valid_dan_gagal_serta_validasi_input(): void
    {
        // Validasi format email / input kosong
        $this->postJson('/api/auth/login', [
            'surel' => 'bukan-email',
            'password' => '',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['surel', 'password']);

        // Kredensial salah -> 422 dengan errors.surel
        $this->postJson('/api/auth/login', [
            'surel' => $this->mahasiswa->surel,
            'password' => 'Salah123!',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['surel']);

        // Login berhasil
        $this->postJson('/api/auth/login', [
            'surel' => $this->mahasiswa->surel,
            'password' => 'PassUji123!',
        ])->assertOk()
            ->assertJsonPath('surel', $this->mahasiswa->surel)
            ->assertJsonPath('peran', 'mahasiswa')
            ->assertJsonStructure(['id', 'nama', 'surel', 'peran', 'csrf_token']);
    }

    public function test_profil_ubah_nama_dan_validasi(): void
    {
        $this->actingAs($this->mahasiswa)
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('nama', 'Mahasiswa Uji');

        $this->actingAs($this->mahasiswa)
            ->patchJson('/api/auth/profil', ['nama' => ''])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['nama']);

        $this->actingAs($this->mahasiswa)
            ->patchJson('/api/auth/profil', ['nama' => 'Mahasiswa Baru'])
            ->assertOk()
            ->assertJsonPath('nama', 'Mahasiswa Baru');

        $this->assertDatabaseHas('pengguna', [
            'id' => $this->mahasiswa->id,
            'nama' => 'Mahasiswa Baru',
        ]);
    }

    public function test_ubah_password_valid_dan_penolakan_validasi(): void
    {
        // Password baru lemah (tidak ada simbol/kapital/angka)
        $this->actingAs($this->admin)
            ->patchJson('/api/auth/password', [
                'password_lama' => 'PassUji123!',
                'password_baru' => 'lemah123',
            ])->assertStatus(422)
            ->assertJsonValidationErrors(['password_baru']);

        // Password lama salah
        $this->actingAs($this->admin)
            ->patchJson('/api/auth/password', [
                'password_lama' => 'Salah123!',
                'password_baru' => 'BaruKuat123!',
            ])->assertStatus(422)
            ->assertJsonValidationErrors(['password_lama']);

        // Password baru sama dengan lama
        $this->actingAs($this->admin)
            ->patchJson('/api/auth/password', [
                'password_lama' => 'PassUji123!',
                'password_baru' => 'PassUji123!',
            ])->assertStatus(422)
            ->assertJsonValidationErrors(['password_baru']);

        // Berhasil ubah password
        $this->actingAs($this->admin)
            ->patchJson('/api/auth/password', [
                'password_lama' => 'PassUji123!',
                'password_baru' => 'BaruKuat123!',
            ])->assertOk()
            ->assertJsonPath('surel', $this->admin->surel);

        // Logout lalu login ulang menggunakan password baru
        $this->actingAs($this->admin)
            ->postJson('/api/auth/logout')
            ->assertOk()
            ->assertJsonPath('pesan', 'Sesi berakhir.');

        $this->postJson('/api/auth/login', [
            'surel' => $this->admin->surel,
            'password' => 'BaruKuat123!',
        ])->assertOk();

        // Hash non-bcrypt pada database (mis. hash_dummy) ditangani aman -> 422
        \Illuminate\Support\Facades\DB::table('pengguna')
            ->where('id', $this->mahasiswa->id)
            ->update(['kata_sandi' => 'hash_dummy']);

        $this->actingAs($this->mahasiswa->fresh())
            ->patchJson('/api/auth/password', [
                'password_lama' => 'PassUji123!',
                'password_baru' => 'BaruKuat123!',
            ])->assertStatus(422)
            ->assertJsonValidationErrors(['password_lama']);
    }
}
