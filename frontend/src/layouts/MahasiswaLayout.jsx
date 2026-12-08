import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import { authApi } from '../service/authApi';
import { krsApi } from '../service/krsApi';
import { mapDraftToStudentView, mapPeriodFromApi } from '../utils/academicHelpers';
import {
  HomeIcon,
  CalendarIcon,
  BookOpenIcon,
  DocumentTextIcon,
} from '../assets/icon/IconSvg';

export default function MahasiswaLayout({
  children,
  title = 'Portal Mahasiswa',
  mobileTitle = 'Mahasiswa',
  activeMenu = 'dashboard',
  onSelectMenu,
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isOpenMobile, setIsOpenMobile] = useState(false);
  const authUser = authApi.getUser();

  const [student, setStudent] = useState(null);
  const [periode, setPeriode] = useState(null);
  const [bimbinganCount, setBimbinganCount] = useState(0);

  const loadLayoutData = useCallback(async () => {
    try {
      const [draft, schedules] = await Promise.all([
        krsApi.getDraft(),
        krsApi.getBimbinganSchedules(),
      ]);
      setStudent(mapDraftToStudentView(draft));
      setPeriode(mapPeriodFromApi(draft?.periode));
      setBimbinganCount(Array.isArray(schedules) ? schedules.length : 0);
    } catch {
      // Abaikan jika komponen unmount atau belum terautentikasi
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

  const activeWaitingCount = (student?.waitingList || []).filter((w) => w.status === 'MENUNGGU_KUOTA').length;
  const needsRevision = student?.statusKrs === 'REVISI_DPA';
  const isKrsSah = student?.statusKrs === 'KRS_SAH';

  const notifications = [];
  if (periode && student) {
    if (periode.status === 'BELUM_DIBUKA') {
      notifications.push({
        id: 'n-prekrs',
        type: 'info',
        title: 'Pra-KRS • Daftar Matkul Terjadwal',
        desc: `Tinjau jadwal MK yang dibuka sebelum pengisian dimulai ${periode.tanggalMulai}.`,
        path: '/mahasiswa/krs',
      });
    }
    if (periode.status === 'DITUTUP' && student.statusKrs !== 'KRS_SAH') {
      notifications.push({
        id: 'n-closed',
        type: 'danger',
        title: 'Masa KPRS Berakhir • KRS Belum Sah',
        desc:
          student.statusKrs === 'ESKALASI_KAPRODI'
            ? 'Menunggu pengesahan langsung Kaprodi agar dapat absensi kelas.'
            : 'Belum bisa absensi kelas. Ajukan validasi ke Kaprodi sekarang.',
        path: '/mahasiswa',
      });
    }
    if (student.statusKrs === 'REVISI_DPA') {
      notifications.push({
        id: 'n-rev',
        type: 'danger',
        title: 'Catatan Revisi dari Dosen Wali',
        desc: student.catatanRevisi || 'DPA meminta perbaikan pemilihan mata kuliah.',
        path: '/mahasiswa/krs',
      });
    }
    if (student.statusKrs === 'KRS_SAH') {
      notifications.push({
        id: 'n-sah',
        type: 'success',
        title: 'Dokumen KRS Sah Diterbitkan',
        desc: `Disahkan via ${student.jalurPengesahan}. Diizinkan absensi & masuk kelas.`,
        path: '/mahasiswa/dokumen-krs',
      });
      if (periode.status === 'AKTIF' && periode.fase === 'KPRS') {
        if (student.kprsIzinStatus === 'MENUNGGU_IZIN') {
          notifications.push({
            id: 'n-kprs-wait',
            type: 'info',
            title: 'Menunggu Persetujuan Izin KPRS',
            desc: 'Permohonan izin KPRS Anda sedang ditinjau Dosen Pembimbing.',
            path: '/mahasiswa/krs',
          });
        } else if (student.kprsIzinStatus === 'DIIZINKAN') {
          notifications.push({
            id: 'n-kprs-ok',
            type: 'success',
            title: 'Izin Perubahan KPRS Disetujui DPA',
            desc: student.kprsIzinCatatan || 'Akses ubah/tambah/tukar MK saat KPRS kini terbuka.',
            path: '/mahasiswa/krs',
          });
        } else if (student.kprsIzinStatus === 'DITOLAK') {
          notifications.push({
            id: 'n-kprs-no',
            type: 'danger',
            title: 'Permohonan Izin KPRS Ditolak DPA',
            desc: student.kprsIzinCatatan || 'Periksa catatan DPA sebelum mengajukan ulang.',
            path: '/mahasiswa/krs',
          });
        }
      }
    }
    const autoEnrolled = (student.waitingList || []).filter((w) => w.status === 'TERDAFTAR_OTOMATIS');
    if (autoEnrolled.length > 0) {
      notifications.push({
        id: 'n-auto',
        type: 'success',
        title: 'Pendaftaran Otomatis Antrean Berhasil',
        desc: `${autoEnrolled[0].kode} masuk Kelas ${autoEnrolled[0].assignedClass} secara otomatis.`,
        path: '/mahasiswa/krs?tab=antrean',
      });
    }
    const rejectedProposals = (student.waitingList || []).filter((w) => w.status === 'DITOLAK_KAPRODI');
    if (rejectedProposals.length > 0) {
      notifications.push({
        id: 'n-wl-reject',
        type: 'danger',
        title: 'Kelas Baru Belum Dapat Dibuka',
        desc: `${rejectedProposals[0].kode}: ${rejectedProposals[0].conflictNote || 'Pilih rombel atau MK alternatif lain.'}`,
        path: '/mahasiswa/krs?tab=antrean',
      });
    }
    const conflictWaiting = (student.waitingList || []).filter((w) => w.status === 'BENTROK_JADWAL_SKS');
    if (conflictWaiting.length > 0) {
      notifications.push({
        id: 'n-wl-conflict',
        type: 'warning',
        title: 'Auto-Enroll Tertahan Bentrok / SKS',
        desc: `${conflictWaiting[0].kode}: ${conflictWaiting[0].conflictNote || 'Periksa tab Antrean untuk menyesuaikan KRS.'}`,
        path: '/mahasiswa/krs?tab=antrean',
      });
    }
    if (periode.status === 'AKTIF' && !isKrsSah && student.statusKrs !== 'ESKALASI_KAPRODI') {
      notifications.push({
        id: 'n-bim',
        type: 'info',
        title: `Jadwal Bimbingan DPA Tersinkron (${bimbinganCount} Sesi)`,
        desc: `Periode KRS ${periode.semester} (${periode.status}).`,
        path: '/mahasiswa/bimbingan',
      });
    }
  }

  const menuItems = [
    { id: 'dashboard', label: 'Beranda Mahasiswa', path: '/mahasiswa', icon: <HomeIcon /> },
    {
      id: 'krs',
      label: 'Pengisian KRS & Antrean',
      path: '/mahasiswa/krs',
      icon: <BookOpenIcon />,
      badge: needsRevision
        ? 'Revisi'
        : activeWaitingCount > 0
        ? `${activeWaitingCount} Antre`
        : (student?.selectedClasses || []).length > 0
        ? `${student.selectedClasses.length} MK`
        : null,
      badgeVariant: needsRevision ? 'danger' : activeWaitingCount > 0 ? 'warning' : 'neutral',
    },
    { id: 'bimbingan', label: 'Jadwal Bimbingan DPA', path: '/mahasiswa/bimbingan', icon: <CalendarIcon /> },
    {
      id: 'dokumen-krs',
      label: 'Dokumen KRS Sah',
      path: '/mahasiswa/dokumen-krs',
      icon: <DocumentTextIcon />,
      badge: isKrsSah ? 'Sah' : null,
      badgeVariant: 'success',
    },
  ];

  const handleSelectMenu = (menuItem) => {
    if (onSelectMenu) onSelectMenu(menuItem.id || menuItem);
    if (menuItem.path) navigate(menuItem.path);
  };

  const handleLogout = () => {
    authApi.logout();
  };

  const displayName = student?.nama || authUser?.name || 'Mahasiswa';
  const displayNim = student?.nim || authUser?.identifier || '';
  const displayProdi = student?.prodi || authUser?.student?.prodi || 'S1 Teknik Informatika';

  return (
    <div className="min-h-screen bg-[#F4FAFD] font-sans text-[#23364A] antialiased">
      <Sidebar
        brandTitle="SIAKAD"
        brandSubtitle="Portal Mahasiswa"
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
            name: displayNim ? `${displayName} (${displayNim})` : displayName,
            role: `Mahasiswa • ${displayProdi}`,
          }}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-fade-in">
          {children}
        </main>
      </div>
    </div>
  );
}
