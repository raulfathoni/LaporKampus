import { BrowserRouter, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { AlertCircle, ArrowLeft, Eye, EyeOff, LockKeyhole, Search, Upload } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, CartesianGrid } from 'recharts'
import { AppProvider, useApp } from './contexts/AppContext'
import { AppLayout } from './components/layout/AppLayout'
import { StatusBadge } from './components/common/StatusBadge'
import { statusConfig } from './config/statusConfig'
import type { Report, ReportStatus, Role } from './types'
import { getReportPhoto } from './services/imageStore'
import './App.css'

function Login() {
  const { login, loginError } = useApp()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!email || !password) return setError('Email dan password wajib diisi.')
    const authError = loginError(email, password)
    if (authError) return setError(authError)
    if (!login(email, password)) return setError('Autentikasi gagal.')
    const role: Role = email.toLowerCase().includes('admin') ? 'admin' : email.toLowerCase().includes('kabag') ? 'kabag' : 'pelapor'
    navigate(`/${role}`)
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
          <button className="button primary login-button" type="submit">Masuk</button>
        </form>
      </div>
      <img className="login-wave" src="/assets/wave-decoration.png" alt="" />
    </div>
  )
}

function Protected({ role, children }: { role: Role; children: ReactNode }) {
  const { user } = useApp()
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
  const mine = reports.filter((r) => r.reporterId === user?.id)
  const counts = (status: ReportStatus) => mine.filter((r) => r.status === status).length
  return <>
    <PageHeader title={`Selamat pagi, ${user?.name?.split(' ')[0]}!`} subtitle="Ringkasan laporan kerusakan fasilitas Anda." action={<button className="button primary" onClick={() => navigate('/pelapor/create')}>+ Buat Laporan</button>} />
    <StatsGrid items={[{ label: 'Total Laporan', value: mine.length }, { label: 'Dalam Proses', value: mine.filter((r) => r.status !== 'Selesai').length }, { label: 'Ditunda', value: counts('Ditunda / Menunggu Suku Cadang'), status: 'Ditunda / Menunggu Suku Cadang' }, { label: 'Selesai', value: counts('Selesai'), status: 'Selesai' }]} />
    <PageHeader title="Laporan Terbaru" />
    <ReportTable reports={mine} detailBase="/pelapor/detail" />
  </>
}

