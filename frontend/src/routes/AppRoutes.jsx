import React, { useState, useEffect } from 'react';
import LandingPage from '../pages/public/LandingPage';
import { LoginPage } from '../pages/auth';
import NotFoundPage from '../pages/errors/NotFoundPage';
import { authApi } from '../service/authApi';

// Layouts untuk 3 Role Sesuai BPMN
import MahasiswaLayout from '../layouts/MahasiswaLayout';
import DosenLayout from '../layouts/DosenLayout';
import KaprodiLayout from '../layouts/KaprodiLayout';

// Halaman Fitur Mahasiswa (Sesuai BPMN — 4 Menu Terpadu)
import MahasiswaDashboard from '../pages/mahasiswa/MahasiswaDashboard';
import PengisianKrsPage from '../pages/mahasiswa/PengisianKrsPage';
import DokumenKrsSahPage from '../pages/mahasiswa/DokumenKrsSahPage';
import JadwalBimbinganMahasiswaPage from '../pages/mahasiswa/JadwalBimbinganMahasiswaPage';

// Halaman Fitur Dosen DPA (Sesuai BPMN)
import DosenDashboard from '../pages/dosen/DosenDashboard';
import ApprovalKrsPage from '../pages/dosen/ApprovalKrsPage';
import PengaturanJadwalBimbinganPage from '../pages/dosen/PengaturanJadwalBimbinganPage';
import MonitoringMahasiswaBimbinganPage from '../pages/dosen/MonitoringMahasiswaBimbinganPage';

// Halaman Fitur Kaprodi (Sesuai BPMN)
import KaprodiDashboard from '../pages/kaprodi/KaprodiDashboard';
import PenetapanMatakuliahKuotaPage from '../pages/kaprodi/PenetapanMatakuliahKuotaPage';
import PengesahanBypassKaprodiPage from '../pages/kaprodi/PengesahanBypassKaprodiPage';

const ROLE_HOME = {
  mahasiswa: '/mahasiswa',
  dosen: '/dosen',
  kaprodi: '/kaprodi',
};

