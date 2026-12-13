import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import {
  ApiError,
  apiChangePassword,
  apiLogin,
  apiLogout,
  apiMe,
  apiRequest,
  apiUpdateProfile,
  type ApiFoto,
  type ApiKelengkapan,
  type ApiPaginated,
  type ApiPemakaian,
  type ApiRiwayat,
  type ApiTiket,
  type ApiUser,
} from '../services/api'
import type { Report, ReportCategory, ReportStatus, Role, TimelineItem, User } from '../types'

function mapApiUser(apiUser: ApiUser): User {
  let role: Role
  let reporterType: 'Mahasiswa' | 'Dosen' | undefined
  if (apiUser.peran === 'admin_sarpras') {
    role = 'admin'
  } else if (apiUser.peran === 'kepala_bagian_umum') {
    role = 'kabag'
  } else {
    role = 'pelapor'
    reporterType = apiUser.peran === 'dosen' ? 'Dosen' : 'Mahasiswa'
  }

  return {
    id: String(apiUser.id),
    name: apiUser.nama,
    email: apiUser.surel,
    role,
    reporterType,
    isActive: true,
  }
}

function mapTiketStatus(t: ApiTiket): ReportStatus {
  if (t.waktu_penolakan) return 'Ditolak'
  if (t.status === 'selesai') return 'Selesai'
  if (t.status === 'menunggu_stok_suku_cadang') return 'Menunggu Stok Suku Cadang'
  if (t.status === 'dikerjakan') return 'Dikerjakan'
  if (t.menunggu_kelengkapan) return 'Menunggu Kelengkapan'
  if (t.kondisi_suku_cadang === 'belum_tersedia') return 'Ditunda / Menunggu Suku Cadang'
  return 'Menunggu Verifikasi'
}

function mapRiwayatStatus(raw?: string): ReportStatus {
  switch (raw) {
    case 'dikerjakan':
      return 'Dikerjakan'
    case 'selesai':
      return 'Selesai'
    case 'ditolak':
      return 'Ditolak'
    case 'menunggu_kelengkapan':
      return 'Menunggu Kelengkapan'
    case 'menunggu_suku_cadang':
      return 'Ditunda / Menunggu Suku Cadang'
    case 'menunggu_stok_suku_cadang':
      return 'Menunggu Stok Suku Cadang'
    default:
      return 'Menunggu Verifikasi'
  }
}

function defaultRiwayatText(status: ReportStatus): { title: string; description: string } {
  switch (status) {
    case 'Dikerjakan':
      return { title: 'Perbaikan dikerjakan', description: 'Tim sarpras sedang mengerjakan perbaikan fasilitas.' }
    case 'Menunggu Stok Suku Cadang':
      return { title: 'Menunggu Stok Suku Cadang', description: 'Perbaikan ditunda sementara karena stok suku cadang belum mencukupi.' }
    case 'Selesai':
      return { title: 'Perbaikan selesai', description: 'Pekerjaan perbaikan fasilitas telah selesai dilakukan.' }
    case 'Ditolak':
      return { title: 'Laporan ditolak', description: 'Laporan ditolak oleh Admin Sarpras.' }
    case 'Menunggu Kelengkapan':
      return { title: 'Menunggu kelengkapan', description: 'Admin meminta informasi tambahan dari pelapor.' }
    case 'Ditunda / Menunggu Suku Cadang':
      return { title: 'Ditunda / Menunggu Suku Cadang', description: 'Suku cadang belum tersedia sebelum perbaikan dimulai.' }
    default:
      return { title: 'Laporan diterima', description: 'Laporan tercatat di sistem.' }
  }
}