function CreateReport() {
  const { user, addReport } = useApp()
  const navigate = useNavigate()
  const [photoFiles, setPhotoFiles] = useState<File[]>([])
  const [photoPreviews, setPhotoPreviews] = useState<{ name: string; url: string }[]>([])
  const [error, setError] = useState('')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const required = ['facilityName', 'category', 'building', 'room', 'description']
    if (required.some((key) => !String(data.get(key) || '').trim())) return setError('Semua data fasilitas dan kerusakan wajib diisi.')
    await addReport({
      reporterId: user?.id,
      reporterName: user?.name || 'Pelapor',
      reporterType: user?.reporterType || 'Mahasiswa',
      reporterEmail: user?.email || '',
      facilityName: String(data.get('facilityName')),
      category: String(data.get('category')) as Report['category'],
      building: String(data.get('building') || ''),
      room: String(data.get('room') || ''),
      location: `${String(data.get('building') || '')}${data.get('room') ? ` - ${String(data.get('room'))}` : ''}`,
      description: String(data.get('description')),
      photoFiles,
    })
    photoPreviews.forEach((photo) => URL.revokeObjectURL(photo.url))
    navigate('/pelapor/history')
  }
  const addPhotos = (files: FileList | null) => {
    if (!files) return
    const validFiles = Array.from(files).filter((file) => {
      const validType = ['image/jpeg', 'image/png'].includes(file.type)
      const validSize = file.size <= 5 * 1024 * 1024
      if (!validType) setError(`${file.name} harus berupa JPG, JPEG, atau PNG.`)
      else if (!validSize) setError(`${file.name} melebihi batas ukuran 5 MB.`)
      return validType && validSize
    })
    if (!validFiles.length) return
    setError('')
    const previews = validFiles.map((file) => ({ name: file.name, url: URL.createObjectURL(file) }))
    setPhotoFiles((current) => [...current, ...validFiles].slice(0, 6))
    setPhotoPreviews((current) => [...current, ...previews].slice(0, 6))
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
      <div className="form-section"><h2>Informasi Fasilitas</h2><div className="form-grid"><label>Nama Fasilitas<input name="facilityName" placeholder="Contoh: AC Ruang D2.201" /></label><label>Kategori<select name="category" defaultValue=""><option value="" disabled>Pilih kategori</option><option>Elektrikal</option><option>Bangunan</option><option>Furniture</option><option>Internet</option><option>Kebersihan</option></select></label><label>Gedung<input name="building" placeholder="Contoh: Gedung D" /></label><label>Ruangan<input name="room" placeholder="Contoh: D2.201" /></label><label className="full">Deskripsi Kerusakan<textarea name="description" rows={5} placeholder="Jelaskan kerusakan secara jelas" /></label></div></div>
      <div className="form-section"><h2>Foto Bukti Kerusakan</h2><label className="upload-box"><Upload size={28} /><strong>Unggah atau pilih foto</strong><span>JPG, JPEG, atau PNG — maksimal 5 MB per foto</span><input type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" multiple onChange={(e) => addPhotos(e.target.files)} /></label>{photoPreviews.length > 0 && <div className="photo-preview-grid">{photoPreviews.map((photo, index) => <div className="photo-preview" key={`${photo.name}-${index}`}><img src={photo.url} alt={`Preview ${photo.name}`} /><div><span>{photo.name}</span><button type="button" onClick={() => removePhoto(index)}>Hapus</button></div></div>)}</div>}</div>
      <div className="form-actions"><button type="button" className="button secondary" onClick={() => navigate('/pelapor')}>Batal</button><button type="submit" className="button primary">Kirim Laporan</button></div>
    </form>
  </>
}

function PelaporHistory() {
  const { user, reports } = useApp()
  const mine = reports.filter((r) => r.reporterId === user?.id)
  return <><PageHeader title="Riwayat Laporan" subtitle="Daftar seluruh laporan kerusakan yang Anda kirim." /><ReportTable reports={mine} detailBase="/pelapor/detail" /></>
}