function AuthGuard({ requiredRoles, children }) {
  const token = authApi.getToken();
  const user = authApi.getUser();

  useEffect(() => {
    if (!token || !user) {
      window.history.replaceState({}, '', '/login');
      window.dispatchEvent(new PopStateEvent('popstate'));
      return;
    }
    if (requiredRoles && !requiredRoles.includes(user.role)) {
      const target = ROLE_HOME[user.role] || '/login';
      window.history.replaceState({}, '', target);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  }, [token, user, requiredRoles]);

  if (!token || !user) return null;
  if (requiredRoles && !requiredRoles.includes(user.role)) return null;
  return children;
}

export default function AppRoutes() {
  const [currentPath, setCurrentPath] = useState(window.location.pathname);

  useEffect(() => {
    const handleLocationChange = () => {
      setCurrentPath(window.location.pathname);
    };

    window.addEventListener('popstate', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
    };
  }, []);

  const path = currentPath.replace(/\/+$/, '') || '/';

  // 1. RUTE PUBLIK (Landing Page)
  if (path === '/') {
    return <LandingPage />;
  }

  // 2. RUTE AUTENTIKASI (Khusus Akun Akademik Terdaftar)
  if (path === '/login') {
    return <LoginPage />;
  }

  // 3. RUTE ROLE 1: MAHASISWA (/mahasiswa/*)
  if (path === '/mahasiswa' || path.startsWith('/mahasiswa/')) {
    let title = 'Portal Mahasiswa';
    let mobileTitle = 'Mahasiswa';
    let activeMenu = 'dashboard';
    let pageComponent = <MahasiswaDashboard />;

    if (path === '/mahasiswa/krs' || path === '/mahasiswa/revisi' || path === '/mahasiswa/antrean') {
      title = 'Pengisian KRS, KPRS & Antrean Kelas';
      mobileTitle = 'KRS & Antrean';
      activeMenu = 'krs';
      pageComponent = (
        <PengisianKrsPage initialTab={path === '/mahasiswa/antrean' ? 'ANTREAN' : 'KATALOG'} />
      );
    } else if (path === '/mahasiswa/dokumen-krs') {
      title = 'Dokumen Kartu Rencana Studi (KRS) Sah';
      mobileTitle = 'Dokumen KRS';
      activeMenu = 'dokumen-krs';
      pageComponent = <DokumenKrsSahPage />;
    } else if (path === '/mahasiswa/bimbingan') {
      title = 'Jadwal Bimbingan Akademik DPA';
      mobileTitle = 'Bimbingan PA';
      activeMenu = 'bimbingan';
      pageComponent = <JadwalBimbinganMahasiswaPage />;
    }

    return (
      <AuthGuard requiredRoles={['mahasiswa']}>
        <MahasiswaLayout title={title} mobileTitle={mobileTitle} activeMenu={activeMenu}>
          {pageComponent}
        </MahasiswaLayout>
      </AuthGuard>
    );
  }

  // 4. RUTE ROLE 2: DOSEN (/dosen/*)
  if (path === '/dosen' || path.startsWith('/dosen/')) {
    let title = 'Portal Dosen Pembimbing Akademik';
    let mobileTitle = 'Dosen PA';
    let activeMenu = 'dashboard';
    let pageComponent = <DosenDashboard />;

    if (path === '/dosen/approval-krs') {
      title = 'Validasi & Persetujuan KRS Mahasiswa';
      mobileTitle = 'Approval KRS';
      activeMenu = 'approval-krs';
      pageComponent = <ApprovalKrsPage />;
    } else if (path === '/dosen/jadwal-bimbingan') {
      title = 'Pengaturan Jadwal Bimbingan PA';
      mobileTitle = 'Jadwal Bimbingan';
      activeMenu = 'jadwal-bimbingan';
      pageComponent = <PengaturanJadwalBimbinganPage />;
    } else if (path === '/dosen/monitoring-bimbingan') {
      title = 'Monitoring Status Validasi & Hak Kuliah';
      mobileTitle = 'Monitoring KRS';
      activeMenu = 'monitoring-bimbingan';
      pageComponent = <MonitoringMahasiswaBimbinganPage />;
    }

    return (
      <AuthGuard requiredRoles={['dosen', 'kaprodi']}>
        <DosenLayout title={title} mobileTitle={mobileTitle} activeMenu={activeMenu}>
          {pageComponent}
        </DosenLayout>
      </AuthGuard>
    );
  }

  // 5. RUTE ROLE 3: KAPRODI (/kaprodi/*)
  if (path === '/kaprodi' || path.startsWith('/kaprodi/')) {
    let title = 'Portal Ketua Program Studi';
    let mobileTitle = 'Kaprodi';
    let activeMenu = 'dashboard';
    let pageComponent = <KaprodiDashboard />;

    if (
      path === '/kaprodi/penetapan-matakuliah' ||
      path === '/kaprodi/kurikulum' ||
      path === '/kaprodi/dosen-pengampu'
    ) {
      title = 'Penetapan Mata Kuliah, Dosen & Jadwal Perkuliahan';
      mobileTitle = 'Penetapan MK & Jadwal';
      activeMenu = 'kurikulum';
      pageComponent = (
        <PenetapanMatakuliahKuotaPage
          initialTab={path === '/kaprodi/dosen-pengampu' ? 'ROSTER' : 'KATALOG'}
        />
      );
    } else if (
      path === '/kaprodi/pembukaan-kelas' ||
      path === '/kaprodi/pengesahan' ||
      path === '/kaprodi/laporan'
    ) {
      title = 'Pusat Otorisasi & Pengesahan Kaprodi';
      mobileTitle = 'Otorisasi & Pengesahan';
      activeMenu = 'pengesahan';
      pageComponent = (
        <PengesahanBypassKaprodiPage
          initialTab={
            path === '/kaprodi/pembukaan-kelas'
              ? 'KELAS_BARU'
              : path === '/kaprodi/laporan'
              ? 'RIWAYAT'
              : 'BYPASS_SLA'
          }
        />
      );
    }

    return (
      <AuthGuard requiredRoles={['kaprodi']}>
        <KaprodiLayout title={title} mobileTitle={mobileTitle} activeMenu={activeMenu}>
          {pageComponent}
        </KaprodiLayout>
      </AuthGuard>
    );
  }

  // 6. RUTE TIDAK DITEMUKAN (404)
  return <NotFoundPage />;
}
