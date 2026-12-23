import { BrowserRouter, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { AlertCircle, ArrowLeft, CheckCircle2, Clock, Eye, EyeOff, LockKeyhole, RefreshCw, Search, Upload } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, CartesianGrid } from 'recharts'
import { AppProvider, useApp } from './contexts/AppContext'
import { AppLayout } from './components/layout/AppLayout'
import { ProfilePage } from './components/common/ProfilePage'
import { StockPage } from './components/admin/StockPage'
import { StatusBadge } from './components/common/StatusBadge'
import { statusConfig } from './config/statusConfig'
import {
  apiRequest,
  type ApiFasilitas,
  type ApiRekap,
  type ApiRuangan,
  type ApiSukuCadang,
  type ApiTiket,
} from './services/api'
import type { Report, ReportStatus, Role } from './types'
import './App.css'

const CURRENT_MONTH = new Date().toISOString().slice(0, 7)

function Login() {
  const { user, authLoading, login, handleApiError } = useApp()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!authLoading && user) {
      navigate(`/${user.role}`, { replace: true })
    }
  }, [authLoading, user, navigate])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!email.trim() || !password) return setError('Email dan password wajib diisi.')
    setSubmitting(true)
    try {
      const loggedUser = await login(email, password)
      navigate(`/${loggedUser.role}`)
    } catch (err) {
      setError(handleApiError(err, 'Email atau password salah.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-brand-panel">
        <div className="login-brand-content">
          <img className="login-logo" src="/assets/logo-stacked-transparent.png" alt="LaporKampus" />
          <h2 className="login-brand-title">Lapor, Pantau, dan Tuntaskan.</h2>
          <p className="login-brand-desc">
            Sampaikan laporan kerusakan fasilitas kampus dengan mudah dan pantau proses perbaikannya secara transparan.
          </p>
        </div>
      </div>
      <div className="login-form-panel">
        <form className="login-card" onSubmit={submit}>
          <h1>Selamat Datang di LaporKampus!</h1>
          <p className="login-subtitle">Masuk untuk mengakses layanan perbaikan fasilitas kampus.</p>
          {error && <div className="form-error"><AlertCircle size={16} />{error}</div>}
          <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@laporkampus.ac.id" /></label>
          <label>Password<div className="password-field"><input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Masukkan password" /><button type="button" onClick={() => setShowPassword((v) => !v)} aria-label="Tampilkan password">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
          <button className="button primary login-button" type="submit" disabled={submitting}>
            {submitting ? 'Memproses...' : 'Masuk'}
          </button>
        </form>
      </div>
      <img className="login-wave" src="/assets/wave-decoration.png" alt="" />
    </div>
  )
}

function Protected({ role, children }: { role: Role; children: ReactNode }) {
  const { user, authLoading } = useApp()
  if (authLoading) return <div className="card empty-state">Memuat sesi pengguna...</div>
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) return <Navigate to={`/${user.role}`} replace />
  return <AppLayout role={role}>{children}</AppLayout>
}

function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <div className="page-header"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action}</div>
}

function StatsGrid({ items, className = '' }: { items: { label: string; value: number; status?: ReportStatus }[]; className?: string }) {
  const countClass = items.length === 6 ? 'stats-six' : items.length === 5 ? 'stats-five' : ''
  return <div className={`stats-grid ${countClass} ${className}`}>{items.map((item) => <div className="stat-card" key={item.label} style={item.status ? { borderTopColor: statusConfig[item.status].chartColor } : undefined}><span>{item.label}</span><strong>{item.value}</strong></div>)}</div>
}

function ReportTable({ reports, detailBase, showReporter = false }: { reports: Report[]; detailBase: string; showReporter?: boolean }) {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('Semua')
  const filtered = reports.filter((r) => (status === 'Semua' || r.status === status) && `${r.ticket} ${r.facilityName} ${r.location} ${r.reporterName}`.toLowerCase().includes(search.toLowerCase()))
  return (
    <div className="card">
      <div className="table-toolbar">
        <div className="search-box"><Search size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari laporan..." /></div>
        <select value={status} onChange={(e) => setStatus(e.target.value)}><option>Semua</option>{Object.keys(statusConfig).map((item) => <option key={item}>{item}</option>)}</select>
      </div>
      <div className="table-scroll"><table><thead><tr><th>Nomor Tiket</th>{showReporter && <th>Pelapor</th>}<th>Nama Fasilitas</th><th>Lokasi</th><th>Tanggal</th><th>Status</th><th>Aksi</th></tr></thead>
        <tbody>{filtered.map((r) => <tr key={r.id}><td><strong>{r.ticket}</strong></td>{showReporter && <td>{r.reporterName}<small>{r.reporterType}</small></td>}<td>{r.facilityName}</td><td>{r.location}</td><td>{new Date(`${r.date}T12:00:00`).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}</td><td><StatusBadge status={r.status} /></td><td><button className="button small secondary" onClick={() => navigate(`${detailBase}/${r.id}`)}>Detail</button></td></tr>)}{filtered.length === 0 && <tr><td colSpan={showReporter ? 7 : 6} className="empty-cell">Tidak ada laporan yang sesuai filter.</td></tr>}</tbody>
      </table></div>
    </div>
  )
}

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 11) return 'Selamat pagi'
  if (hour < 15) return 'Selamat siang'
  if (hour < 18) return 'Selamat sore'
  return 'Selamat malam'
}

function PelaporDashboard() {
  const { user, reports } = useApp()
  const navigate = useNavigate()
  const mine = reports.filter((r) => !r.reporterId || r.reporterId === user?.id)
  const counts = (status: ReportStatus) => mine.filter((r) => r.status === status).length
  return <>
    <PageHeader title={`${getGreeting()}, ${user?.name?.split(' ')[0]}!`} subtitle="Ringkasan laporan kerusakan fasilitas Anda." action={<button className="button primary" onClick={() => navigate('/pelapor/create')}>+ Buat Laporan</button>} />
    <StatsGrid items={[{ label: 'Total Laporan', value: mine.length }, { label: 'Dalam Proses', value: mine.filter((r) => r.status !== 'Selesai' && r.status !== 'Ditolak').length }, { label: 'Ditunda', value: counts('Ditunda / Menunggu Suku Cadang'), status: 'Ditunda / Menunggu Suku Cadang' }, { label: 'Selesai', value: counts('Selesai'), status: 'Selesai' }]} />
    <PageHeader title="Laporan Terbaru" />
    <ReportTable reports={mine} detailBase="/pelapor/detail" />
  </>
}

