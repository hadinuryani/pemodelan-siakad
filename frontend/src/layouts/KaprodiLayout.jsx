import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import { authApi } from '../service/authApi';
import { kaprodiApi } from '../service/kaprodiApi';
import { mapPeriodFromApi } from '../utils/academicHelpers';
import {
  HomeIcon,
  BookOpenIcon,
  ShieldCheckIcon,
} from '../assets/icon/IconSvg';

export default function KaprodiLayout({
  children,
  title = 'Portal Kaprodi',
  mobileTitle = 'Kaprodi',
  activeMenu = 'dashboard',
  onSelectMenu,
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isOpenMobile, setIsOpenMobile] = useState(false);
  const authUser = authApi.getUser();
  const [summary, setSummary] = useState({
    proposalsReady: 0,
    escalatedCount: 0,
  });
  const [periode, setPeriode] = useState(null);

  const loadLayoutData = useCallback(async () => {
    try {
      const dash = await kaprodiApi.getDashboard();
      setSummary({
        proposalsReady: dash?.summary?.proposals_ready || 0,
        escalatedCount: dash?.summary?.escalated_count || 0,
      });
      setPeriode(mapPeriodFromApi(dash?.periode));
    } catch {
      // Abaikan jika backend belum siap; ditangani di halaman
    }
  }, []);

  useEffect(() => {
    loadLayoutData();
    const sync = () => loadLayoutData();
    window.addEventListener('siakad_data_updated', sync);
    return () => window.removeEventListener('siakad_data_updated', sync);
  }, [loadLayoutData]);

  const navigate = (path) => {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const totalActionNeeded = (summary.proposalsReady || 0) + (summary.escalatedCount || 0);

  const notifications = [];
  if (summary.proposalsReady > 0) {
    notifications.push({
      id: 'k-prop',
      type: 'success',
      title: `${summary.proposalsReady} Usulan Kelas Baru Siap Disahkan`,
      desc: 'Antrean kelas sudah memenuhi batas minimal untuk Auto-Enroll.',
      path: '/kaprodi/pembukaan-kelas',
    });
  }
  if (summary.escalatedCount > 0) {
    notifications.push({
      id: 'k-esc',
      type: 'danger',
      title: `${summary.escalatedCount} Berkas Pengesahan Pasca-KPRS`,
      desc: 'Membutuhkan validasi & pengesahan langsung oleh Kaprodi.',
      path: '/kaprodi/pengesahan',
    });
  }
  if (periode?.status === 'BELUM_DIBUKA') {
    notifications.push({
      id: 'k-pre',
      type: 'info',
      title: 'Tahap Pra-KRS (Penjadwalan MK)',
      desc: 'Lengkapi penetapan MK, kuota, dan plotting dosen PJMK.',
      path: '/kaprodi/penetapan-matakuliah',
    });
  }

  const menuItems = [
    { id: 'dashboard', label: 'Beranda Kaprodi', path: '/kaprodi', icon: <HomeIcon /> },
    { id: 'kurikulum', label: 'Penetapan MK & Jadwal', path: '/kaprodi/penetapan-matakuliah', icon: <BookOpenIcon /> },
    {
      id: 'pengesahan',
      label: 'Otorisasi & Pengesahan',
      path: '/kaprodi/pengesahan',
      icon: <ShieldCheckIcon />,
      badge: totalActionNeeded > 0 ? totalActionNeeded : null,
      badgeVariant: summary.escalatedCount > 0 ? 'danger' : 'warning',
    },
  ];

  const handleSelectMenu = (menuItem) => {
    if (onSelectMenu) onSelectMenu(menuItem.id || menuItem);
    if (menuItem.path) navigate(menuItem.path);
  };

  const handleLogout = () => {
    authApi.logout();
  };

  return (
    <div className="min-h-screen bg-[#F4FAFD] font-sans text-[#23364A] antialiased">
      <Sidebar
        brandTitle="SIAKAD"
        brandSubtitle="Ketua Program Studi"
        items={menuItems}
        activeMenu={activeMenu}
        onSelectMenu={handleSelectMenu}
        onLogout={handleLogout}
        isCollapsed={isCollapsed}
        isOpenMobile={isOpenMobile}
        onCloseMobile={() => setIsOpenMobile(false)}
      />

      <div
        className={`flex flex-col min-h-screen transition-all duration-300 ease-in-out ${
          isCollapsed ? 'lg:pl-20' : 'lg:pl-72'
        }`}
      >
        <Navbar
          title={title}
          mobileTitle={mobileTitle}
          onToggleSidebar={() => {
            if (window.innerWidth < 1024) {
              setIsOpenMobile(!isOpenMobile);
            } else {
              setIsCollapsed(!isCollapsed);
            }
          }}
          user={{
            name: authUser?.name || 'Dr. Fika Hastarita Rachman, S.T., M.Eng.',
            role: 'Koordinator Program Studi S1 Teknik Informatika',
          }}
          notifications={notifications}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-fade-in">
          {children}
        </main>
      </div>
    </div>
  );
}
