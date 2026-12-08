import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import { authApi } from '../service/authApi';
import { dosenApi } from '../service/dosenApi';
import { krsApi } from '../service/krsApi';
import { mapDosenStudentFromApi, mapPeriodFromApi } from '../utils/academicHelpers';
import {
  HomeIcon,
  CalendarIcon,
  ClipboardCheckIcon,
  ClockIcon,
} from '../assets/icon/IconSvg';

export default function DosenLayout({
  children,
  title = 'Portal Dosen DPA',
  mobileTitle = 'Dosen PA',
  activeMenu = 'dashboard',
  onSelectMenu,
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isOpenMobile, setIsOpenMobile] = useState(false);
  const authUser = authApi.getUser();
  const [records, setRecords] = useState([]);
  const [periode, setPeriode] = useState(null);

  const loadLayoutData = useCallback(async () => {
    try {
      const [studentsRaw, periodRaw] = await Promise.all([
        dosenApi.getStudents(),
        krsApi.getPeriod(),
      ]);
      setRecords((studentsRaw || []).map(mapDosenStudentFromApi));
      setPeriode(mapPeriodFromApi(periodRaw));
    } catch {
      // Handled gracefully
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

  const pendingCount = records.filter((r) => r.statusKrs === 'MENUNGGU_DPA').length;
  const kprsPermissionCount = records.filter(
    (r) => r.statusKrs === 'KRS_SAH' && r.kprsIzinStatus === 'MENUNGGU_IZIN'
  ).length;
  const escalatedCount = records.filter((r) => r.statusKrs === 'ESKALASI_KAPRODI').length;
  const isPeriodeActive = periode?.status === 'AKTIF';

  const notifications = [];
  if (periode) {
    if (periode.status === 'DITUTUP') {
      notifications.push({
        id: 'd-closed',
        type: 'danger',
        title: 'Masa KRS & KPRS Telah Berakhir',
        desc: 'Validasi Dosen Wali ditutup; pengesahan susulan dialihkan ke Kaprodi.',
        path: '/dosen/monitoring-bimbingan',
      });
    } else if (periode.status === 'BELUM_DIBUKA') {
      notifications.push({
        id: 'd-prekrs',
        type: 'info',
        title: 'Tahap Pra-KRS (Penjadwalan Prodi)',
        desc: `Masa pengisian KRS mahasiswa dibuka mulai ${periode.tanggalMulai}.`,
        path: '/dosen/jadwal-bimbingan',
      });
    } else {
      if (kprsPermissionCount > 0) {
        notifications.push({
          id: 'd-kprs-izin',
          type: 'info',
          title: `${kprsPermissionCount} Permohonan Izin KPRS Menunggu`,
          desc: 'Mahasiswa membutuhkan izin Anda sebelum dapat mengubah MK di masa KPRS.',
          path: '/dosen/approval-krs?tab=IZIN_KPRS',
        });
      }
      if (pendingCount > 0) {
        notifications.push({
          id: 'd-wait',
          type: 'warning',
          title: `${pendingCount} Pengajuan KRS Menunggu Validasi`,
          desc: `Validasi perwalian sebelum masa KPRS berakhir (${periode.tanggalSelesai}).`,
          path: '/dosen/approval-krs',
        });
      }
    }
  }

  const totalActionCount = pendingCount + kprsPermissionCount;

  const menuItems = [
    { id: 'dashboard', label: 'Beranda Dosen PA', path: '/dosen', icon: <HomeIcon /> },
    { id: 'jadwal-bimbingan', label: 'Jadwal Bimbingan PA', path: '/dosen/jadwal-bimbingan', icon: <CalendarIcon /> },
    {
      id: 'approval-krs',
      label: 'Evaluasi & Approval KRS',
      path: '/dosen/approval-krs',
      icon: <ClipboardCheckIcon />,
      badge: isPeriodeActive && totalActionCount > 0 ? totalActionCount : null,
      badgeVariant: 'warning',
    },
    {
      id: 'monitoring-bimbingan',
      label: 'Monitoring Status KRS',
      path: '/dosen/monitoring-bimbingan',
      icon: <ClockIcon />,
      badge: escalatedCount > 0 ? escalatedCount : null,
      badgeVariant: 'danger',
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
        brandSubtitle="Dosen Pembimbing (DPA)"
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
          notifications={notifications}
          onToggleSidebar={() => {
            if (window.innerWidth < 1024) {
              setIsOpenMobile(!isOpenMobile);
            } else {
              setIsCollapsed(!isCollapsed);
            }
          }}
          user={{
            name: authUser?.name || 'Dosen Pembimbing',
            role: `Dosen Pembimbing Akademik • NIP ${authUser?.identifier || ''}`,
          }}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-fade-in">
          {children}
        </main>
      </div>
    </div>
  );
}
