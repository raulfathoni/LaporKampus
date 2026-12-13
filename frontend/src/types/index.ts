import type { ApiFoto, ApiKelengkapan, ApiPemakaian } from '../services/api'

export type Role = 'pelapor' | 'admin' | 'kabag'

export type ReportStatus =
  | 'Menunggu Verifikasi'
  | 'Menunggu Kelengkapan'
  | 'Ditunda / Menunggu Suku Cadang'
  | 'Menunggu Stok Suku Cadang'
  | 'Dikerjakan'
  | 'Selesai'
  | 'Ditolak'

export type TimelineItem = {
  id?: string | number
  status: ReportStatus
  title: string
  description: string
  date: string
  note?: string | null
  partId?: number | null
  partName?: string | null
  partUnit?: string | null
  neededQty?: number | null
  stockAtPause?: number | null
  adminName?: string | null
}

export type ReportPhoto = {
  id: string
  name: string
  type: string
  size: number
  url?: string
}

export type ReportCategory = 'Elektrikal' | 'Bangunan' | 'Furniture' | 'Internet' | 'Kebersihan'

export type Report = {
  id: string
  ticket: string
  reporterId?: string
  reporterName: string
  reporterType: 'Mahasiswa' | 'Dosen'
  reporterEmail: string
  facilityId?: number
  facilityName: string
  category: ReportCategory | 'Tanpa kategori'
  location: string
  building?: string
  room?: string
  roomCode?: string
  description: string
  photo?: string
  photos?: ReportPhoto[]
  apiPhotos?: ApiFoto[]
  date: string
  createdAt?: string
  status: ReportStatus
  rawStatus?: 'dilaporkan' | 'dikerjakan' | 'menunggu_stok_suku_cadang' | 'selesai'
  kondisiSukuCadang?: 'belum_dicek' | 'belum_tersedia' | 'tersedia' | 'tidak_diperlukan'
  pendingPartId?: number | null
  pendingPartName?: string | null
  pendingPartUnit?: string | null
  pendingPartStock?: number | null
  pendingPartQty?: number | null
  pendingPartNote?: string | null
  menungguKelengkapan?: boolean
  isVerified?: boolean
  rejectionTime?: string | null
  rejectionReason?: string | null
  timeline: TimelineItem[]
  partsAvailable: boolean
  sparePartUsage?: string
  sparePartQuantity?: string
  sparePartDescription?: string
  adminNotes?: string
  completionNote?: string
  completionDate?: string
  workProgress?: number
  requestedInfo?: string
  kelengkapanList?: ApiKelengkapan[]
  pemakaianList?: ApiPemakaian[]
}

export type User = {
  id: string
  name: string
  email: string
  password?: string
  role: Role
  reporterType?: 'Mahasiswa' | 'Dosen'
  isActive: boolean
}
