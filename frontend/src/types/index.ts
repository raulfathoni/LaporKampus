export type Role = 'pelapor' | 'admin' | 'kabag'

export type ReportStatus =
  | 'Menunggu Verifikasi'
  | 'Menunggu Kelengkapan'
  | 'Ditunda / Menunggu Suku Cadang'
  | 'Dikerjakan'
  | 'Selesai'
  | 'Ditolak'

export type TimelineItem = {
  status: ReportStatus
  title: string
  description: string
  date: string
}

export type ReportPhoto = {
  id: string
  name: string
  type: string
  size: number
}

export type Report = {
  id: string
  ticket: string
  reporterId?: string
  reporterName: string
  reporterType: 'Mahasiswa' | 'Dosen'
  reporterEmail: string
  facilityName: string
  category: 'Elektrikal' | 'Bangunan' | 'Furniture' | 'Internet' | 'Kebersihan'
  location: string
  building?: string
  room?: string
  description: string
  photo?: string
  photos?: ReportPhoto[]
  date: string
  status: ReportStatus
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
}

export type User = {
  id: string
  name: string
  email: string
  password: string
  role: Role
  reporterType?: 'Mahasiswa' | 'Dosen'
  isActive: boolean
}