function mapTiketToReport(t: ApiTiket): Report {
  const status = mapTiketStatus(t)
  const building = t.gedung || ''
  const room = t.kode_ruangan || t.nama_ruangan || ''
  const location = [building, room].filter(Boolean).join(' - ') || '-'
  const date = (t.created_at || '').slice(0, 10) || new Date().toISOString().slice(0, 10)
  const completionDate = t.waktu_selesai ? t.waktu_selesai.slice(0, 10) : undefined

  const timeline: TimelineItem[] = (t.riwayat && t.riwayat.length > 0)
    ? t.riwayat.map((item, idx) => {
        const mappedStatus = mapRiwayatStatus(item.status_baru || item.status)
        const fallback = defaultRiwayatText(mappedStatus)
        const computedTitle = item.judul || item.title || (
          idx > 0 && (item.status_baru || item.status) === 'dilaporkan' && item.catatan
            ? (item.catatan.includes('diverifikasi') ? 'Laporan diverifikasi' : 'Informasi dilengkapi')
            : fallback.title
        )
        return {
          id: item.id,
          status: mappedStatus,
          title: computedTitle,
          description: item.deskripsi || item.description || item.keterangan || item.catatan || fallback.description,
          date: item.waktu_dibuat || item.created_at || item.waktu || '-',
          note: item.catatan ?? null,
          partId: item.id_suku_cadang ?? null,
          partName: item.nama_suku_cadang ?? null,
          partUnit: item.satuan_suku_cadang ?? null,
          neededQty: item.jumlah_dibutuhkan ?? null,
          stockAtPause: item.stok_saat_penundaan ?? null,
          adminName: item.nama_admin ?? null,
        }
      })
    : [{
        status,
        title: 'Laporan diterima',
        description: 'Laporan tercatat di sistem.',
        date: t.created_at || date,
      }]

  const latestUnansweredKelengkapan = t.kelengkapan?.find((k) => !k.jawaban)

  return {
    id: String(t.id),
    ticket: t.nomor_tiket,
    reporterId: t.id_pelapor !== undefined ? String(t.id_pelapor) : undefined,
    reporterName: t.nama_pelapor || 'Pelapor',
    reporterType: t.peran_pelapor === 'dosen' ? 'Dosen' : 'Mahasiswa',
    reporterEmail: t.surel_pelapor || '-',
    facilityId: t.id_fasilitas,
    facilityName: t.nama_fasilitas || '-',
    category: (t.kategori as ReportCategory) || 'Tanpa kategori',
    location,
    building,
    room,
    roomCode: t.kode_ruangan,
    description: t.deskripsi,
    apiPhotos: t.foto || [],
    photos: (t.foto || []).map((f) => ({
      id: String(f.id),
      name: f.nama,
      type: f.mime,
      size: f.ukuran,
      url: f.url,
    })),
    date,
    createdAt: t.created_at || date,
    status,
    rawStatus: t.status,
    kondisiSukuCadang: t.kondisi_suku_cadang,
    pendingPartId: t.id_suku_cadang_tunggu ?? null,
    pendingPartName: t.nama_suku_cadang_tunggu ?? null,
    pendingPartUnit: t.satuan_suku_cadang_tunggu ?? null,
    pendingPartStock: t.stok_suku_cadang_tunggu ?? null,
    pendingPartQty: t.jumlah_suku_cadang_tunggu ?? null,
    pendingPartNote: t.catatan_tunggu_stok ?? null,
    menungguKelengkapan: Boolean(t.menunggu_kelengkapan),
    isVerified: Boolean(t.waktu_verifikasi) || (t.kondisi_suku_cadang !== undefined && t.kondisi_suku_cadang !== 'belum_dicek'),
    rejectionTime: t.waktu_penolakan ?? null,
    rejectionReason: t.alasan_penolakan ?? null,
    timeline,
    partsAvailable: t.kondisi_suku_cadang === 'tersedia' || t.kondisi_suku_cadang === 'tidak_diperlukan',
    completionNote: t.catatan_penyelesaian || undefined,
    completionDate,
    workProgress: t.progres ?? undefined,
    requestedInfo: latestUnansweredKelengkapan?.pesan,
    adminNotes: latestUnansweredKelengkapan?.pesan,
    kelengkapanList: t.kelengkapan || [],
    pemakaianList: t.pemakaian || [],
  }
}

type AppContextType = {
  user: User | null
  authLoading: boolean
  reports: Report[]
  reportsLoading: boolean
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
  refreshReports: () => Promise<void>
  fetchReportDetail: (id: string) => Promise<Report>
  upsertReportFromApi: (tiket: ApiTiket) => Report
  updateProfileName: (name: string) => Promise<void>
  changePassword: (oldPassword: string, newPassword: string) => Promise<void>
  createReport: (formData: FormData) => Promise<Report>
  handleApiError: (error: unknown, fallbackMessage?: string) => string
  toast: string
  showToast: (message: string) => void
}

