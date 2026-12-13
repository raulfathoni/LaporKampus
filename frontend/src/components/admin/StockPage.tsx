import { useEffect, useState, type FormEvent } from 'react'
import { useApp } from '../../contexts/AppContext'
import { apiRequest, type ApiSukuCadang } from '../../services/api'

const MAX_STOCK = 4294967295

export function StockPage() {
  const { handleApiError } = useApp()
  const [parts, setParts] = useState<ApiSukuCadang[]>([])
  const [partId, setPartId] = useState('')
  const [stock, setStock] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loadVersion, setLoadVersion] = useState(0)
  const selected = parts.find((part) => String(part.id) === partId)

  useEffect(() => {
    let cancelled = false
    apiRequest<ApiSukuCadang[]>('/suku-cadang')
      .then((data) => { if (!cancelled) setParts(data) })
      .catch((err: unknown) => {
        if (!cancelled) setError(handleApiError(err, 'Daftar suku cadang gagal dimuat.'))
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [handleApiError, loadVersion])

  function pilihKomponen(id: string) {
    const part = parts.find((item) => String(item.id) === id)
    setPartId(id)
    setStock(part ? String(part.stok) : '')
    setError('')
    setNotice('')
  }

  function muatUlang() {
    setParts([])
    setPartId('')
    setStock('')
    setError('')
    setNotice('')
    setLoading(true)
    setLoadVersion((version) => version + 1)
  }

  async function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected || saving) return
    const quantity = Number(stock)
    if (stock.trim() === '' || !Number.isInteger(quantity) || quantity < 0 || quantity > MAX_STOCK) {
      setError('Isi stok dengan bilangan bulat dari 0 sampai 4.294.967.295.')
      return
    }

    setSaving(true)
    setError('')
    setNotice('')
    try {
      const updated = await apiRequest<ApiSukuCadang>('/suku-cadang/' + selected.id + '/stok', 'PATCH', {
        stok: quantity,
        stok_sebelumnya: selected.stok,
      })
      setParts((current) => current.map((part) => part.id === updated.id ? updated : part))
      setStock(String(updated.stok))
      setNotice('Stok ' + updated.nama + ' tersimpan. Jumlah sekarang ' + updated.stok + ' ' + updated.satuan + '.')
    } catch (err) {
      setError(handleApiError(err, 'Stok gagal disimpan.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="stock-page">
      <div className="page-header">
        <div><h1>Stok Suku Cadang</h1><p>Catat jumlah stok yang tersedia untuk perbaikan.</p></div>
        <button className="button secondary" type="button" disabled={loading || saving} onClick={muatUlang}>Muat Ulang Stok</button>
      </div>
      <form className="card report-form" onSubmit={simpan}>
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <div className="form-grid">
          <label>
            Suku cadang
            <select value={partId} disabled={loading || saving} required onChange={(event) => pilihKomponen(event.target.value)}>
              <option value="">{loading ? 'Memuat suku cadang…' : 'Pilih suku cadang'}</option>
              {parts.map((part) => <option key={part.id} value={part.id}>{part.nama} ({part.kode})</option>)}
            </select>
          </label>
          <label>
            Jumlah stok baru{selected ? ' (' + selected.satuan + ')' : ''}
            <input type="number" min={0} max={MAX_STOCK} step={1} required value={stock}
              disabled={!selected || loading || saving} onChange={(event) => setStock(event.target.value)} />
          </label>
        </div>
        <div className="form-actions">
          <button className="button primary" type="submit" disabled={!selected || loading || saving || Number(stock) === selected.stok}>
            {saving ? 'Menyimpan…' : 'Simpan Stok'}
          </button>
        </div>
      </form>
      <div className="card table-scroll">
        <table>
          <thead><tr><th>Kode</th><th>Suku cadang</th><th>Stok saat ini</th></tr></thead>
          <tbody>
            {parts.map((part) => <tr key={part.id}><td>{part.kode}</td><td>{part.nama}</td><td>{part.stok} {part.satuan}</td></tr>)}
            {!parts.length && <tr><td colSpan={3} className="empty-cell">{loading ? 'Memuat stok…' : 'Daftar suku cadang kosong.'}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
