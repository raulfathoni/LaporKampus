import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { seedReports, users } from '../data/seed'
import type { Report, ReportStatus, User } from '../types'
import { saveReportPhotos } from '../services/imageStore'

type AppContextType = {
  user: User | null
  reports: Report[]
  login: (email: string, password: string) => boolean
  loginError: (email: string, password: string) => string
  logout: () => void
  updateProfileName: (name: string) => void
  changePassword: (oldPassword: string, newPassword: string) => string
  addReport: (report: Omit<Report, 'id' | 'ticket' | 'date' | 'status' | 'timeline' | 'partsAvailable'> & { photoFiles?: File[] }) => Promise<Report>
  updateReport: (id: string, updates: Partial<Report>) => void
  setStatus: (id: string, status: ReportStatus, title: string, description: string) => void
  toast: string
  showToast: (message: string) => void
}

const AppContext = createContext<AppContextType | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [demoUsers, setDemoUsers] = useState<Record<string, User>>(() => {
    const saved = localStorage.getItem('laporkampus-users')
    return saved ? JSON.parse(saved) : users
  })
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('laporkampus-user')
    return saved ? JSON.parse(saved) : null
  })
  const [reports, setReports] = useState<Report[]>(() => {
    const saved = localStorage.getItem('laporkampus-reports')
    if (!saved) return seedReports
    return (JSON.parse(saved) as Report[]).map((report) => {
      const statusMap: Record<string, ReportStatus> = {
        Dilaporkan: 'Menunggu Verifikasi',
        Diverifikasi: 'Menunggu Kelengkapan',
        'Menunggu Suku Cadang': 'Ditunda / Menunggu Suku Cadang',
        'Sedang Dalam Pengerjaan': 'Dikerjakan',
      }
      return {
        ...report,
        status: statusMap[report.status] || report.status,
        timeline: report.timeline.map((item) => ({ ...item, status: statusMap[item.status] || item.status })),
      }
    })
  })
  const [toast, setToast] = useState('')

  useEffect(() => localStorage.setItem('laporkampus-reports', JSON.stringify(reports)), [reports])
  useEffect(() => localStorage.setItem('laporkampus-users', JSON.stringify(demoUsers)), [demoUsers])
  useEffect(() => {
    if (user) localStorage.setItem('laporkampus-user', JSON.stringify(user))
    else localStorage.removeItem('laporkampus-user')
  }, [user])

  const showToast = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 3000)
  }

  const loginError = (email: string, password: string) => {
    const normalized = email.trim().toLowerCase()
    const matched = demoUsers[normalized]
    if (!matched) return 'Email tidak ditemukan.'
    if (matched.password !== password) return 'Password salah.'
    return ''
  }

  const login = (email: string, password: string) => {
    const normalized = email.trim().toLowerCase()
    const matched = demoUsers[normalized]
    if (!matched || matched.password !== password) return false
    setUser(matched)
    return true
  }

  const logout = () => setUser(null)

  const updateProfileName = (name: string) => {
    if (!user) return
    const updated = { ...user, name: name.trim() }
    setUser(updated)
    setDemoUsers((current) => ({ ...current, [updated.email]: updated }))
  }

  const changePassword = (oldPassword: string, newPassword: string) => {
    if (!user) return 'Pengguna tidak aktif.'
    if (user.password !== oldPassword) return 'Password lama tidak sesuai.'
    if (newPassword.length < 8) return 'Password baru minimal 8 karakter.'
    if (!/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword) || !/[!@#$%^&*]/.test(newPassword)) {
      return 'Password baru harus memuat huruf besar, angka, dan karakter khusus.'
    }
    const updated = { ...user, password: newPassword }
    setUser(updated)
    setDemoUsers((current) => ({ ...current, [updated.email]: updated }))
    return ''
  }

  const addReport: AppContextType['addReport'] = async (input) => {
    const now = new Date()
    const date = now.toISOString().slice(0, 10)
    const sequence = reports.length + 1
    const id = String(Date.now())
    const { photoFiles = [], ...reportInput } = input
    const photos = await saveReportPhotos(id, photoFiles)
    const report: Report = {
      ...reportInput,
      id,
      ticket: `LK-${now.getFullYear()}-${String(sequence).padStart(3, '0')}`,
      date,
      status: 'Menunggu Verifikasi',
      partsAvailable: false,
      photos,
      timeline: [{ status: 'Menunggu Verifikasi', title: 'Laporan diterima', description: 'Laporan berhasil dikirim dan menunggu verifikasi.', date: now.toLocaleString('id-ID') }],
    }
    setReports((current) => [report, ...current])
    showToast(`Laporan ${report.ticket} berhasil dikirim`)
    return report
  }

  const updateReport = (id: string, updates: Partial<Report>) => {
    setReports((current) => current.map((report) => report.id === id ? { ...report, ...updates } : report))
  }

  const setStatus = (id: string, status: ReportStatus, title: string, description: string) => {
    setReports((current) => current.map((report) => {
      if (report.id !== id) return report
      return {
        ...report,
        status,
        timeline: [...report.timeline, { status, title, description, date: new Date().toLocaleString('id-ID') }],
      }
    }))
  }

  return (
    <AppContext.Provider value={{ user, reports, login, loginError, logout, updateProfileName, changePassword, addReport, updateReport, setStatus, toast, showToast }}>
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
