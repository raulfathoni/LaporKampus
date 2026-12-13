export type ApiRole = 'mahasiswa' | 'dosen' | 'admin_sarpras' | 'kepala_bagian_umum'

export type ApiUser = {
  id: number
  nama: string
  surel: string
  peran: ApiRole
  csrf_token?: string
}

export type ApiRuangan = {
  id: number
  gedung: string
  kode: string
  nama: string
}

export type ApiFasilitas = {
  id: number
  id_ruangan: number
  kode: string
  nama: string
}

export type ApiSukuCadang = {
  id: number
  kode: string
  nama: string
  satuan: string
  stok: number
}

export type ApiFoto = {
  id: number
  nama: string
  mime: string
  ukuran: number
  url: string
}

export type ApiKelengkapan = {
  id: number
  pesan: string
  jawaban?: string | null
  created_at?: string
  updated_at?: string
}

export type ApiPemakaian = {
  id?: number
  id_suku_cadang: number
  nama?: string
  nama_suku_cadang?: string
  satuan?: string
  jumlah: number
  keterangan?: string | null
}

export type ApiRiwayat = {
  id?: number
  status?: string
  status_sebelumnya?: string | null
  status_baru?: string
  diubah_oleh?: number
  nama_admin?: string | null
  catatan?: string | null
  id_suku_cadang?: number | null
  nama_suku_cadang?: string | null
  satuan_suku_cadang?: string | null
  jumlah_dibutuhkan?: number | null
  stok_saat_penundaan?: number | null
  judul?: string
  title?: string
  deskripsi?: string
  description?: string
  keterangan?: string
  created_at?: string
  waktu_dibuat?: string
  waktu?: string
}

export type ApiTiket = {
  id: number
  nomor_tiket: string
  id_pelapor?: number
  nama_pelapor?: string
  surel_pelapor?: string
  peran_pelapor?: 'mahasiswa' | 'dosen'
  id_fasilitas?: number
  nama_fasilitas?: string
  kategori?: string | null
  id_ruangan?: number
  gedung?: string
  kode_ruangan?: string
  nama_ruangan?: string
  deskripsi: string
  status: 'dilaporkan' | 'dikerjakan' | 'menunggu_stok_suku_cadang' | 'selesai'
  kondisi_suku_cadang?: 'belum_dicek' | 'belum_tersedia' | 'tersedia' | 'tidak_diperlukan'
  id_suku_cadang_tunggu?: number | null
  jumlah_suku_cadang_tunggu?: number | null
  catatan_tunggu_stok?: string | null
  nama_suku_cadang_tunggu?: string | null
  satuan_suku_cadang_tunggu?: string | null
  stok_suku_cadang_tunggu?: number | null
  menunggu_kelengkapan?: number | boolean
  progres?: number | null
  waktu_verifikasi?: string | null
  waktu_penolakan?: string | null
  alasan_penolakan?: string | null
  catatan_penyelesaian?: string | null
  waktu_selesai?: string | null
  created_at?: string
  updated_at?: string
  foto?: ApiFoto[]
  riwayat?: ApiRiwayat[]
  kelengkapan?: ApiKelengkapan[]
  pemakaian?: ApiPemakaian[]
}

export type ApiPaginated<T> = {
  data: T[]
  current_page: number
  last_page: number
  total: number
}

export type ApiRekap = {
  bulan: string
  laporan_masuk: number
  laporan_ditolak?: number
  status_laporan_masuk: Record<string, number>
  perbaikan_selesai: number
  fasilitas: Array<{
    id_fasilitas?: number
    nama?: string
    gedung?: string
    kode_ruangan?: string
    jumlah?: number
    total?: number
  }>
  kategori?: Array<{
    kategori: string | null
    jumlah: number
  }>
  pemakaian_suku_cadang: Array<{
    id?: number
    id_suku_cadang?: number
    kode?: string
    nama?: string
    satuan?: string
    total_jumlah?: number
    jumlah?: number
  }>
}

export class ApiError extends Error {
  status: number
  errors: Record<string, string[]>

  constructor(message: string, status: number, errors: Record<string, string[]> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

const BASE_URL = '/api'
let csrfToken: string | undefined

export function setCsrfToken(token?: string) {
  csrfToken = token
}

export async function refreshCsrfToken(): Promise<string> {
  const data = await apiRequest<{ token: string }>('/auth/csrf', 'GET')
  csrfToken = data.token
  return data.token
}

export async function apiRequest<T>(
  path: string,
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE' = 'GET',
  body?: unknown,
): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  const headers: Record<string, string> = {
    Accept: 'application/json',
  }

  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json'
  }
  if (method !== 'GET' && csrfToken) {
    headers['X-CSRF-TOKEN'] = csrfToken
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    credentials: 'same-origin',
    headers,
    body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
  })

  let data: Record<string, unknown> = {}
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    data = (await response.json()) as Record<string, unknown>
  }

  if (!response.ok) {
    if (response.status === 419) {
      try {
        await refreshCsrfToken()
      } catch {
        // Ignore refresh error and surface original 419 error
      }
      throw new ApiError(
        (data.message as string) || 'Sesi keamanan (CSRF) kedaluwarsa. Silakan coba lagi.',
        419,
        (data.errors as Record<string, string[]>) || {},
      )
    }

    throw new ApiError(
      (data.message as string) || 'Permintaan ke server gagal.',
      response.status,
      (data.errors as Record<string, string[]>) || {},
    )
  }

  return data as T
}

export async function apiLogin(surel: string, password: string): Promise<ApiUser> {
  await refreshCsrfToken()
  const user = await apiRequest<ApiUser>('/auth/login', 'POST', { surel, password })
  if (user.csrf_token) csrfToken = user.csrf_token
  return user
}

export async function apiMe(): Promise<ApiUser> {
  const user = await apiRequest<ApiUser>('/auth/me', 'GET')
  if (user.csrf_token) csrfToken = user.csrf_token
  return user
}

export async function apiLogout(): Promise<void> {
  await apiRequest('/auth/logout', 'POST')
  csrfToken = undefined
}

export async function apiUpdateProfile(nama: string): Promise<ApiUser> {
  const user = await apiRequest<ApiUser>('/auth/profil', 'PATCH', { nama })
  if (user.csrf_token) csrfToken = user.csrf_token
  return user
}

export async function apiChangePassword(password_lama: string, password_baru: string): Promise<ApiUser> {
  const user = await apiRequest<ApiUser>('/auth/password', 'PATCH', { password_lama, password_baru })
  if (user.csrf_token) csrfToken = user.csrf_token
  return user
}