function ReportDetail({ canAdmin = false }: { canAdmin?: boolean }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { reports, updateReport, setStatus, showToast } = useApp()
  const report = reports.find((r) => r.id === id)
  const [parts, setParts] = useState(false)
  const [requestedInfo, setRequestedInfo] = useState('')
  const [completionNote, setCompletionNote] = useState('')
  const [progress, setProgress] = useState(50)
  const [completionDescription, setCompletionDescription] = useState('')
  const [sparePartName, setSparePartName] = useState(report?.sparePartUsage || '')
  const [sparePartQuantity, setSparePartQuantity] = useState(report?.sparePartQuantity || '')
  const [sparePartDescription, setSparePartDescription] = useState(report?.sparePartDescription || '')
  const [photoUrls, setPhotoUrls] = useState<{ id: string; name: string; url: string }[]>([])
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const urls: string[] = []
    if (!report?.photos?.length) {
      queueMicrotask(() => {
        if (!cancelled) setPhotoUrls([])
      })
      return
    }
    Promise.all(report.photos.map(async (photo) => {
      const blob = await getReportPhoto(report.id, photo.id)
      if (!blob) return null
      const url = URL.createObjectURL(blob)
      urls.push(url)
      return { id: photo.id, name: photo.name, url }
    })).then((loaded) => {
      if (!cancelled) setPhotoUrls(loaded.filter((photo): photo is { id: string; name: string; url: string } => photo !== null))
    })
    return () => {
      cancelled = true
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [report?.id, report?.photos])
  if (!report) return <div className="card empty-state">Laporan tidak ditemukan.</div>

  const openBack = () => navigate(-1)
  const verify = () => {
    showToast('Informasi lengkap. Silakan lanjutkan pemeriksaan suku cadang.')
  }
  const rejectReport = () => {
    setStatus(report.id, 'Ditolak', 'Laporan ditolak', 'Laporan tidak dapat diproses oleh Admin Sarpras.')
    showToast('Laporan telah ditolak')
  }
  const requestInfo = () => {
    if (!requestedInfo.trim()) return
    updateReport(report.id, { requestedInfo: requestedInfo.trim(), adminNotes: requestedInfo.trim() })
    setStatus(report.id, 'Menunggu Kelengkapan', 'Pelengkapan informasi diminta', requestedInfo.trim())
    showToast('Permintaan pelengkapan informasi telah dicatat')
  }
  const updateParts = (available: boolean) => {
    setParts(available)
    updateReport(report.id, { partsAvailable: available })
    if (!available) setStatus(report.id, 'Ditunda / Menunggu Suku Cadang', 'Laporan ditunda', 'Suku cadang belum tersedia. Informasi diteruskan kepada petugas gudang di luar sistem.')
  }
  const startWork = () => {
    if (!report.partsAvailable) return
    setStatus(report.id, 'Dikerjakan', 'Perbaikan dimulai', 'Admin/Teknisi memulai proses perbaikan setelah suku cadang tersedia.')
    showToast('Status diubah menjadi Dikerjakan')
  }
  const saveProgress = () => {
    updateReport(report.id, { workProgress: progress })
    showToast('Progres pekerjaan berhasil diperbarui')
  }
  const finishWork = () => {
    if (!completionNote.trim()) return
    updateReport(report.id, { completionNote: completionNote.trim(), completionDate: new Date().toISOString().slice(0, 10), workProgress: 100, sparePartUsage: sparePartName.trim() || report.sparePartUsage, sparePartQuantity: sparePartQuantity.trim() || report.sparePartQuantity, sparePartDescription: sparePartDescription.trim() || report.sparePartDescription })
    setStatus(report.id, 'Selesai', 'Perbaikan selesai', completionNote.trim())
    showToast('Pekerjaan berhasil ditandai selesai')
  }

  return <>
    <button className="back-button" onClick={openBack}><ArrowLeft size={17} /> Kembali</button>
    <PageHeader title={`Detail Laporan ${report.ticket}`} subtitle={`Diperbarui ${new Date(`${report.date}T12:00:00`).toLocaleDateString('id-ID')}`} />
    <div className="detail-layout">
      <div className="detail-main">
        <section className="card detail-card"><div className="detail-title"><h2>Informasi Fasilitas</h2><StatusBadge status={report.status} /></div><dl><div><dt>Nama Fasilitas</dt><dd>{report.facilityName}</dd></div><div><dt>Kategori</dt><dd>{report.category}</dd></div><div><dt>Lokasi</dt><dd>{report.location}</dd></div><div><dt>Tanggal Laporan</dt><dd>{new Date(`${report.date}T12:00:00`).toLocaleDateString('id-ID', { dateStyle: 'long' })}</dd></div></dl><div className="description-box"><strong>Deskripsi Kerusakan</strong><p>{report.description}</p></div></section>
        <section className="card detail-card photo-evidence"><h2>Foto Bukti Kerusakan</h2>{photoUrls.length > 0 ? <div className="photo-gallery">{photoUrls.map((photo) => <button type="button" className="photo-thumbnail" key={photo.id} onClick={() => setLightboxUrl(photo.url)} aria-label={`Perbesar ${photo.name}`}><img src={photo.url} alt={photo.name} /><span>{photo.name}</span></button>)}</div> : report.photo ? <button type="button" className="photo-thumbnail legacy-photo" onClick={() => setLightboxUrl(report.photo!)}><img src={report.photo} alt="Foto bukti kerusakan" /><span>Foto bukti kerusakan</span></button> : <p className="empty-photo">Tidak ada foto bukti kerusakan yang dilampirkan.</p>}</section>
        {!canAdmin && report.status === 'Menunggu Kelengkapan' && <section className="card detail-card"><h2>Lengkapi Informasi Laporan</h2>{report.adminNotes && <p className="help-text">Catatan Admin: {report.adminNotes}</p>}<label className="full-label">Tambahan informasi<textarea value={completionDescription} onChange={(e) => setCompletionDescription(e.target.value)} rows={4} placeholder="Tuliskan informasi yang diminta admin..." /></label><button className="button primary" onClick={() => { if (!completionDescription.trim()) return; updateReport(report.id, { description: `${report.description}\n\nPelengkap: ${completionDescription.trim()}`, adminNotes: undefined, requestedInfo: undefined }); setStatus(report.id, 'Menunggu Verifikasi', 'Informasi dilengkapi', 'Pelapor telah melengkapi informasi laporan.'); showToast('Informasi laporan berhasil dilengkapi') }}>Kirim Kelengkapan</button></section>}
        {canAdmin && report.status !== 'Selesai' && <section className="card detail-card"><h2>Verifikasi & Penanganan</h2>{report.status === 'Menunggu Verifikasi' && <div className="action-stack"><button className="button primary" onClick={verify}>Informasi Lengkap</button><button className="button secondary" onClick={rejectReport}>Tolak Laporan</button><div className="input-inline"><input value={requestedInfo} onChange={(e) => setRequestedInfo(e.target.value)} placeholder="Pesan permintaan pelengkapan informasi" /><button className="button secondary" onClick={requestInfo}>Minta Lengkapi</button></div></div>}
          {(report.status === 'Menunggu Verifikasi' || report.status === 'Ditunda / Menunggu Suku Cadang') && <div><h3>Pemeriksaan Ketersediaan Suku Cadang</h3><label className="checkbox-row"><input type="checkbox" checked={report.partsAvailable || parts} onChange={(e) => updateParts(e.target.checked)} /><span>Ada sparepart?</span></label>{report.status === 'Ditunda / Menunggu Suku Cadang' && <p className="help-text">Laporan ditunda. Periksa ketersediaan secara manual di gudang; proses gudang tidak dilakukan di aplikasi ini.</p>}{report.partsAvailable && <button className="button primary" onClick={startWork}>Lakukan Perbaikan</button>}</div>}
          {report.status === 'Dikerjakan' && <div><h3>Pengelolaan Perbaikan</h3><label>Progres pekerjaan ({progress}%)<input type="range" min="10" max="90" value={progress} onChange={(e) => setProgress(Number(e.target.value))} /></label><button className="button secondary" onClick={saveProgress}>Simpan Progres</button><div className="form-grid"><label>Nama Suku Cadang<input value={sparePartName} onChange={(e) => setSparePartName(e.target.value)} placeholder="Contoh: Lampu LED" /></label><label>Jumlah yang Digunakan<input value={sparePartQuantity} onChange={(e) => setSparePartQuantity(e.target.value)} placeholder="Contoh: 3 buah" /></label></div><label className="full-label">Keterangan Penggunaan<textarea value={sparePartDescription} onChange={(e) => setSparePartDescription(e.target.value)} rows={3} placeholder="Contoh: Digunakan untuk mengganti lampu koridor..." /></label><label className="full-label">Hasil Perbaikan<textarea value={completionNote} onChange={(e) => setCompletionNote(e.target.value)} rows={4} placeholder="Tuliskan hasil perbaikan..." /></label><button className="button primary" onClick={finishWork}>Tandai Pekerjaan Selesai</button></div>}
        </section>}
        {report.status === 'Selesai' && <section className="card detail-card"><h2>Informasi Penyelesaian</h2><dl><div><dt>Tanggal Penyelesaian</dt><dd>{report.completionDate ? new Date(`${report.completionDate}T12:00:00`).toLocaleDateString('id-ID', { dateStyle: 'long' }) : '-'}</dd></div></dl><div className="description-box"><strong>Hasil Perbaikan</strong><p>{report.completionNote || '-'}</p></div></section>}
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

function KabagDashboard() {
  const { reports } = useApp()
  const pieData = Object.entries(statusConfig).map(([status, config]) => ({ name: status, value: reports.filter((r) => r.status === status).length, fill: config.chartColor }))
  const completed = reports.filter((r) => r.status === 'Selesai').length
  return <>
    <PageHeader title="Dashboard Monitoring" subtitle="Ringkasan dan tren seluruh laporan kerusakan kampus." action={<select className="period-select"><option>Mei 2025</option><option>April 2025</option><option>Seluruh periode</option></select>} />
    <StatsGrid items={[{ label: 'Total Laporan', value: reports.length }, { label: 'Menunggu Verifikasi', value: reports.filter((r) => r.status === 'Menunggu Verifikasi').length, status: 'Menunggu Verifikasi' }, { label: 'Ditunda', value: reports.filter((r) => r.status === 'Ditunda / Menunggu Suku Cadang').length, status: 'Ditunda / Menunggu Suku Cadang' }, { label: 'Dikerjakan', value: reports.filter((r) => r.status === 'Dikerjakan').length, status: 'Dikerjakan' }, { label: 'Selesai', value: completed, status: 'Selesai' }]} />
    <div className="dashboard-grid">
      <section className="card chart-card"><h2>Jumlah Laporan per Status</h2><div className="chart-box"><ResponsiveContainer width="100%" height={240}><BarChart data={pieData} margin={{ left: -20 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 10 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="value" radius={[6, 6, 0, 0]}>{pieData.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}</Bar></BarChart></ResponsiveContainer></div></section>
      <section className="card chart-card"><h2>Distribusi Status</h2><div className="chart-box pie-box"><ResponsiveContainer width="100%" height={240}><PieChart><Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>{pieData.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></div></section>
    </div>
  </>
}

function RecapDamage() {
  const { reports } = useApp()
  const categories = ['Elektrikal', 'Bangunan', 'Furniture', 'Internet', 'Kebersihan'].map((category) => ({ category, value: reports.filter((r) => r.category === category).length }))
  return <>
    <PageHeader title="Rekapitulasi Kerusakan" subtitle="Analisis frekuensi dan lokasi kerusakan fasilitas." action={<select className="period-select"><option>Mei 2025</option><option>April 2025</option><option>Seluruh periode</option></select>} />
    <StatsGrid className="stats-three" items={[{ label: 'Total Laporan Kerusakan', value: reports.length }, { label: 'Fasilitas Paling Sering Rusak', value: 2 }, { label: 'Lokasi Terbanyak', value: 3 }]} />
    <div className="recap-damage-layout">
      <section className="card chart-card recap-chart-card"><h2>Kerusakan Berdasarkan Kategori</h2><div className="chart-box recap-chart-box"><ResponsiveContainer width="100%" height="100%"><BarChart data={categories} layout="vertical" margin={{ left: 16, right: 16, bottom: 12 }}><CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" allowDecimals={false} /><YAxis type="category" dataKey="category" width={105} tick={{ fontSize: 12 }} /><Tooltip /><Bar dataKey="value" fill="#022759" radius={[0, 6, 6, 0]} /></BarChart></ResponsiveContainer></div></section>
      <section className="card recap-history-card"><h2>Riwayat per Fasilitas</h2><ReportTable reports={reports} detailBase="/kabag/detail" /></section>
    </div>
  </>
}

function RecapRepair() {
  const { reports } = useApp()
  const data = [
    { name: 'Menunggu Verifikasi', value: reports.filter((r) => r.status === 'Menunggu Verifikasi').length },
    { name: 'Ditunda', value: reports.filter((r) => r.status === 'Ditunda / Menunggu Suku Cadang').length },
    { name: 'Dikerjakan', value: reports.filter((r) => r.status === 'Dikerjakan').length },
    { name: 'Selesai', value: reports.filter((r) => r.status === 'Selesai').length },
  ]
  const completed = reports.filter((r) => r.status === 'Selesai').length
  const percentage = reports.length ? Math.round(completed / reports.length * 100) : 0
  return <>
    <PageHeader title="Rekapitulasi Perbaikan" subtitle="Pantau perkembangan penyelesaian perbaikan." action={<select className="period-select"><option>Mei 2025</option><option>April 2025</option><option>Seluruh periode</option></select>} />
    <StatsGrid items={[{ label: 'Total Laporan', value: reports.length }, { label: 'Laporan Selesai', value: completed, status: 'Selesai' }, { label: 'Dikerjakan', value: reports.filter((r) => r.status === 'Dikerjakan').length, status: 'Dikerjakan' }, { label: 'Ditunda', value: reports.filter((r) => r.status === 'Ditunda / Menunggu Suku Cadang').length, status: 'Ditunda / Menunggu Suku Cadang' }]} />
    <div className="dashboard-grid"><section className="card chart-card"><h2>Perkembangan Penyelesaian</h2><div className="chart-box"><ResponsiveContainer width="100%" height={260}><BarChart data={data} margin={{ left: -20 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 10 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="value" fill="#022759" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></section><section className="card summary-card"><h2>Persentase Penyelesaian</h2><strong className="percentage">{percentage}%</strong><p>{completed} dari {reports.length} laporan telah selesai.</p></section></div>
  </>
}

function ProfilePage() {
  const { user, updateProfileName, changePassword, showToast } = useApp()
  const [editName, setEditName] = useState(false)
  const [name, setName] = useState(user?.name || '')
  const [passwordForm, setPasswordForm] = useState(false)
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [profileError, setProfileError] = useState('')

  const saveName = () => {
    if (!name.trim()) {
      setProfileError('Nama lengkap tidak boleh kosong.')
      return
    }
    updateProfileName(name)
    setProfileError('')
    setEditName(false)
    showToast('Nama profil berhasil diperbarui.')
  }

  const savePassword = () => {
    if (!oldPassword || !newPassword || !confirmPassword) {
      setProfileError('Semua field password wajib diisi.')
      return
    }
    if (newPassword !== confirmPassword) {
      setProfileError('Konfirmasi password baru tidak sama.')
      return
    }
    const error = changePassword(oldPassword, newPassword)
    if (error) {
      setProfileError(error)
      return
    }
    setProfileError('')
    setPasswordForm(false)
    setOldPassword('')
    setNewPassword('')
    setConfirmPassword('')
    showToast('Password berhasil diperbarui.')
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
    {editName && <div className="lightbox profile-modal-backdrop" role="dialog" aria-modal="true" aria-label="Edit profil" onClick={() => setEditName(false)}><div className="profile-modal" onClick={(event) => event.stopPropagation()}><div className="modal-header"><h2>Edit Profil</h2><button type="button" onClick={() => setEditName(false)}>×</button></div><label>Nama Lengkap<input value={name} onChange={(event) => setName(event.target.value)} /></label><div className="modal-actions"><button className="button secondary" onClick={() => setEditName(false)}>Batal</button><button className="button primary" onClick={saveName}>Simpan</button></div></div></div>}
    {passwordForm && <div className="lightbox profile-modal-backdrop" role="dialog" aria-modal="true" aria-label="Ubah password" onClick={() => setPasswordForm(false)}><div className="profile-modal" onClick={(event) => event.stopPropagation()}><div className="modal-header"><h2>Ubah Password</h2><button type="button" onClick={() => setPasswordForm(false)}>×</button></div><label>Password Lama<input type="password" value={oldPassword} onChange={(event) => setOldPassword(event.target.value)} /></label><label>Password Baru<input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label><label>Konfirmasi Password Baru<input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label><div className="modal-actions"><button className="button secondary" onClick={() => setPasswordForm(false)}>Batal</button><button className="button primary" onClick={savePassword}>Simpan Password</button></div></div></div>}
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
        <Route path="/kabag/detail/:id" element={<Protected role="kabag"><ReportDetail /></Protected>} />
        <Route path="/kabag/profile" element={<Protected role="kabag"><ProfilePage /></Protected>} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default function App() {
  return <AppProvider><AppRoutes /></AppProvider>
}
