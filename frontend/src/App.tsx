import { BrowserRouter, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { AlertCircle, ArrowLeft, Eye, EyeOff, LockKeyhole, Search, Upload } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, CartesianGrid } from 'recharts'
import { AppProvider, useApp } from './contexts/AppContext'
import { AppLayout } from './components/layout/AppLayout'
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
      <div className="login-brand-panel"><img className="login-logo" src="/assets/logo-stacked-transparent.png" alt="LaporKampus" /></div>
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
  return <div className={`stats-grid ${items.length === 5 ? 'stats-five' : ''} ${className}`}>{items.map((item) => <div className="stat-card" key={item.label} style={item.status ? { borderTopColor: statusConfig[item.status].chartColor } : undefined}><span>{item.label}</span><strong>{item.value}</strong></div>)}</div>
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

function PelaporDashboard() {
  const { user, reports } = useApp()
  const navigate = useNavigate()
  const mine = reports.filter((r) => !r.reporterId || r.reporterId === user?.id)
  const counts = (status: ReportStatus) => mine.filter((r) => r.status === status).length
  return <>
    <PageHeader title={`Selamat pagi, ${user?.name?.split(' ')[0]}!`} subtitle="Ringkasan laporan kerusakan fasilitas Anda." action={<button className="button primary" onClick={() => navigate('/pelapor/create')}>+ Buat Laporan</button>} />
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
    const validFiles = Array.from(files).filter((file) => {
      const validType = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
      const validSize = file.size <= 4 * 1024 * 1024
      if (!validType) setError(`${file.name} harus berupa JPG, JPEG, PNG, atau WebP.`)
      else if (!validSize) setError(`${file.name} melebihi batas ukuran 4 MB.`)
      return validType && validSize
    })
    if (!validFiles.length) return
    setError('')
    const previews = validFiles.map((file) => ({ name: file.name, url: URL.createObjectURL(file) }))
    setPhotoFiles((current) => [...current, ...validFiles].slice(0, 5))
    setPhotoPreviews((current) => [...current, ...previews].slice(0, 5))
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
                if (!nextId) {
                  setFasilitasList([])
                  setSelectedFasilitasId('')
                }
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
          <span>Maksimal 5 foto (JPG, JPEG, PNG, atau WebP) — maksimal 4 MB per foto</span>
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

function ReportDetail({ canAdmin = false }: { canAdmin?: boolean }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { reports, fetchReportDetail, upsertReportFromApi, handleApiError, showToast } = useApp()
  const report = reports.find((r) => r.id === id)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [actionBusy, setActionBusy] = useState(false)
  const [requestedInfo, setRequestedInfo] = useState('')
  const [rejectReason, setRejectReason] = useState('')
  const [completionDescription, setCompletionDescription] = useState('')
  const [completionNote, setCompletionNote] = useState('')
  const [progress, setProgress] = useState(50)
  const [sukuCadangList, setSukuCadangList] = useState<ApiSukuCadang[]>([])
  const [selectedPartId, setSelectedPartId] = useState('')
  const [sparePartQuantity, setSparePartQuantity] = useState('1')
  const [sparePartDescription, setSparePartDescription] = useState('')
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  const reloadDetail = useCallback(async () => {
    if (!id) return
    setLoadingDetail(true)
    try {
      const detailed = await fetchReportDetail(id)
      if (detailed.workProgress !== undefined) setProgress(detailed.workProgress)
    } catch (err) {
      handleApiError(err, 'Gagal memuat detail laporan.')
    } finally {
      setLoadingDetail(false)
    }
  }, [id, fetchReportDetail, handleApiError])

  const loadSukuCadang = useCallback(async () => {
    if (!canAdmin) return
    try {
      const data = await apiRequest<ApiSukuCadang[]>('/suku-cadang', 'GET')
      setSukuCadangList(data)
    } catch {
      // Non-fatal if suku cadang list isn't accessible
    }
  }, [canAdmin])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    fetchReportDetail(id)
      .then((detailed) => {
        if (!cancelled && detailed.workProgress !== undefined) {
          setProgress(detailed.workProgress)
        }
      })
      .catch((err) => {
        if (!cancelled) handleApiError(err, 'Gagal memuat detail laporan.')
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

  const answerKelengkapan = () => runAction(async () => {
    if (!completionDescription.trim() || !latestPendingKelengkapan) return
    await apiRequest(`/tiket/${report.id}/kelengkapan/${latestPendingKelengkapan.id}`, 'PATCH', {
      jawaban: completionDescription.trim(),
    })
    setCompletionDescription('')
    await reloadDetail()
    showToast('Informasi laporan berhasil dilengkapi')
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

  const saveProgress = () => runAction(async () => {
    const clamped = Math.max(0, Math.min(99, progress))
    const updated = await apiRequest<ApiTiket>(`/tiket/${report.id}/progres`, 'PATCH', {
      progres: clamped,
    })
    upsertReportFromApi(updated)
    showToast('Progres pekerjaan berhasil diperbarui')
  })

  const recordSparePartUsage = () => runAction(async () => {
    const partId = Number(selectedPartId)
    const qty = Number(sparePartQuantity)
    if (!partId || !qty || qty < 1) return showToast('Pilih suku cadang dan jumlah yang valid.')
    await apiRequest(`/tiket/${report.id}/pemakaian`, 'POST', {
      items: [{
        id_suku_cadang: partId,
        jumlah: qty,
        ...(sparePartDescription.trim() ? { keterangan: sparePartDescription.trim() } : {}),
      }],
    })
    setSelectedPartId('')
    setSparePartQuantity('1')
    setSparePartDescription('')
    await Promise.all([reloadDetail(), loadSukuCadang()])
    showToast('Pemakaian suku cadang berhasil dicatat')
  })

  const finishWork = () => runAction(async () => {
    if (!completionNote.trim()) return showToast('Tuliskan hasil perbaikan terlebih dahulu.')
    const body: Record<string, unknown> = {
      catatan_penyelesaian: completionNote.trim(),
    }
    const partId = Number(selectedPartId)
    const qty = Number(sparePartQuantity)
    if (partId && qty > 0) {
      body.items = [{
        id_suku_cadang: partId,
        jumlah: qty,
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
            <button className="button primary" disabled={actionBusy} onClick={answerKelengkapan}>Kirim Kelengkapan</button>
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
                <label>Progres pekerjaan ({progress}%)
                  <input type="range" min="0" max="99" value={progress} onChange={(e) => setProgress(Number(e.target.value))} />
                </label>
                <button className="button secondary" disabled={actionBusy} onClick={saveProgress}>Simpan Progres</button>

                <div className="form-grid" style={{ marginTop: 16 }}>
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
                <label className="full-label">Keterangan Penggunaan
                  <textarea value={sparePartDescription} onChange={(e) => setSparePartDescription(e.target.value)} rows={2} placeholder="Contoh: Digunakan untuk mengganti lampu koridor..." />
                </label>
                <button type="button" className="button secondary" disabled={!selectedPartId || actionBusy} onClick={recordSparePartUsage} style={{ marginBottom: 16 }}>
                  Catat Pemakaian Suku Cadang
                </button>

                <label className="full-label">Hasil Perbaikan
                  <textarea value={completionNote} onChange={(e) => setCompletionNote(e.target.value)} rows={4} placeholder="Tuliskan hasil perbaikan..." />
                </label>
                <button className="button primary" disabled={actionBusy} onClick={finishWork}>Tandai Pekerjaan Selesai</button>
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
                  {item.nama || `Suku Cadang #${item.id_suku_cadang}`}: {item.jumlah} {item.satuan || ''}
                  {item.keterangan ? ` (${item.keterangan})` : ''}
                </li>
              ))}
            </ul>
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
        <section className="card detail-card"><h2>Timeline Perkembangan</h2><div className="timeline">{report.timeline.map((item, index) => <div className="timeline-item" key={`${item.title}-${index}`}><span style={{ background: statusConfig[item.status].chartColor }} /><div><strong>{item.title}</strong><p>{item.description}</p><small>{item.date}</small></div></div>)}</div></section>
      </aside>
    </div>
    {lightboxUrl && <div className="lightbox" role="dialog" aria-modal="true" aria-label="Preview foto bukti kerusakan" onClick={() => setLightboxUrl(null)}><button type="button" className="lightbox-close" onClick={() => setLightboxUrl(null)} aria-label="Tutup preview">×</button><img src={lightboxUrl} alt="Foto bukti kerusakan ukuran besar" onClick={(event) => event.stopPropagation()} /></div>}
  </>
}

function AdminDashboard() {
  const { reports } = useApp()
  const chartData = Object.entries(statusConfig).map(([status, config]) => ({ name: status, value: reports.filter((r) => r.status === status).length, fill: config.chartColor }))
  return <>
    <PageHeader title="Dashboard Admin Sarpras" subtitle="Ringkasan laporan dan pekerjaan perbaikan." />
    <StatsGrid items={[{ label: 'Total Laporan', value: reports.length }, { label: 'Menunggu Verifikasi', value: reports.filter((r) => r.status === 'Menunggu Verifikasi').length, status: 'Menunggu Verifikasi' }, { label: 'Ditunda', value: reports.filter((r) => r.status === 'Ditunda / Menunggu Suku Cadang').length, status: 'Ditunda / Menunggu Suku Cadang' }, { label: 'Dikerjakan', value: reports.filter((r) => r.status === 'Dikerjakan').length, status: 'Dikerjakan' }, { label: 'Selesai', value: reports.filter((r) => r.status === 'Selesai').length, status: 'Selesai' }]} />
    <div className="dashboard-grid">
      <section className="card chart-card"><h2>Statistik Status Laporan</h2><div className="chart-box"><ResponsiveContainer width="100%" height={240}><BarChart data={chartData} margin={{ left: -20 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 10 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="value" radius={[6, 6, 0, 0]}>{chartData.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}</Bar></BarChart></ResponsiveContainer></div></section>
      <section className="card work-card"><h2>Pekerjaan Perbaikan</h2>{reports.filter((r) => r.status === 'Dikerjakan').map((r) => <div className="work-item" key={r.id}><div><strong>{r.facilityName}</strong><span>{r.location}</span></div><StatusBadge status={r.status} /></div>)}{!reports.some((r) => r.status === 'Dikerjakan') && <div className="empty-cell">Tidak ada pekerjaan aktif.</div>}</section>
    </div>
    <PageHeader title="Laporan Terbaru" />
    <ReportTable reports={[...reports].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)} detailBase="/admin/detail" showReporter />
  </>
}

function AdminReports() {
  const { reports } = useApp()
  return <><PageHeader title="Manajemen Laporan" subtitle="Kelola seluruh laporan kerusakan yang masuk." /><ReportTable reports={reports} detailBase="/admin/detail" showReporter /></>
}

function AdminWork() {
  const { reports } = useApp()
  const work = reports.filter((r) => r.status === 'Dikerjakan' || r.status === 'Selesai')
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
  const selesai = statusMap.selesai || 0
  const ditolak = rekap?.laporan_ditolak || 0

  const pieData = [
    { name: 'Dilaporkan', value: dilaporkan, fill: statusConfig['Menunggu Verifikasi'].chartColor },
    { name: 'Dikerjakan', value: dikerjakan, fill: statusConfig['Dikerjakan'].chartColor },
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
                  <td>{f.nama_fasilitas || '-'}</td>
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
              <tr key={item.id_suku_cadang ?? idx}>
                <td>{item.nama || `Suku Cadang #${item.id_suku_cadang}`}</td>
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

function ProfilePage() {
  const { user, updateProfileName, changePassword, handleApiError, showToast } = useApp()
  const [editName, setEditName] = useState(false)
  const [name, setName] = useState(user?.name || '')
  const [passwordForm, setPasswordForm] = useState(false)
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [profileError, setProfileError] = useState('')
  const [saving, setSaving] = useState(false)

  const saveName = async () => {
    if (!name.trim()) {
      setProfileError('Nama lengkap tidak boleh kosong.')
      return
    }
    setSaving(true)
    try {
      await updateProfileName(name)
      setProfileError('')
      setEditName(false)
      showToast('Nama profil berhasil diperbarui.')
    } catch (err) {
      setProfileError(handleApiError(err, 'Gagal memperbarui nama profil.'))
    } finally {
      setSaving(false)
    }
  }

  const savePassword = async () => {
    if (!oldPassword || !newPassword || !confirmPassword) {
      setProfileError('Semua field password wajib diisi.')
      return
    }
    if (newPassword !== confirmPassword) {
      setProfileError('Konfirmasi password baru tidak sama.')
      return
    }
    setSaving(true)
    try {
      await changePassword(oldPassword, newPassword)
      setProfileError('')
      setPasswordForm(false)
      setOldPassword('')
      setNewPassword('')
      setConfirmPassword('')
      showToast('Password berhasil diperbarui.')
    } catch (err) {
      setProfileError(handleApiError(err, 'Gagal memperbarui password.'))
    } finally {
      setSaving(false)
    }
  }

  return <>
    <PageHeader title="Profil Pengguna" subtitle="Informasi akun yang sedang digunakan." />
    <section className="profile-layout">
      <div className="card profile-identity">
        <div className="avatar profile-avatar">{user?.name.charAt(0) ?? 'U'}</div>
        <h2>{user?.name}</h2>
        <span>{user?.role === 'pelapor' ? `Pelapor - ${user.reporterType}` : user?.role === 'admin' ? 'Admin Sarpras' : 'Kepala Bagian Umum'}</span>
        <div className="active-status">Aktif</div>
      </div>
      <div className="profile-content">
        <section className="card profile-info-card"><h2>Informasi Akun</h2><dl><div><dt>Nama Lengkap</dt><dd>{user?.name}</dd></div><div><dt>Email</dt><dd>{user?.email}</dd></div><div><dt>Jenis Akun</dt><dd>{user?.role === 'pelapor' ? `Pelapor - ${user.reporterType}` : user?.role === 'admin' ? 'Admin Sarpras' : 'Kepala Bagian Umum'}</dd></div><div><dt>Role</dt><dd>{user?.role === 'pelapor' ? 'Pelapor' : user?.role === 'admin' ? 'Admin Sarpras' : 'Kepala Bagian Umum'}</dd></div></dl><div className="profile-actions"><button className="button primary" onClick={() => { setName(user?.name || ''); setProfileError(''); setEditName(true) }}>Edit Profil</button><button className="button secondary" onClick={() => { setProfileError(''); setPasswordForm(true) }}>Ubah Password</button></div></section>
        {profileError && <div className="form-error"><AlertCircle size={16} />{profileError}</div>}
      </div>
    </section>
    {editName && <div className="lightbox profile-modal-backdrop" role="dialog" aria-modal="true" aria-label="Edit profil" onClick={() => setEditName(false)}><div className="profile-modal" onClick={(event) => event.stopPropagation()}><div className="modal-header"><h2>Edit Profil</h2><button type="button" onClick={() => setEditName(false)}>×</button></div><label>Nama Lengkap<input value={name} onChange={(event) => setName(event.target.value)} /></label><div className="modal-actions"><button className="button secondary" onClick={() => setEditName(false)}>Batal</button><button className="button primary" disabled={saving} onClick={saveName}>Simpan</button></div></div></div>}
    {passwordForm && <div className="lightbox profile-modal-backdrop" role="dialog" aria-modal="true" aria-label="Ubah password" onClick={() => setPasswordForm(false)}><div className="profile-modal" onClick={(event) => event.stopPropagation()}><div className="modal-header"><h2>Ubah Password</h2><button type="button" onClick={() => setPasswordForm(false)}>×</button></div><label>Password Lama<input type="password" value={oldPassword} onChange={(event) => setOldPassword(event.target.value)} /></label><label>Password Baru<input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label><label>Konfirmasi Password Baru<input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label><div className="modal-actions"><button className="button secondary" onClick={() => setPasswordForm(false)}>Batal</button><button className="button primary" disabled={saving} onClick={savePassword}>Simpan Password</button></div></div></div>}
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
