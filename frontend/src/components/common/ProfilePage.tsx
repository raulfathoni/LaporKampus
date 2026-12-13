import { useState } from 'react'
import { AlertCircle, KeyRound, Pencil } from 'lucide-react'
import { useApp } from '../../contexts/AppContext'
import type { User } from '../../types'

function getAccountTypeLabel(user: User | null): string {
  if (!user) return '-'
  if (user.role === 'pelapor') {
    return user.reporterType ? `Pelapor - ${user.reporterType}` : 'Pelapor'
  }
  return user.role === 'admin' ? 'Admin Sarpras' : 'Kepala Bagian Umum'
}

function getRoleLabel(user: User | null): string {
  if (!user) return '-'
  if (user.role === 'pelapor') return 'Pelapor'
  return user.role === 'admin' ? 'Admin Sarpras' : 'Kepala Bagian Umum'
}

export function ProfilePage() {
  const { user, updateProfileName, changePassword, handleApiError, showToast } = useApp()
  const [editName, setEditName] = useState(false)
  const [name, setName] = useState(user?.name || '')
  const [passwordForm, setPasswordForm] = useState(false)
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [profileError, setProfileError] = useState('')
  const [saving, setSaving] = useState(false)

  const accountTypeLabel = getAccountTypeLabel(user)
  const roleLabel = getRoleLabel(user)
  const isActive = user?.isActive !== false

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

  return (
    <div className="profile-page">
      <div className="page-header">
        <div>
          <h1>Profil Pengguna</h1>
          <p>Informasi akun yang sedang digunakan.</p>
        </div>
      </div>

      <section className="profile-layout">
        <section className="card profile-identity" aria-label="Identitas Pengguna">
          <div className="avatar profile-avatar">{user?.name?.charAt(0).toUpperCase() ?? 'U'}</div>
          <h2>{user?.name || '-'}</h2>
          <span className="profile-role-text">{accountTypeLabel}</span>
          <div className={`active-status${isActive ? '' : ' inactive'}`}>
            {isActive ? 'Aktif' : 'Nonaktif'}
          </div>
        </section>

        <section className="card profile-info-card" aria-label="Informasi Akun">
          <div className="profile-card-header">
            <h2>Informasi Akun</h2>
          </div>

          <dl className="profile-info-grid">
            <div>
              <dt>Nama Lengkap</dt>
              <dd>{user?.name || '-'}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{user?.email || '-'}</dd>
            </div>
            <div>
              <dt>Jenis Akun</dt>
              <dd>{accountTypeLabel}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>{roleLabel}</dd>
            </div>
          </dl>

          {profileError && !editName && !passwordForm && (
            <div className="form-error">
              <AlertCircle size={16} />
              {profileError}
            </div>
          )}

          <div className="profile-actions">
            <button
              type="button"
              className="button primary"
              onClick={() => {
                setName(user?.name || '')
                setProfileError('')
                setEditName(true)
              }}
            >
              <Pencil size={15} />
              Edit Profil
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={() => {
                setProfileError('')
                setPasswordForm(true)
              }}
            >
              <KeyRound size={15} />
              Ubah Password
            </button>
          </div>
        </section>
      </section>

      {editName && (
        <div
          className="lightbox profile-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Edit profil"
          onClick={() => setEditName(false)}
        >
          <div className="profile-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit Profil</h2>
              <button type="button" onClick={() => setEditName(false)} aria-label="Tutup">×</button>
            </div>
            <label>
              Nama Lengkap
              <input value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            {profileError && (
              <div className="form-error">
                <AlertCircle size={16} />
                {profileError}
              </div>
            )}
            <div className="modal-actions">
              <button type="button" className="button secondary" onClick={() => setEditName(false)}>Batal</button>
              <button type="button" className="button primary" disabled={saving} onClick={saveName}>Simpan</button>
            </div>
          </div>
        </div>
      )}

      {passwordForm && (
        <div
          className="lightbox profile-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Ubah password"
          onClick={() => setPasswordForm(false)}
        >
          <div className="profile-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <h2>Ubah Password</h2>
              <button type="button" onClick={() => setPasswordForm(false)} aria-label="Tutup">×</button>
            </div>
            <label>
              Password Lama
              <input type="password" value={oldPassword} onChange={(event) => setOldPassword(event.target.value)} />
            </label>
            <label>
              Password Baru
              <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
            </label>
            <label>
              Konfirmasi Password Baru
              <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
            </label>
            {profileError && (
              <div className="form-error">
                <AlertCircle size={16} />
                {profileError}
              </div>
            )}
            <div className="modal-actions">
              <button type="button" className="button secondary" onClick={() => setPasswordForm(false)}>Batal</button>
              <button type="button" className="button primary" disabled={saving} onClick={savePassword}>Simpan Password</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
