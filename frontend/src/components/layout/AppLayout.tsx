import { NavLink, useNavigate } from 'react-router-dom'
import { BarChart3, ClipboardList, FileCheck2, Home, LogOut, Menu, Package, PieChart, PlusCircle, UserRound, Wrench, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useApp } from '../../contexts/AppContext'
import type { Role } from '../../types'

const navByRole: Record<Role, { label: string; path: string; icon: typeof Home }[]> = {
  pelapor: [
    { label: 'Dashboard', path: '/pelapor', icon: Home },
    { label: 'Buat Laporan', path: '/pelapor/create', icon: PlusCircle },
    { label: 'Riwayat Laporan', path: '/pelapor/history', icon: ClipboardList },
    { label: 'Profil', path: '/pelapor/profile', icon: UserRound },
  ],
  admin: [
    { label: 'Dashboard', path: '/admin', icon: Home },
    { label: 'Manajemen Laporan', path: '/admin/reports', icon: ClipboardList },
    { label: 'Pengelolaan Perbaikan', path: '/admin/work', icon: Wrench },
    { label: 'Stok Suku Cadang', path: '/admin/stok', icon: Package },
    { label: 'Profil', path: '/admin/profile', icon: UserRound },
  ],
  kabag: [
    { label: 'Dashboard', path: '/kabag', icon: BarChart3 },
    { label: 'Rekapitulasi Kerusakan', path: '/kabag/damage', icon: PieChart },
    { label: 'Rekapitulasi Perbaikan', path: '/kabag/repair', icon: FileCheck2 },
    { label: 'Profil', path: '/kabag/profile', icon: UserRound },
  ],
}

export function AppLayout({ role, children }: { role: Role; children: ReactNode }) {
  const { user, logout } = useApp()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const nav = navByRole[role]

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <img src="/assets/logo-horizontal-transparent.png" alt="LaporKampus" />
          <button className="mobile-close" onClick={() => setOpen(false)} aria-label="Tutup navigasi"><X size={20} /></button>
        </div>
        <nav className="sidebar-nav" aria-label="Navigasi utama">
          {nav.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === `/${role}`}
              onClick={() => setOpen(false)}
              className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}
            >
              <item.icon size={18} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <button className="logout-button" onClick={handleLogout}>
          <LogOut size={18} />
          <span>Keluar</span>
        </button>
      </aside>
      {open && <button className="sidebar-overlay" aria-label="Tutup menu" onClick={() => setOpen(false)} />}
      <div className="main-area">
        <header className="topbar">
          <button className="menu-button" onClick={() => setOpen(true)} aria-label="Buka navigasi"><Menu size={22} /></button>
          <div className="topbar-spacer" />
          <div className="topbar-user">
            <div>
              <strong>{user?.name}</strong>
              <span>{role === 'pelapor' ? 'Mahasiswa / Dosen' : role === 'admin' ? 'Admin Sarpras' : 'Kepala Bagian Umum'}</span>
            </div>
            <div className="avatar">{user?.name.charAt(0) ?? 'U'}</div>
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  )
}