function CreateReport() {
  const { user, createReport, handleApiError } = useApp()
  const navigate = useNavigate()
  const [ruanganList, setRuanganList] = useState<ApiRuangan[]>([])
  const [fasilitasList, setFasilitasList] = useState<ApiFasilitas[]>([])
  const [selectedRuanganId, setSelectedRuanganId] = useState('')
  const [selectedFasilitasId, setSelectedFasilitasId] = useState('')
  const [category, setCategory] = useState('')
  const [description, setDescription] = useState('')
  const [photoFiles, setPhotoFiles] = useState<File[]>([])
  const [photoPreviews, setPhotoPreviews] = useState<{ name: string; url: string }[]>([])
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false
    apiRequest<ApiRuangan[]>('/ruangan', 'GET')
      .then((data) => {
        if (!cancelled) setRuanganList(data)
      })
      .catch((err) => {
        if (!cancelled) setError(handleApiError(err, 'Gagal memuat daftar ruangan.'))
      })
    return () => {
      cancelled = true
    }
  }, [handleApiError])

  useEffect(() => {
    if (!selectedRuanganId) return
    let cancelled = false
    apiRequest<ApiFasilitas[]>(`/ruangan/${selectedRuanganId}/fasilitas`, 'GET')
      .then((data) => {
        if (!cancelled) {
          setFasilitasList(data)
          setSelectedFasilitasId('')
        }
      })
      .catch((err) => {
        if (!cancelled) setError(handleApiError(err, 'Gagal memuat daftar fasilitas.'))
      })
    return () => {
      cancelled = true
    }
  }, [selectedRuanganId, handleApiError])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    if (!selectedRuanganId || !selectedFasilitasId || !description.trim()) {
      return setError('Ruangan, fasilitas, dan deskripsi kerusakan wajib diisi.')
    }
    const maxPhotoBytes = Number(import.meta.env.VITE_FOTO_TOTAL_MAX)
    if (maxPhotoBytes > 0 && photoFiles.reduce((total, file) => total + file.size, 0) > maxPhotoBytes) {
      return setError('Total foto maksimal 4 MB per laporan.')
    }
    setSubmitting(true)
    try {
      const formData = new FormData()
      formData.append('id_fasilitas', selectedFasilitasId)
      formData.append('deskripsi', description.trim())
      if (category) formData.append('kategori', category)
      photoFiles.forEach((file) => formData.append('foto[]', file))

      await createReport(formData)
      photoPreviews.forEach((photo) => URL.revokeObjectURL(photo.url))
      navigate('/pelapor/history')
    } catch (err) {
      setError(handleApiError(err, 'Gagal mengirim laporan.'))
    } finally {
      setSubmitting(false)
    }
  }

  const addPhotos = (files: FileList | null) => {
    if (!files) return
    const errors: string[] = []
    const validFiles = Array.from(files).filter((file) => {
      const validType = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
      const validSize = file.size <= 4 * 1024 * 1024
      if (!validType) errors.push(`${file.name} harus berupa JPG, JPEG, PNG, atau WebP.`)
      else if (!validSize) errors.push(`${file.name} melebihi batas ukuran 4 MB.`)
      return validType && validSize
    })
    const remainingSlots = Math.max(0, 5 - photoFiles.length)
    const acceptedFiles = validFiles.slice(0, remainingSlots)
    if (validFiles.length > remainingSlots) {
      errors.push('Maksimal 5 foto bukti kerusakan yang dapat diunggah.')
    }
    setError(errors[0] || '')
    if (!acceptedFiles.length) return
    const previews = acceptedFiles.map((file) => ({ name: file.name, url: URL.createObjectURL(file) }))
    setPhotoFiles((current) => [...current, ...acceptedFiles])
    setPhotoPreviews((current) => [...current, ...previews])
  }

  const removePhoto = (index: number) => {
    URL.revokeObjectURL(photoPreviews[index].url)
    setPhotoFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))
    setPhotoPreviews((current) => current.filter((_, itemIndex) => itemIndex !== index))
  }

  return <>
    <PageHeader title="Buat Laporan Kerusakan" subtitle="Lengkapi informasi fasilitas yang mengalami kerusakan." />
    <form className="card report-form" onSubmit={submit}>
      {error && <div className="form-error"><AlertCircle size={16} />{error}</div>}
      <div className="form-section reporter-section">
        <div className="readonly-section-heading">
          <h2>Informasi Pelapor</h2>
          <span><LockKeyhole size={14} /> Informasi diambil dari akun Anda</span>
        </div>
        <div className="form-grid reporter-grid">
          <label>Nama Pelapor
            <div className="readonly-input"><input name="reporterName" value={user?.name || ''} readOnly tabIndex={-1} aria-readonly="true" /><LockKeyhole size={15} /></div>
          </label>
          <label>Email
            <div className="readonly-input"><input name="reporterEmail" value={user?.email || ''} readOnly tabIndex={-1} aria-readonly="true" /><LockKeyhole size={15} /></div>
          </label>
          <label>Jenis Pelapor
            <div className="readonly-input"><input name="reporterType" value={user?.reporterType || ''} readOnly tabIndex={-1} aria-readonly="true" /><LockKeyhole size={15} /></div>
          </label>
        </div>
      </div>
      <div className="form-section">
        <h2>Informasi Fasilitas</h2>
        <div className="form-grid">
          <label>Ruangan
            <select
              value={selectedRuanganId}
              onChange={(e) => {
                const nextId = e.target.value
                setSelectedRuanganId(nextId)
                setSelectedFasilitasId('')
                setFasilitasList([])
              }}
            >
              <option value="">Pilih ruangan</option>
              {ruanganList.map((r) => (
                <option key={r.id} value={String(r.id)}>
                  {r.gedung} - {r.kode} ({r.nama})
                </option>
              ))}
            </select>
          </label>
          <label>Fasilitas
            <select value={selectedFasilitasId} onChange={(e) => setSelectedFasilitasId(e.target.value)} disabled={!selectedRuanganId}>
              <option value="">{selectedRuanganId ? 'Pilih fasilitas' : 'Pilih ruangan terlebih dahulu'}</option>
              {fasilitasList.map((f) => (
                <option key={f.id} value={String(f.id)}>
                  {f.nama} ({f.kode})
                </option>
              ))}
            </select>
          </label>
          <label>Kategori (Opsional)
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Pilih kategori</option>
              <option value="Elektrikal">Elektrikal</option>
              <option value="Bangunan">Bangunan</option>
              <option value="Furniture">Furniture</option>
              <option value="Internet">Internet</option>
              <option value="Kebersihan">Kebersihan</option>
            </select>
          </label>
          <label className="full">Deskripsi Kerusakan
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={5} placeholder="Jelaskan kerusakan secara jelas" />
          </label>
        </div>
      </div>
      <div className="form-section">
        <h2>Foto Bukti Kerusakan</h2>
        <label className="upload-box">
          <Upload size={28} />
          <strong>Unggah atau pilih foto</strong>
          <span>Maksimal 5 foto (JPG, JPEG, PNG, atau WebP) â€” maksimal 4 MB per foto</span>
          <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" multiple onChange={(e) => addPhotos(e.target.files)} />
        </label>
        {photoPreviews.length > 0 && (
          <div className="photo-preview-grid">
            {photoPreviews.map((photo, index) => (
              <div className="photo-preview" key={`${photo.name}-${index}`}>
                <img src={photo.url} alt={`Preview ${photo.name}`} />
                <div><span>{photo.name}</span><button type="button" onClick={() => removePhoto(index)}>Hapus</button></div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="form-actions">
        <button type="button" className="button secondary" onClick={() => navigate('/pelapor')}>Batal</button>
        <button type="submit" className="button primary" disabled={submitting}>
          {submitting ? 'Mengirim...' : 'Kirim Laporan'}
        </button>
      </div>
    </form>
  </>
}

function PelaporHistory() {
  const { user, reports } = useApp()
  const mine = reports.filter((r) => !r.reporterId || r.reporterId === user?.id)
  return <><PageHeader title="Riwayat Laporan" subtitle="Daftar seluruh laporan kerusakan yang Anda kirim." /><ReportTable reports={mine} detailBase="/pelapor/detail" /></>
}

function formatDateTime(raw?: string | null): string {
  if (!raw || raw === '-') return '-'
  const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T')
  const parsed = new Date(normalized)
  if (Number.isNaN(parsed.getTime())) return raw
  return parsed.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function ReportDetail({ canAdmin = false }: { canAdmin?: boolean }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { reports, fetchReportDetail, upsertReportFromApi, handleApiError, showToast } = useApp()
  const report = reports.find((r) => r.id === id)
  const [loadingDetail, setLoadingDetail] = useState(true)
  const [actionBusy, setActionBusy] = useState(false)
  const [requestedInfo, setRequestedInfo] = useState('')
  const [rejectReason, setRejectReason] = useState('')
  const [completionDescription, setCompletionDescription] = useState('')
  const [completionPhotoFiles, setCompletionPhotoFiles] = useState<File[]>([])
  const [completionPhotoPreviews, setCompletionPhotoPreviews] = useState<{ name: string; url: string }[]>([])
  const [completionPhotoError, setCompletionPhotoError] = useState('')
  const [completionNote, setCompletionNote] = useState('')
  const [sukuCadangList, setSukuCadangList] = useState<ApiSukuCadang[]>([])
  const [selectedPartId, setSelectedPartId] = useState('')
  const [sparePartQuantity, setSparePartQuantity] = useState('1')
  const [sparePartDescription, setSparePartDescription] = useState('')
  const [confirmWaitStock, setConfirmWaitStock] = useState(false)
  const [waitStockNote, setWaitStockNote] = useState('')
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  const reloadDetail = async () => {
    if (!id) return
    setLoadingDetail(true)
    try {
      await fetchReportDetail(id)
    } catch (err) {
      handleApiError(err, 'Gagal memuat detail laporan.')
    } finally {
      setLoadingDetail(false)
    }
  }

  const loadSukuCadang = async () => {
    if (!canAdmin) return
    try {
      const data = await apiRequest<ApiSukuCadang[]>('/suku-cadang', 'GET')
      setSukuCadangList(data)
    } catch {
      // Non-fatal if suku cadang list isn't accessible
    }
  }

  useEffect(() => {
    if (!id) return
    let cancelled = false
    fetchReportDetail(id)
      .catch((err) => {
        if (!cancelled) handleApiError(err, 'Gagal memuat detail laporan.')
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false)
      })
    if (canAdmin) {
      apiRequest<ApiSukuCadang[]>('/suku-cadang', 'GET')
        .then((data) => {
          if (!cancelled) setSukuCadangList(data)
        })
        .catch(() => {
          // Non-fatal if suku cadang list isn't accessible
        })
    }
    return () => {
      cancelled = true
    }
  }, [id, canAdmin, fetchReportDetail, handleApiError])

  if (!report && loadingDetail) return <div className="card empty-state">Memuat detail laporan...</div>
  if (!report) return <div className="card empty-state">Laporan tidak ditemukan.</div>

  const selectedPart = sukuCadangList.find((part) => String(part.id) === selectedPartId)
  const requestedQty = Number(sparePartQuantity)
  const isValidQty = Number.isInteger(requestedQty) && requestedQty >= 1
  const isOutOfStock = Boolean(selectedPart && selectedPart.stok <= 0)
  const isInsufficientStock = Boolean(
    selectedPart && (selectedPart.stok <= 0 || (isValidQty && selectedPart.stok < requestedQty)),
  )
  const canRecordPartUsage = Boolean(selectedPart && isValidQty && !isInsufficientStock && !actionBusy)

  const livePendingPart = report.pendingPartId != null
    ? sukuCadangList.find((part) => part.id === report.pendingPartId)
    : undefined
  const livePendingStock = livePendingPart?.stok ?? report.pendingPartStock ?? 0
  const pendingNeededQty = report.pendingPartQty ?? 1
  const canResumeFromWaitStock = report.pendingPartId != null
    ? livePendingStock >= pendingNeededQty
    : true
  const latestWaitStockHistory = [...report.timeline]
    .reverse()
    .find((item) => item.status === 'Menunggu Stok Suku Cadang')
  const openBack = () => navigate(-1)
  const latestPendingKelengkapan = report.kelengkapanList?.find((k) => !k.jawaban)
  const canStartWork = Boolean(
    report.isVerified &&
    report.rawStatus === 'dilaporkan' &&
    !report.menungguKelengkapan &&
    !report.rejectionTime &&
    (report.kondisiSukuCadang === 'tersedia' || report.kondisiSukuCadang === 'tidak_diperlukan'),
  )

  const runAction = async (fn: () => Promise<void>) => {
    setActionBusy(true)
    try {
      await fn()
    } catch (err) {
      handleApiError(err)
      await reloadDetail()
    } finally {
      setActionBusy(false)
    }
  }

  const verify = () => runAction(async () => {
    const updated = await apiRequest<ApiTiket>(`/tiket/${report.id}/verifikasi`, 'POST')
    upsertReportFromApi(updated)
    showToast('Laporan berhasil diverifikasi. Silakan periksa kondisi suku cadang.')
  })

  const rejectReport = () => runAction(async () => {
    if (!rejectReason.trim()) return showToast('Masukkan alasan penolakan terlebih dahulu.')
    const updated = await apiRequest<ApiTiket>(`/tiket/${report.id}/tolak`, 'POST', {
      alasan_penolakan: rejectReason.trim(),
    })
    upsertReportFromApi(updated)
    setRejectReason('')
    showToast('Laporan telah ditolak')
  })

  const requestInfo = () => runAction(async () => {
    if (!requestedInfo.trim()) return
    await apiRequest(`/tiket/${report.id}/kelengkapan`, 'POST', {
      pesan: requestedInfo.trim(),
    })
    setRequestedInfo('')
    await reloadDetail()
    showToast('Permintaan pelengkapan informasi telah dikirim')
  })

  const addCompletionPhotos = (files: FileList | null) => {
    if (!files) return

    const errors: string[] = []
    const validFiles = Array.from(files).filter((file) => {
      const validType = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
      const validSize = file.size <= 4 * 1024 * 1024

      if (!validType) errors.push(`${file.name} harus berupa JPG, JPEG, PNG, atau WebP.`)
      else if (!validSize) errors.push(`${file.name} melebihi batas ukuran 4 MB.`)

      return validType && validSize
    })

    const existingCount = report.photos?.length ?? 0
    const remainingSlots = Math.max(0, 5 - existingCount - completionPhotoFiles.length)
    const acceptedFiles = validFiles.slice(0, remainingSlots)

    if (validFiles.length > remainingSlots) {
      errors.push(`Maksimal 5 foto untuk satu laporan. Foto yang sudah ada: ${existingCount}.`)
    }

    setCompletionPhotoError(errors[0] || '')
    if (!acceptedFiles.length) return

    const previews = acceptedFiles.map((file) => ({
      name: file.name,
      url: URL.createObjectURL(file),
    }))
    setCompletionPhotoFiles((current) => [...current, ...acceptedFiles])
    setCompletionPhotoPreviews((current) => [...current, ...previews])
  }

  const removeCompletionPhoto = (index: number) => {
    const preview = completionPhotoPreviews[index]
    if (preview) URL.revokeObjectURL(preview.url)

    setCompletionPhotoFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))
    setCompletionPhotoPreviews((current) => current.filter((_, itemIndex) => itemIndex !== index))
  }

  const answerKelengkapan = () => runAction(async () => {
    if (!latestPendingKelengkapan) return
    if (!completionDescription.trim() && completionPhotoFiles.length === 0) {
      setCompletionPhotoError('Isi informasi tambahan atau unggah minimal satu foto.')
      return
    }

    const formData = new FormData()
    if (completionDescription.trim()) formData.append('jawaban', completionDescription.trim())
    completionPhotoFiles.forEach((file) => formData.append('foto[]', file))
    // Gunakan POST + method spoofing agar PHP/Laravel membaca multipart file dengan benar.
    formData.append('_method', 'PATCH')

    await apiRequest(`/tiket/${report.id}/kelengkapan/${latestPendingKelengkapan.id}`, 'POST', formData)

    completionPhotoPreviews.forEach((photo) => URL.revokeObjectURL(photo.url))
    setCompletionDescription('')
    setCompletionPhotoFiles([])
    setCompletionPhotoPreviews([])
    setCompletionPhotoError('')
    await reloadDetail()
    showToast('Informasi dan foto kelengkapan laporan berhasil dikirim')
  })

  const setKondisiSukuCadang = (kondisi: 'belum_tersedia' | 'tersedia' | 'tidak_diperlukan') => runAction(async () => {
    const updated = await apiRequest<ApiTiket>(`/tiket/${report.id}/kondisi-suku-cadang`, 'PATCH', {
      kondisi_suku_cadang: kondisi,
    })
    upsertReportFromApi(updated)
    showToast('Kondisi suku cadang diperbarui')
  })

  const startWork = () => runAction(async () => {
    if (!canStartWork) return
    const updated = await apiRequest<ApiTiket>(`/tiket/${report.id}/mulai`, 'POST')
    upsertReportFromApi(updated)
    showToast('Status diubah menjadi Dikerjakan')
  })

  const recordSparePartUsage = () => runAction(async () => {
    if (!selectedPart || !isValidQty) return showToast('Pilih suku cadang dan jumlah yang valid.')
    if (isInsufficientStock) {
      return showToast(
        isOutOfStock
          ? `Stok ${selectedPart.nama} habis.`
          : `Stok ${selectedPart.nama} tidak mencukupi (tersedia ${selectedPart.stok} ${selectedPart.satuan}).`,
      )
    }
    await apiRequest(`/tiket/${report.id}/pemakaian`, 'POST', {
      items: [{
        id_suku_cadang: selectedPart.id,
        jumlah: requestedQty,
        ...(sparePartDescription.trim() ? { keterangan: sparePartDescription.trim() } : {}),
      }],
    })
    setSelectedPartId('')
    setSparePartQuantity('1')
    setSparePartDescription('')
    await Promise.all([reloadDetail(), loadSukuCadang()])
    showToast('Pemakaian suku cadang berhasil dicatat')
  })

  const confirmWaitingForStock = () => runAction(async () => {
    const payload: Record<string, unknown> = {}
    if (selectedPart && isInsufficientStock) {
      payload.id_suku_cadang = selectedPart.id
      payload.jumlah_dibutuhkan = isValidQty ? requestedQty : 1
    }
    if (waitStockNote.trim()) {
      payload.catatan = waitStockNote.trim()
    }
    const updated = await apiRequest<ApiTiket>(`/tiket/${report.id}/menunggu-stok`, 'POST', payload)
    upsertReportFromApi(updated)
    setConfirmWaitStock(false)
    setWaitStockNote('')
    await Promise.all([reloadDetail(), loadSukuCadang()])
    showToast('Status pekerjaan diubah menjadi Menunggu Stok Suku Cadang')
  })

  const resumeWork = () => runAction(async () => {
    const updated = await apiRequest<ApiTiket>(`/tiket/${report.id}/lanjutkan`, 'POST')
    upsertReportFromApi(updated)
    await Promise.all([reloadDetail(), loadSukuCadang()])
    showToast('Pekerjaan dilanjutkan kembali')
  })

  const refreshStockAndDetail = () => runAction(async () => {
    await Promise.all([reloadDetail(), loadSukuCadang()])
    showToast('Data stok suku cadang diperbarui')
  })

  const finishWork = () => runAction(async () => {
    if (!completionNote.trim()) return showToast('Tuliskan hasil perbaikan terlebih dahulu.')
    if (selectedPart) {
      if (!isValidQty) return showToast('Masukkan jumlah pemakaian suku cadang yang valid.')
      if (isInsufficientStock) {
        return showToast(
          isOutOfStock
            ? `Stok ${selectedPart.nama} habis. Kosongkan pilihan suku cadang atau tunda pekerjaan.`
            : `Stok ${selectedPart.nama} tidak mencukupi (tersedia ${selectedPart.stok} ${selectedPart.satuan}).`,
        )
      }
    }
    const body: Record<string, unknown> = {
      catatan_penyelesaian: completionNote.trim(),
    }
    if (selectedPart && isValidQty) {
      body.items = [{
        id_suku_cadang: selectedPart.id,
        jumlah: requestedQty,
        ...(sparePartDescription.trim() ? { keterangan: sparePartDescription.trim() } : {}),
      }]
    }
    const updated = await apiRequest<ApiTiket>(`/tiket/${report.id}/selesai`, 'POST', body)
    upsertReportFromApi(updated)
    setSelectedPartId('')
    setSparePartQuantity('1')
    setSparePartDescription('')
    await Promise.all([reloadDetail(), loadSukuCadang()])
    showToast('Pekerjaan berhasil ditandai selesai')
  })

  const photoItems = report.photos || []

  return <>
    <button className="back-button" onClick={openBack}><ArrowLeft size={17} /> Kembali</button>
    <PageHeader title={`Detail Laporan ${report.ticket}`} subtitle={`Diperbarui ${new Date(`${report.date}T12:00:00`).toLocaleDateString('id-ID')}`} />
    <div className="detail-layout">
      <div className="detail-main">
        <section className="card detail-card"><div className="detail-title"><h2>Informasi Fasilitas</h2><StatusBadge status={report.status} /></div><dl><div><dt>Nama Fasilitas</dt><dd>{report.facilityName}</dd></div><div><dt>Kategori</dt><dd>{report.category}</dd></div><div><dt>Lokasi</dt><dd>{report.location}</dd></div><div><dt>Tanggal Laporan</dt><dd>{new Date(`${report.date}T12:00:00`).toLocaleDateString('id-ID', { dateStyle: 'long' })}</dd></div></dl><div className="description-box"><strong>Deskripsi Kerusakan</strong><p>{report.description}</p></div></section>
        <section className="card detail-card photo-evidence">
          <h2>Foto Bukti Kerusakan</h2>
          {photoItems.length > 0 ? (
            <div className="photo-gallery">
              {photoItems.map((photo) => (
                <button
                  type="button"
                  className="photo-thumbnail"
                  key={photo.id}
                  onClick={() => photo.url && setLightboxUrl(photo.url)}
                  aria-label={`Perbesar ${photo.name}`}
                >
                  {photo.url && <img src={photo.url} alt={photo.name} />}
                  <span>{photo.name}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="empty-photo">Tidak ada foto bukti kerusakan yang dilampirkan.</p>
          )}
        </section>

        {!canAdmin && report.status === 'Menunggu Kelengkapan' && latestPendingKelengkapan && (
          <section className="card detail-card">
            <h2>Lengkapi Informasi Laporan</h2>
            <p className="help-text">Catatan Admin: {latestPendingKelengkapan.pesan}</p>
            <label className="full-label">Tambahan informasi
              <textarea value={completionDescription} onChange={(e) => setCompletionDescription(e.target.value)} rows={4} placeholder="Tuliskan informasi yang diminta admin..." />
            </label>
            <div className="form-section">
              <h3>Foto Bukti Tambahan</h3>
              <label className="upload-box">
                <Upload size={26} />
                <strong>Unggah atau pilih foto</strong>
                <span>
                  {Math.max(0, 5 - (report.photos?.length ?? 0) - completionPhotoFiles.length)} slot tersisa.
                  Format JPG, JPEG, PNG, atau WebP, maksimal 4 MB per foto.
                </span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  multiple
                  disabled={(report.photos?.length ?? 0) + completionPhotoFiles.length >= 5}
                  onChange={(event) => {
                    addCompletionPhotos(event.target.files)
                    event.currentTarget.value = ''
                  }}
                />
              </label>
              {completionPhotoError && <div className="form-error"><AlertCircle size={16} />{completionPhotoError}</div>}
              {completionPhotoPreviews.length > 0 && (
                <div className="photo-preview-grid">
                  {completionPhotoPreviews.map((photo, index) => (
                    <div className="photo-preview" key={`${photo.name}-${index}`}>
                      <img src={photo.url} alt={`Preview ${photo.name}`} />
                      <div>
                        <span>{photo.name}</span>
                        <button type="button" onClick={() => removeCompletionPhoto(index)}>Hapus</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <button className="button primary" disabled={actionBusy} onClick={answerKelengkapan}>
              {actionBusy ? 'Mengirim...' : 'Kirim Kelengkapan'}
            </button>
          </section>
        )}

        {report.status === 'Ditolak' && (
          <section className="card detail-card">
            <h2>Informasi Penolakan</h2>
            <p>{report.rejectionReason || 'Laporan ditolak oleh Admin Sarpras.'}</p>
          </section>
        )}

        {canAdmin && report.status !== 'Selesai' && report.status !== 'Ditolak' && (
          <section className="card detail-card">
            <h2>Verifikasi & Penanganan</h2>
            {report.status === 'Menunggu Verifikasi' && !report.isVerified && (
              <div className="action-stack">
                <button className="button primary" disabled={actionBusy} onClick={verify}>Informasi Lengkap (Verifikasi)</button>
                <div className="input-inline">
                  <input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Alasan penolakan (jika ditolak)" />
                  <button className="button secondary" disabled={actionBusy} onClick={rejectReport}>Tolak Laporan</button>
                </div>
                <div className="input-inline">
                  <input value={requestedInfo} onChange={(e) => setRequestedInfo(e.target.value)} placeholder="Pesan permintaan pelengkapan informasi" />
                  <button className="button secondary" disabled={actionBusy} onClick={requestInfo}>Minta Lengkapi</button>
                </div>
              </div>
            )}

            {report.isVerified && report.rawStatus === 'dilaporkan' && !report.menungguKelengkapan && (
              <div>
                <h3>Pemeriksaan Ketersediaan Suku Cadang</h3>
                {report.kondisiSukuCadang === 'belum_dicek' && (
                  <p className="help-text">Laporan telah terverifikasi. Silakan pilih kondisi ketersediaan suku cadang untuk memulai perbaikan.</p>
                )}
                <div className="action-stack" style={{ marginBottom: 12 }}>
                  <div className="input-inline">
                    <button
                      type="button"
                      className={`button ${report.kondisiSukuCadang === 'tersedia' ? 'primary' : 'secondary'}`}
                      disabled={actionBusy}
                      onClick={() => setKondisiSukuCadang('tersedia')}
                    >
                      Suku Cadang Tersedia
                    </button>
                    <button
                      type="button"
                      className={`button ${report.kondisiSukuCadang === 'tidak_diperlukan' ? 'primary' : 'secondary'}`}
                      disabled={actionBusy}
                      onClick={() => setKondisiSukuCadang('tidak_diperlukan')}
                    >
                      Tidak Diperlukan
                    </button>
                    <button
                      type="button"
                      className={`button ${report.kondisiSukuCadang === 'belum_tersedia' ? 'primary' : 'secondary'}`}
                      disabled={actionBusy}
                      onClick={() => setKondisiSukuCadang('belum_tersedia')}
                    >
                      Belum Tersedia (Tunda)
                    </button>
                  </div>
                </div>
                {report.status === 'Ditunda / Menunggu Suku Cadang' && (
                  <p className="help-text">Laporan ditunda karena suku cadang belum tersedia.</p>
                )}
                <button className="button primary" disabled={!canStartWork || actionBusy} onClick={startWork}>
                  Mulai Perbaikan
                </button>
              </div>
            )}

            {report.status === 'Dikerjakan' && (
              <div>
                <h3>Pengelolaan Perbaikan</h3>
                <div className="form-grid">
                  <label>Suku Cadang
                    <select value={selectedPartId} onChange={(e) => setSelectedPartId(e.target.value)}>
                      <option value="">Pilih suku cadang (opsional)</option>
                      {sukuCadangList.map((part) => (
                        <option key={part.id} value={String(part.id)}>
                          {part.nama} (Stok: {part.stok} {part.satuan})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>Jumlah yang Digunakan
                    <input type="number" min="1" value={sparePartQuantity} onChange={(e) => setSparePartQuantity(e.target.value)} />
                  </label>
                </div>

                {selectedPart && (
                  <div
                    className={`stock-indicator ${isOutOfStock || (isValidQty && isInsufficientStock)
                      ? 'danger'
                      : !isValidQty
                        ? 'warning'
                        : 'ok'
                      }`}
                    role="status"
                  >
                    {isOutOfStock ? (
                      <>
                        <AlertCircle size={16} />
                        <span>
                          Stok habis: <strong>{selectedPart.nama}</strong> saat ini memiliki stok 0 {selectedPart.satuan}. Silakan tunda pekerjaan ke status Menunggu Stok Suku Cadang.
                        </span>
                      </>
                    ) : !isValidQty ? (
                      <>
                        <AlertCircle size={16} />
                        <span>Masukkan jumlah pemakaian yang valid (minimal 1 {selectedPart.satuan}).</span>
                      </>
                    ) : isInsufficientStock ? (
                      <>
                        <AlertCircle size={16} />
                        <span>
                          Stok tidak mencukupi: <strong>{selectedPart.nama}</strong> tersedia {selectedPart.stok} {selectedPart.satuan}, dibutuhkan {requestedQty} {selectedPart.satuan}.
                        </span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={16} />
                        <span>
                          Stok tersedia: <strong>{selectedPart.nama}</strong> memiliki {selectedPart.stok} {selectedPart.satuan} (mencukupi untuk pemakaian {requestedQty} {selectedPart.satuan}).
                        </span>
                      </>
                    )}
                  </div>
                )}

                <label className="full-label">Keterangan Penggunaan
                  <textarea value={sparePartDescription} onChange={(e) => setSparePartDescription(e.target.value)} rows={2} placeholder="Contoh: Digunakan untuk mengganti lampu koridor..." />
                </label>

                <div className="work-actions-row">
                  <button
                    type="button"
                    className="button primary"
                    disabled={!canRecordPartUsage}
                    onClick={recordSparePartUsage}
                  >
                    Catat Pemakaian Suku Cadang
                  </button>
                  <button
                    type="button"
                    className="button secondary"
                    disabled={actionBusy}
                    onClick={() => setConfirmWaitStock(true)}
                  >
                    <Clock size={15} />
                    Menunggu Stok Suku Cadang
                  </button>
                </div>

                <label className="full-label">Hasil Perbaikan
                  <textarea value={completionNote} onChange={(e) => setCompletionNote(e.target.value)} rows={4} placeholder="Tuliskan hasil perbaikan..." />
                </label>
                <button type="button" className="button primary" disabled={actionBusy} onClick={finishWork}>Tandai Pekerjaan Selesai</button>
              </div>
            )}

            {report.status === 'Menunggu Stok Suku Cadang' && (
              <div className="wait-stock-panel">
                <h3>Menunggu Stok Suku Cadang</h3>
                <div className="wait-stock-box">
                  <p>
                    Pekerjaan perbaikan sedang ditunda sementara karena stok suku cadang belum tersedia atau belum mencukupi.
                  </p>
                  {report.pendingPartId != null && (
                    <div className={`stock-indicator ${canResumeFromWaitStock ? 'ok' : 'danger'}`}>
                      {canResumeFromWaitStock ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                      <span>
                        <strong>{report.pendingPartName || `Suku Cadang #${report.pendingPartId}`}</strong>
                        {' â€” '}
                        Kebutuhan {pendingNeededQty} {report.pendingPartUnit || 'unit'}, stok saat penundaan:{' '}
                        {latestWaitStockHistory?.stockAtPause ?? report.pendingPartStock ?? 0} {report.pendingPartUnit || 'unit'},
                        {' '}stok saat ini: {livePendingStock} {report.pendingPartUnit || 'unit'}.
                        {canResumeFromWaitStock
                          ? ' Stok telah mencukupi dan pekerjaan dapat dilanjutkan.'
                          : ' Stok belum mencukupi untuk melanjutkan pekerjaan.'}
                      </span>
                    </div>
                  )}
                  {(report.pendingPartNote || latestWaitStockHistory?.note) && (
                    <p className="help-text">
                      <strong>Catatan Admin:</strong> {report.pendingPartNote || latestWaitStockHistory?.note}
                    </p>
                  )}
                  <div className="wait-stock-meta">
                    {latestWaitStockHistory?.adminName && (
                      <span>Dicatat oleh: <strong>{latestWaitStockHistory.adminName}</strong></span>
                    )}
                    {latestWaitStockHistory?.date && (
                      <span>Waktu perubahan: <strong>{formatDateTime(latestWaitStockHistory.date)}</strong></span>
                    )}
                  </div>
                </div>

                <div className="work-actions-row">
                  <button
                    type="button"
                    className="button primary"
                    disabled={!canResumeFromWaitStock || actionBusy}
                    onClick={resumeWork}
                  >
                    Lanjutkan Pekerjaan
                  </button>
                  <button
                    type="button"
                    className="button secondary"
                    disabled={actionBusy}
                    onClick={refreshStockAndDetail}
                  >
                    <RefreshCw size={15} />
                    Periksa Ulang Stok
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {report.pemakaianList && report.pemakaianList.length > 0 && (
          <section className="card detail-card">
            <h2>Pemakaian Suku Cadang</h2>
            <ul>
              {report.pemakaianList.map((item, idx) => (
                <li key={item.id ?? idx}>
                  {item.nama_suku_cadang || item.nama || `Suku Cadang #${item.id_suku_cadang}`}: {item.jumlah} {item.satuan || ''}
                  {item.keterangan ? ` (${item.keterangan})` : ''}
                </li>
              ))}
            </ul>
          </section>
        )}

        {report.timeline.length > 0 && (
          <section className="card detail-card">
            <h2>Riwayat Status Pekerjaan</h2>
            <div className="status-history-list">
              {report.timeline.map((item, index) => (
                <article className="status-history-item" key={item.id ?? `${item.title}-${index}`}>
                  <div className="status-history-head">
                    <StatusBadge status={item.status} />
                    <small>{formatDateTime(item.date)}</small>
                  </div>
                  {item.partName && (
                    <dl className="status-history-meta">
                      <div>
                        <dt>Suku Cadang</dt>
                        <dd>{item.partName}</dd>
                      </div>
                      <div>
                        <dt>Jumlah Kebutuhan</dt>
                        <dd>{item.neededQty ?? 1} {item.partUnit || 'unit'}</dd>
                      </div>
                      <div>
                        <dt>Stok Saat Penundaan</dt>
                        <dd>{item.stockAtPause ?? 0} {item.partUnit || 'unit'}</dd>
                      </div>
                    </dl>
                  )}
                  {item.note && (
                    <p className="status-history-note">
                      <strong>Catatan Admin:</strong> {item.note}
                    </p>
                  )}
                  {!item.note && item.description && item.description !== '-' && (
                    <p className="status-history-note">{item.description}</p>
                  )}
                  {item.adminName && (
                    <div className="status-history-actor">
                      Dicatat oleh: <strong>{item.adminName}</strong>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        {report.status === 'Selesai' && (
          <section className="card detail-card">
            <h2>Informasi Penyelesaian</h2>
            <dl><div><dt>Tanggal Penyelesaian</dt><dd>{report.completionDate ? new Date(`${report.completionDate}T12:00:00`).toLocaleDateString('id-ID', { dateStyle: 'long' }) : '-'}</dd></div></dl>
            <div className="description-box"><strong>Hasil Perbaikan</strong><p>{report.completionNote || '-'}</p></div>
          </section>
        )}
      </div>
      <aside className="detail-side">
        <section className="card detail-card"><h2>Informasi Pelapor</h2><dl><div><dt>Nama</dt><dd>{report.reporterName}</dd></div><div><dt>Jenis Pelapor</dt><dd>{report.reporterType}</dd></div><div><dt>Email</dt><dd>{report.reporterEmail}</dd></div></dl></section>
        <section className="card detail-card">
          <h2>Timeline Perkembangan</h2>
          <div className="timeline">
            {report.timeline.map((item, index) => (
              <div className="timeline-item" key={item.id ?? `${item.title}-${index}`}>
                <span style={{ background: statusConfig[item.status].chartColor }} />
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.description}</p>
                  {item.partName && (
                    <div className="timeline-meta">
                      <span>
                        Suku cadang: <strong>{item.partName}</strong> ({item.neededQty ?? 1} {item.partUnit || 'unit'} dibutuhkan, stok saat penundaan: {item.stockAtPause ?? 0} {item.partUnit || 'unit'})
                      </span>
                    </div>
                  )}
                  {item.note && item.note !== item.description && (
                    <div className="timeline-meta">
                      <span>Catatan admin: {item.note}</span>
                    </div>
                  )}
                  {item.adminName && (
                    <div className="timeline-meta">
                      <span>Admin: <strong>{item.adminName}</strong></span>
                    </div>
                  )}
                  <small>{formatDateTime(item.date)}</small>
                </div>
              </div>
            ))}
          </div>
        </section>
      </aside>
    </div>
    {confirmWaitStock && (
      <div
        className="lightbox profile-modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="Konfirmasi status Menunggu Stok Suku Cadang"
        onClick={() => !actionBusy && setConfirmWaitStock(false)}
      >
        <div className="profile-modal" onClick={(event) => event.stopPropagation()}>
          <div className="modal-header">
            <h2>Konfirmasi Perubahan Status</h2>
            <button type="button" disabled={actionBusy} onClick={() => setConfirmWaitStock(false)} aria-label="Tutup">Ã—</button>
          </div>
          <p className="modal-message">
            Apakah Anda yakin ingin mengubah status pekerjaan menjadi <strong>Menunggu Stok Suku Cadang</strong>?
          </p>
          {selectedPart && isInsufficientStock && (
            <div className="stock-indicator danger">
              <AlertCircle size={16} />
              <span>
                Peringatan: Stok <strong>{selectedPart.nama}</strong> tidak mencukupi. Jumlah yang dibutuhkan {isValidQty ? requestedQty : 1} {selectedPart.satuan}, stok tersedia {selectedPart.stok} {selectedPart.satuan}.
              </span>
            </div>
          )}
          {selectedPart && !isInsufficientStock && (
            <div className="stock-indicator warning">
              <AlertCircle size={16} />
              <span>
                Suku cadang dipilih: <strong>{selectedPart.nama}</strong> (kebutuhan {isValidQty ? requestedQty : 1} {selectedPart.satuan}, stok tersedia {selectedPart.stok} {selectedPart.satuan}).
              </span>
            </div>
          )}
          <label>
            Catatan Penundaan (Opsional)
            <textarea
              rows={3}
              value={waitStockNote}
              onChange={(event) => setWaitStockNote(event.target.value)}
              placeholder="Contoh: Menunggu pengadaan lampu proyektor dari gudang pusat"
            />
          </label>
          <div className="modal-actions">
            <button type="button" className="button secondary" disabled={actionBusy} onClick={() => setConfirmWaitStock(false)}>
              Batal
            </button>
            <button type="button" className="button primary" disabled={actionBusy} onClick={confirmWaitingForStock}>
              Ya, Ubah Status
            </button>
          </div>
        </div>
      </div>
    )}
    {lightboxUrl && <div className="lightbox" role="dialog" aria-modal="true" aria-label="Preview foto bukti kerusakan" onClick={() => setLightboxUrl(null)}><button type="button" className="lightbox-close" onClick={() => setLightboxUrl(null)} aria-label="Tutup preview">Ã—</button><img src={lightboxUrl} alt="Foto bukti kerusakan ukuran besar" onClick={(event) => event.stopPropagation()} /></div>}
  </>
}

function AdminDashboard() {
  const { reports } = useApp()
  const dilaporkan = reports.filter((r) => r.status === 'Menunggu Verifikasi').length
  const dikerjakan = reports.filter((r) => r.status === 'Dikerjakan').length
  const menungguStok = reports.filter((r) => r.status === 'Menunggu Stok Suku Cadang').length
  const selesai = reports.filter((r) => r.status === 'Selesai').length
  const ditolak = reports.filter((r) => r.status === 'Ditolak').length

  const chartData = [
    { name: 'Dilaporkan', value: dilaporkan, fill: statusConfig['Menunggu Verifikasi'].chartColor },
    { name: 'Dikerjakan', value: dikerjakan, fill: statusConfig['Dikerjakan'].chartColor },
    { name: 'Menunggu Stok', value: menungguStok, fill: statusConfig['Menunggu Stok Suku Cadang'].chartColor },
    { name: 'Selesai', value: selesai, fill: statusConfig['Selesai'].chartColor },
    { name: 'Ditolak', value: ditolak, fill: statusConfig['Ditolak'].chartColor },
  ]

  return <>
    <PageHeader title="Dashboard Admin Sarpras" subtitle="Ringkasan laporan dan pekerjaan perbaikan." />

    <StatsGrid items={[
      { label: 'Laporan Masuk', value: reports.length },
      { label: 'Dilaporkan', value: dilaporkan, status: 'Menunggu Verifikasi' },
      { label: 'Dikerjakan', value: dikerjakan, status: 'Dikerjakan' },
      { label: 'Menunggu Stok', value: menungguStok, status: 'Menunggu Stok Suku Cadang' },
      { label: 'Perbaikan Selesai', value: selesai, status: 'Selesai' },
      { label: 'Ditolak', value: ditolak, status: 'Ditolak' },
    ]} />
    <div className="dashboard-grid">
      <section className="card chart-card"><h2>Jumlah Laporan per Status</h2><div className="chart-box"><ResponsiveContainer width="100%" height={240}><BarChart data={chartData} margin={{ left: -20 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 10 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="value" radius={[6, 6, 0, 0]}>{chartData.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}</Bar></BarChart></ResponsiveContainer></div></section>
      <section className="card work-card"><h2>Pekerjaan Perbaikan</h2>{reports.filter((r) => r.status === 'Dikerjakan' || r.status === 'Menunggu Stok Suku Cadang').map((r) => <div className="work-item" key={r.id}><div><strong>{r.facilityName}</strong><span>{r.location}</span></div><StatusBadge status={r.status} /></div>)}{!reports.some((r) => r.status === 'Dikerjakan' || r.status === 'Menunggu Stok Suku Cadang') && <div className="empty-cell">Tidak ada pekerjaan aktif.</div>}</section>
    </div>
    <PageHeader title="Laporan Terbaru" />
    <ReportTable
      reports={[...reports]
        .sort((a, b) => (b.createdAt || b.date).localeCompare(a.createdAt || a.date) || Number(b.id) - Number(a.id))
        .slice(0, 5)}
      detailBase="/admin/detail"
      showReporter
    />
  </>
}

function AdminReports() {
  const { reports } = useApp()
  return <><PageHeader title="Manajemen Laporan" subtitle="Kelola seluruh laporan kerusakan yang masuk." /><ReportTable reports={reports} detailBase="/admin/detail" showReporter /></>
}

function AdminWork() {
  const { reports } = useApp()
  const work = reports.filter((r) => r.status === 'Dikerjakan' || r.status === 'Menunggu Stok Suku Cadang' || r.status === 'Selesai')
  return <><PageHeader title="Pengelolaan Perbaikan" subtitle="Pantau pekerjaan perbaikan yang aktif dan telah selesai." /><ReportTable reports={work} detailBase="/admin/detail" showReporter /></>
}

function useRekap(bulan: string) {
  const { handleApiError } = useApp()
  const [rekap, setRekap] = useState<ApiRekap | null>(null)

  useEffect(() => {
    let cancelled = false
    apiRequest<ApiRekap>(`/rekap?bulan=${encodeURIComponent(bulan)}`, 'GET')
      .then((data) => {
        if (!cancelled) setRekap(data)
      })
      .catch((err) => {
        if (!cancelled) handleApiError(err, 'Gagal memuat data rekap.')
      })
    return () => {
      cancelled = true
    }
  }, [bulan, handleApiError])

  return { rekap }
}

function KabagDashboard() {
  const [bulan, setBulan] = useState(CURRENT_MONTH)
  const { rekap } = useRekap(bulan)
  const statusMap = rekap?.status_laporan_masuk || {}
  const dilaporkan = statusMap.dilaporkan || 0
  const dikerjakan = statusMap.dikerjakan || 0
  const menungguStok = statusMap.menunggu_stok_suku_cadang || 0
  const selesai = statusMap.selesai || 0
  const ditolak = rekap?.laporan_ditolak || 0

  const pieData = [
    { name: 'Dilaporkan', value: dilaporkan, fill: statusConfig['Menunggu Verifikasi'].chartColor },
    { name: 'Dikerjakan', value: dikerjakan, fill: statusConfig['Dikerjakan'].chartColor },
    { name: 'Menunggu Stok', value: menungguStok, fill: statusConfig['Menunggu Stok Suku Cadang'].chartColor },
    { name: 'Selesai', value: selesai, fill: statusConfig['Selesai'].chartColor },
    { name: 'Ditolak', value: ditolak, fill: statusConfig['Ditolak'].chartColor },
  ]

  return <>
    <PageHeader
      title="Dashboard Monitoring"
      subtitle="Ringkasan dan tren seluruh laporan kerusakan kampus."
      action={<input type="month" className="period-select" value={bulan} onChange={(e) => setBulan(e.target.value)} />}
    />
    <StatsGrid items={[
      { label: 'Laporan Masuk', value: rekap?.laporan_masuk || 0 },
      { label: 'Dilaporkan', value: dilaporkan, status: 'Menunggu Verifikasi' },
      { label: 'Dikerjakan', value: dikerjakan, status: 'Dikerjakan' },
      { label: 'Menunggu Stok', value: menungguStok, status: 'Menunggu Stok Suku Cadang' },
      { label: 'Perbaikan Selesai', value: rekap?.perbaikan_selesai || 0, status: 'Selesai' },
      { label: 'Ditolak', value: ditolak, status: 'Ditolak' },
    ]} />
    <div className="dashboard-grid">
      <section className="card chart-card"><h2>Jumlah Laporan per Status</h2><div className="chart-box"><ResponsiveContainer width="100%" height={240}><BarChart data={pieData} margin={{ left: -20 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 10 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="value" radius={[6, 6, 0, 0]}>{pieData.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}</Bar></BarChart></ResponsiveContainer></div></section>
      <section className="card chart-card"><h2>Distribusi Status</h2><div className="chart-box pie-box"><ResponsiveContainer width="100%" height={240}><PieChart><Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>{pieData.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></div></section>
    </div>
  </>
}

function RecapDamage() {
  const [bulan, setBulan] = useState(CURRENT_MONTH)
  const { rekap } = useRekap(bulan)
  const categories = (rekap?.kategori || []).map((item) => ({
    category: item.kategori || 'Tanpa kategori',
    value: item.jumlah,
  }))
  const fasilitasList = rekap?.fasilitas || []

  return <>
    <PageHeader
      title="Rekapitulasi Kerusakan"
      subtitle="Analisis frekuensi dan lokasi kerusakan fasilitas."
      action={<input type="month" className="period-select" value={bulan} onChange={(e) => setBulan(e.target.value)} />}
    />
    <StatsGrid className="stats-three" items={[
      { label: 'Total Laporan Kerusakan', value: rekap?.laporan_masuk || 0 },
      { label: 'Jumlah Fasilitas Terdampak', value: fasilitasList.length },
      { label: 'Laporan Ditolak', value: rekap?.laporan_ditolak || 0 },
    ]} />
    <div className="recap-damage-layout">
      <section className="card chart-card recap-chart-card">
        <h2>Kerusakan Berdasarkan Kategori</h2>
        <div className="chart-box recap-chart-box">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categories} layout="vertical" margin={{ left: 16, right: 16, bottom: 12 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" allowDecimals={false} />
              <YAxis type="category" dataKey="category" width={120} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="value" fill="#022759" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="card recap-history-card">
        <h2>Rekap per Fasilitas</h2>
        <div className="table-scroll">
          <table>
            <thead><tr><th>Fasilitas</th><th>Lokasi</th><th>Jumlah</th></tr></thead>
            <tbody>
              {fasilitasList.map((f, idx) => (
                <tr key={f.id_fasilitas ?? idx}>
                  <td>{f.nama || '-'}</td>
                  <td>{[f.gedung, f.kode_ruangan].filter(Boolean).join(' - ') || '-'}</td>
                  <td><strong>{f.jumlah ?? f.total ?? 0}</strong></td>
                </tr>
              ))}
              {fasilitasList.length === 0 && <tr><td colSpan={3} className="empty-cell">Belum ada data fasilitas pada bulan ini.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </>
}

function RecapRepair() {
  const [bulan, setBulan] = useState(CURRENT_MONTH)
  const { rekap } = useRekap(bulan)
  const statusMap = rekap?.status_laporan_masuk || {}
  const total = rekap?.laporan_masuk || 0
  const completed = rekap?.perbaikan_selesai || 0
  const percentage = total ? Math.round((completed / total) * 100) : 0
  const data = [
    { name: 'Dilaporkan', value: statusMap.dilaporkan || 0 },
    { name: 'Dikerjakan', value: statusMap.dikerjakan || 0 },
    { name: 'Menunggu Stok', value: statusMap.menunggu_stok_suku_cadang || 0 },
    { name: 'Selesai', value: statusMap.selesai || 0 },
  ]
  const pemakaian = rekap?.pemakaian_suku_cadang || []

  return <>
    <PageHeader
      title="Rekapitulasi Perbaikan"
      subtitle="Pantau perkembangan penyelesaian perbaikan."
      action={<input type="month" className="period-select" value={bulan} onChange={(e) => setBulan(e.target.value)} />}
    />
    <StatsGrid items={[
      { label: 'Total Laporan', value: total },
      { label: 'Perbaikan Selesai', value: completed, status: 'Selesai' },
      { label: 'Dikerjakan', value: statusMap.dikerjakan || 0, status: 'Dikerjakan' },
      { label: 'Menunggu Stok', value: statusMap.menunggu_stok_suku_cadang || 0, status: 'Menunggu Stok Suku Cadang' },
      { label: 'Dilaporkan', value: statusMap.dilaporkan || 0, status: 'Menunggu Verifikasi' },
    ]} />
    <div className="dashboard-grid">
      <section className="card chart-card"><h2>Perkembangan Penyelesaian</h2><div className="chart-box"><ResponsiveContainer width="100%" height={260}><BarChart data={data} margin={{ left: -20 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 10 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="value" fill="#022759" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></section>
      <section className="card summary-card"><h2>Persentase Penyelesaian</h2><strong className="percentage">{percentage}%</strong><p>{completed} dari {total} laporan telah selesai.</p></section>
    </div>
    <section className="card" style={{ marginTop: 16 }}>
      <h2>Pemakaian Suku Cadang</h2>
      <div className="table-scroll">
        <table>
          <thead><tr><th>Suku Cadang</th><th>Total Dipakai</th></tr></thead>
          <tbody>
            {pemakaian.map((item, idx) => (
              <tr key={item.id ?? item.id_suku_cadang ?? idx}>
                <td>{item.nama || `Suku Cadang #${item.id ?? item.id_suku_cadang ?? '-'}`}</td>
                <td><strong>{item.total_jumlah ?? item.jumlah ?? 0} {item.satuan || ''}</strong></td>
              </tr>
            ))}
            {pemakaian.length === 0 && <tr><td colSpan={2} className="empty-cell">Belum ada pemakaian suku cadang pada bulan ini.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  </>
}

function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/pelapor" element={<Protected role="pelapor"><PelaporDashboard /></Protected>} />
        <Route path="/pelapor/create" element={<Protected role="pelapor"><CreateReport /></Protected>} />
        <Route path="/pelapor/history" element={<Protected role="pelapor"><PelaporHistory /></Protected>} />
        <Route path="/pelapor/detail/:id" element={<Protected role="pelapor"><ReportDetail /></Protected>} />
        <Route path="/pelapor/profile" element={<Protected role="pelapor"><ProfilePage /></Protected>} />
        <Route path="/admin" element={<Protected role="admin"><AdminDashboard /></Protected>} />
        <Route path="/admin/reports" element={<Protected role="admin"><AdminReports /></Protected>} />
        <Route path="/admin/work" element={<Protected role="admin"><AdminWork /></Protected>} />
        <Route path="/admin/stok" element={<Protected role="admin"><StockPage /></Protected>} />
        <Route path="/admin/detail/:id" element={<Protected role="admin"><ReportDetail canAdmin /></Protected>} />
        <Route path="/admin/profile" element={<Protected role="admin"><ProfilePage /></Protected>} />
        <Route path="/kabag" element={<Protected role="kabag"><KabagDashboard /></Protected>} />
        <Route path="/kabag/damage" element={<Protected role="kabag"><RecapDamage /></Protected>} />
        <Route path="/kabag/repair" element={<Protected role="kabag"><RecapRepair /></Protected>} />
        <Route path="/kabag/profile" element={<Protected role="kabag"><ProfilePage /></Protected>} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default function App() {
  return <AppProvider><AppRoutes /></AppProvider>
}