const AppContext = createContext<AppContextType | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [reports, setReports] = useState<Report[]>([])
  const [reportsLoading, setReportsLoading] = useState(false)
  const [toast, setToast] = useState('')

  const showToast = useCallback((message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 3500)
  }, [])

  const handleApiError = useCallback((error: unknown, fallbackMessage = 'Terjadi kesalahan pada server.'): string => {
    if (error instanceof ApiError) {
      if (error.status === 401) {
        setUser(null)
        const msg = 'Sesi Anda telah berakhir. Silakan login ulang.'
        showToast(msg)
        return msg
      }
      if (error.status === 403) {
        const msg = error.message || 'Akses ditolak.'
        showToast(msg)
        return msg
      }
      if (error.status === 404) {
        const msg = error.message || 'Data tidak ditemukan.'
        showToast(msg)
        return msg
      }
      if (error.status === 409) {
        const msg = error.message || 'Terjadi konflik data. Memuat ulang data terbaru.'
        showToast(msg)
        return msg
      }
      if (error.status === 419) {
        const msg = 'Token keamanan diperbarui. Silakan ulangi aksi Anda.'
        showToast(msg)
        return msg
      }
      if (error.status === 429) {
        const msg = error.message || 'Terlalu banyak percobaan. Tunggu beberapa saat sebelum mencoba lagi.'
        showToast(msg)
        return msg
      }
      const firstValidation = Object.values(error.errors)[0]?.[0]
      return firstValidation || error.message || fallbackMessage
    }
    if (error instanceof Error) return error.message
    return fallbackMessage
  }, [showToast])

  const upsertReportFromApi = useCallback((tiket: ApiTiket): Report => {
    const mapped = mapTiketToReport(tiket)
    setReports((current) => {
      const existing = current.find((r) => r.id === mapped.id)
      if (existing) {
        const merged: Report = {
          ...mapped,
          timeline: tiket.riwayat ? mapped.timeline : existing.timeline,
          kelengkapanList: tiket.kelengkapan ? mapped.kelengkapanList : existing.kelengkapanList,
          pemakaianList: tiket.pemakaian ? mapped.pemakaianList : existing.pemakaianList,
          photos: tiket.foto ? mapped.photos : existing.photos,
          apiPhotos: tiket.foto ? mapped.apiPhotos : existing.apiPhotos,
        }
        return current.map((r) => (r.id === mapped.id ? merged : r))
      }
      return [mapped, ...current]
    })
    return mapped
  }, [])

  const loadAllTickets = useCallback(async () => {
    const firstPage = await apiRequest<ApiPaginated<ApiTiket>>('/tiket?page=1', 'GET')
    const allTikets = [...firstPage.data]
    if (firstPage.last_page > 1) {
      const pageNumbers = Array.from({ length: firstPage.last_page - 1 }, (_, i) => i + 2)
      const restPages = await Promise.all(
        pageNumbers.map((page) => apiRequest<ApiPaginated<ApiTiket>>(`/tiket?page=${page}`, 'GET')),
      )
      restPages.forEach((p) => allTikets.push(...p.data))
    }
    return allTikets.map(mapTiketToReport)
  }, [])

  const refreshReports = useCallback(async () => {
    setReportsLoading(true)
    try {
      const mapped = await loadAllTickets()
      setReports(mapped)
    } catch (error) {
      handleApiError(error, 'Gagal memuat daftar laporan.')
    } finally {
      setReportsLoading(false)
    }
  }, [loadAllTickets, handleApiError])

  const fetchReportDetail = useCallback(async (id: string): Promise<Report> => {
    const res = await apiRequest<ApiTiket | {
      tiket: ApiTiket
      riwayat?: ApiRiwayat[]
      kelengkapan?: ApiKelengkapan[]
      pemakaian?: ApiPemakaian[]
      foto?: ApiFoto[]
    }>(`/tiket/${id}`, 'GET')
    const tiket: ApiTiket = 'tiket' in res ? {
      ...res.tiket,
      riwayat: res.riwayat ?? res.tiket.riwayat,
      kelengkapan: res.kelengkapan ?? res.tiket.kelengkapan,
      pemakaian: res.pemakaian ?? res.tiket.pemakaian,
      foto: res.foto ?? res.tiket.foto,
    } : res
    return upsertReportFromApi(tiket)
  }, [upsertReportFromApi])

  useEffect(() => {
    let cancelled = false
    apiMe()
      .then((apiUser) => {
        if (!cancelled) {
          setUser(mapApiUser(apiUser))
        }
      })
      .catch(() => {
        if (!cancelled) {
          setUser(null)
        }
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!user || (user.role !== 'pelapor' && user.role !== 'admin')) return
    let cancelled = false
    loadAllTickets()
      .then((mapped) => {
        if (!cancelled) setReports(mapped)
      })
      .catch((error) => {
        if (!cancelled) handleApiError(error, 'Gagal memuat daftar laporan.')
      })
    return () => {
      cancelled = true
    }
  }, [user, loadAllTickets, handleApiError])

  const login = async (email: string, password: string): Promise<User> => {
    const apiUser = await apiLogin(email.trim(), password)
    const mapped = mapApiUser(apiUser)
    setUser(mapped)
    return mapped
  }

  const logout = async () => {
    try {
      await apiLogout()
    } catch {
      // Clear local session state even if server session already expired
    } finally {
      setUser(null)
      setReports([])
    }
  }

  const updateProfileName = async (name: string) => {
    const updated = await apiUpdateProfile(name.trim())
    setUser(mapApiUser(updated))
  }

  const changePassword = async (oldPassword: string, newPassword: string) => {
    const updated = await apiChangePassword(oldPassword, newPassword)
    setUser(mapApiUser(updated))
  }

  const createReport = async (formData: FormData): Promise<Report> => {
    const created = await apiRequest<ApiTiket>('/tiket', 'POST', formData)
    const mapped = upsertReportFromApi(created)
    showToast(`Laporan ${mapped.ticket} berhasil dikirim`)
    return mapped
  }

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        reports,
        reportsLoading,
        login,
        logout,
        refreshReports,
        fetchReportDetail,
        upsertReportFromApi,
        updateProfileName,
        changePassword,
        createReport,
        handleApiError,
        toast,
        showToast,
      }}
    >
      {children}
      {toast && <div className="toast">{toast}</div>}
    </AppContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside AppProvider')
  return context
}
