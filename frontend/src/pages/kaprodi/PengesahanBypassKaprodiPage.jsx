/**
 * ========================================================================================
 * MODUL FITUR: Pusat Otorisasi & Pengesahan Kaprodi (Terhubung Penuh ke siakadStore)
 * ROLE BPMN   : Kaprodi (Koordinator Program Studi)
 * AKTIVITAS BPMN TERKAIT:
 *   1. [Gateway] Antrean Cukup Kuota?
 *   2. [Task] Kaprodi Sahkan Pembukaan Kelas Baru
 *   3. [Engine] Pendaftaran Otomatis Mahasiswa Antrean (Auto-Enroll)
 *   4. [IntermediateEvent] Masa KRS & KPRS Berakhir (Ditutup Serentak)
 *   5. [Task] Pengesahan Langsung oleh Kaprodi
 *   6. [Engine] Penerbitan Dokumen KRS Sah
 * ========================================================================================
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Card,
  CardBody,
  Button,
  Badge,
  Drawer,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
  Alert,
} from '../../components/ui';
import {
  ShieldCheckIcon,
  PlusIcon,
  UsersIcon,
  ClockIcon,
  CheckCircleIcon,
  SearchIcon,
  CheckIcon,
  CloseIcon,
  BookOpenIcon,
  LockIcon,
  AlertTriangleIcon,
} from '../../assets/icon/IconSvg';
import { kaprodiApi } from '../../service/kaprodiApi';
import {
  formatDateTimeID,
  mapDosenStudentFromApi,
  mapPeriodFromApi,
  mapCourseFromApi,
  findClassScheduleConflict,
  findFirstAvailableScheduleSlot,
  validateQuotaAgainstClassroom,
} from '../../utils/academicHelpers';

export default function PengesahanBypassKaprodiPage({ initialTab = 'KELAS_BARU' }) {
  const [activeMainTab, setActiveMainTab] = useState(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [alertNotice, setAlertNotice] = useState(null);

  // Sync tab with route prop changes during render or state helper
  const [prevInitialTab, setPrevInitialTab] = useState(initialTab);
  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    setActiveMainTab(initialTab);
  }

  // State live dari REST API Kaprodi
  const [periodeKRS, setPeriodeKRS] = useState(() => mapPeriodFromApi(null));
  const [waitingListProposals, setWaitingListProposals] = useState([]);
  const [escalatedList, setEscalatedList] = useState([]);
  const [approvedHistory, setApprovedHistory] = useState([]);
  const [lecturers, setLecturers] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [dash, master, coursesRaw] = await Promise.all([
        kaprodiApi.getDashboard(),
        kaprodiApi.getMasterData(),
        kaprodiApi.getCourses(),
      ]);
      setCourses((coursesRaw || []).map(mapCourseFromApi));
      setPeriodeKRS(mapPeriodFromApi(dash?.periode));
      setWaitingListProposals(
        (dash?.proposals || []).map((p) => ({
          id: p.id,
          courseId: p.course_id,
          kodeMK: p.kode_mk,
          namaMK: p.nama_mk,
          sks: p.sks,
          semester: p.semester,
          kelasAsal: p.kelas_asal || [],
          jumlahAntrean: p.jumlah_antrean,
          ambangBatas: p.ambang_batas,
          statusCukup: Boolean(p.status_cukup),
          usulanKelas: p.usulan_kelas,
          classLetter: p.class_letter,
          kapasitasBaru: p.kapasitas_baru || 40,
          maxKapasitasBaru: p.max_kapasitas_baru || 50,
          defaultPjmkId: p.default_pjmk_id || null,
          dosenKandidat: p.default_pjmk || 'Belum Ditetapkan',
          defaultRuangId: p.default_ruang_id || null,
          ruangKandidat: p.default_ruang || 'Belum Ditetapkan',
          waitingStudents: (p.waiting_students || []).map((w) => ({
            studentId: w.student_id,
            nim: w.nim,
            nama: w.nama,
            ipk: w.ipk,
            kelasDiminta: w.kelas_diminta,
            nomorAntrean: w.nomor_antrean,
            waktuDaftar: formatDateTimeID(w.waktu_daftar),
          })),
        }))
      );
      setEscalatedList((dash?.escalated_students || []).map(mapDosenStudentFromApi));
      setApprovedHistory(
        (dash?.audit_history || []).map((h) => ({
          ...h,
          waktu: formatDateTimeID(h.waktu),
        }))
      );
      setLecturers(master?.lecturers || []);
      setClassrooms(master?.classrooms || []);
    } catch (err) {
      setAlertNotice({
        title: 'Gagal Memuat Data Otorisasi',
        message: err.message || 'Terjadi gangguan komunikasi dengan server.',
        type: 'danger',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const sync = () => loadData();
    window.addEventListener('siakad_data_updated', sync);
    return () => window.removeEventListener('siakad_data_updated', sync);
  }, [loadData]);

  // State Drawers / Modals
  const [activeProposal, setActiveProposal] = useState(null);
  const [classConfig, setClassConfig] = useState({
    pjmkId: '',
    ruangId: '',
    hari: 'Kamis',
    jam: '10:30 - 13:00',
    kapasitasBaru: 40,
  });
  const [isApproveClassModalOpen, setIsApproveClassModalOpen] = useState(false);
  const [approveClassError, setApproveClassError] = useState('');
  const [isRejectClassModalOpen, setIsRejectClassModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [isDetailAntreanDrawerOpen, setIsDetailAntreanDrawerOpen] = useState(false);
  const [classFilterTab, setClassFilterTab] = useState('ALL');

  const allClassRosters = useMemo(() => {
    const list = [];
    courses.forEach((c) => {
      c.kelasList.forEach((k) => {
        list.push({
          classId: k.id,
          courseId: c.id,
          statusPenawaran: c.statusPenawaran || 'DITAWARKAN',
          kodeMK: c.kode,
          namaMK: c.nama,
          className: k.nama,
          pjmkId: k.pjmkId || null,
          ruangId: k.ruangId || null,
          hari: k.hari,
          jam: k.jam,
        });
      });
    });
    return list;
  }, [courses]);

  const [activeEscalation, setActiveEscalation] = useState(null);
  const [isBypassModalOpen, setIsBypassModalOpen] = useState(false);
  const [isDetailKrsDrawerOpen, setIsDetailKrsDrawerOpen] = useState(false);
  const [catatanKaprodi, setCatatanKaprodi] = useState('');
  const [bypassDpaFilter, setBypassDpaFilter] = useState('ALL');
  const [historyFilterType, setHistoryFilterType] = useState('ALL');

  const uniqueEscalationDpas = useMemo(
    () => [...new Set(escalatedList.map((r) => r.dpa).filter(Boolean))],
    [escalatedList]
  );

  // Handlers Pembukaan & Penolakan Kelas Baru
  const handleOpenApproveClass = (prop) => {
    const targetPjmkId = prop.defaultPjmkId || lecturers[0]?.id || '';
    const targetRuangId = prop.defaultRuangId || classrooms[0]?.id || '';
    const suggestedSlot = findFirstAvailableScheduleSlot(allClassRosters, {
      ruangId: targetRuangId,
      pjmkId: targetPjmkId,
      preferredHari: 'Kamis',
      preferredJam: '10:30 - 13:00',
    });
    setActiveProposal(prop);
    setApproveClassError('');
    setClassConfig({
      pjmkId: targetPjmkId,
      ruangId: targetRuangId,
      hari: suggestedSlot.hari,
      jam: suggestedSlot.jam,
      kapasitasBaru: prop.kapasitasBaru || 40,
    });
    setIsApproveClassModalOpen(true);
  };

  const handleOpenRejectClass = (prop) => {
    setActiveProposal(prop);
    setRejectReason('Kapasitas ruang kuliah atau ketersediaan dosen pengampu belum memungkinkan pembukaan kelas baru saat ini.');
    setIsRejectClassModalOpen(true);
  };

  const handleConfirmRejectClass = async () => {
    if (!activeProposal || submitting) return;
    setSubmitting(true);
    try {
      const res = await kaprodiApi.rejectNewClassProposal(activeProposal.courseId, rejectReason.trim());
      setIsRejectClassModalOpen(false);
      setIsDetailAntreanDrawerOpen(false);
      setAlertNotice({
        title: 'Usulan Pembukaan Kelas Baru Ditolak',
        message: res?.message || `${activeProposal.usulanKelas} (${activeProposal.namaMK}) belum dapat dibuka. Mahasiswa antrean telah diberi notifikasi.`,
        type: 'warning',
      });
    } catch (err) {
      setAlertNotice({
        title: 'Gagal Menolak Usulan Kelas',
        message: err.message,
        type: 'danger',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenDetailAntrean = (prop) => {
    setActiveProposal(prop);
    setIsDetailAntreanDrawerOpen(true);
  };

  const handleConfirmApproveClass = async () => {
    if (!activeProposal || submitting) return;
    setApproveClassError('');
    const clash = findClassScheduleConflict(
      allClassRosters,
      {
        hari: classConfig.hari,
        jam: classConfig.jam,
        ruangId: Number(classConfig.ruangId) || null,
        pjmkId: Number(classConfig.pjmkId) || null,
      },
      { classrooms, lecturers }
    );
    if (clash) {
      setApproveClassError(clash.message);
      return;
    }

    const quotaCheck = validateQuotaAgainstClassroom(
      classConfig.kapasitasBaru,
      classConfig.ruangId,
      classrooms,
      activeProposal.maxKapasitasBaru || 50
    );
    if (!quotaCheck.valid) {
      setApproveClassError(quotaCheck.message);
      return;
    }

    setSubmitting(true);
    try {
      const [jamMulai = '10:30', jamSelesai = '13:00'] = String(classConfig.jam || '10:30 - 13:00')
        .split('-')
        .map((s) => s.trim());
      const res = await kaprodiApi.approveNewClassProposal(activeProposal.courseId, {
        pjmk_id: Number(classConfig.pjmkId) || 0,
        ruang_id: Number(classConfig.ruangId) || 0,
        hari: classConfig.hari,
        jam_mulai: jamMulai,
        jam_selesai: jamSelesai,
        kapasitas_baru: Number(classConfig.kapasitasBaru) || 0,
      });
      setIsApproveClassModalOpen(false);
      setIsDetailAntreanDrawerOpen(false);
      const enrolledCount = res?.enrolled_count ?? activeProposal.jumlahAntrean;
      const defaultMsg = `${activeProposal.usulanKelas} (${activeProposal.namaMK}) resmi dibuka (batas ${classConfig.kapasitasBaru} kursi). Engine SIAKAD otomatis mendaftarkan ${enrolledCount} mahasiswa antrean ke rombel baru.`;
      setAlertNotice({
        title: 'Kelas Baru Disahkan & Auto-Enrollment Aktif!',
        message: res?.message || defaultMsg,
        type: 'success',
      });
    } catch (err) {
      setApproveClassError(err.message);
      setAlertNotice({
        title: 'Gagal Mengesahkan Kelas Baru',
        message: err.message,
        type: 'danger',
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Handlers Pengesahan Susulan (Ambil Alih Validasi Kaprodi)
  const handleTogglePeriodeKprs = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const nextStatus = periodeKRS.status === 'AKTIF' ? 'DITUTUP' : 'AKTIF';
      const updatedRaw = await kaprodiApi.updatePeriod({
        tahun_akademik: periodeKRS.tahunAkademik,
        semester: periodeKRS.semesterName || 'Ganjil',
        status: nextStatus,
        fase: nextStatus === 'DITUTUP' ? 'DITUTUP' : 'KRS',
        tanggal_mulai: periodeKRS.tanggalMulai,
        tanggal_selesai_krs: periodeKRS.tanggalSelesaiKrs,
        tanggal_mulai_kprs: periodeKRS.tanggalMulaiKprs,
        tanggal_selesai: periodeKRS.tanggalSelesai,
        catatan: periodeKRS.catatan || '',
      });
      const updated = mapPeriodFromApi(updatedRaw);
      setAlertNotice({
        title:
          updated.status === 'DITUTUP'
            ? 'Masa KRS & KPRS Diakhiri!'
            : 'Masa KRS & KPRS Dibuka Kembali!',
        message:
          updated.status === 'DITUTUP'
            ? 'Hak validasi Dosen Wali kini ditutup. Berkas yang belum divalidasi DPA dialihkan ke kewenangan Kaprodi.'
            : 'Mahasiswa dan Dosen Wali dapat kembali melakukan pengisian serta validasi perwalian KRS.',
        type: updated.status === 'DITUTUP' ? 'warning' : 'success',
      });
    } catch (err) {
      setAlertNotice({
        title: 'Gagal Mengubah Periode Akademik',
        message: err.message,
        type: 'danger',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenApproveBypass = (item) => {
    setActiveEscalation(item);
    setCatatanKaprodi(
      `Disahkan langsung oleh Kaprodi pasca-KPRS (${item.alasanEscalation || 'Hak validasi diambil alih Kaprodi'})`
    );
    setIsBypassModalOpen(true);
  };

  const handleOpenDetailKrs = (item) => {
    setActiveEscalation(item);
    setIsDetailKrsDrawerOpen(true);
  };

  const handleConfirmBypass = async () => {
    if (!activeEscalation || submitting) return;
    setSubmitting(true);
    try {
      await kaprodiApi.approveBypassKrs(activeEscalation.id, catatanKaprodi);
      setIsBypassModalOpen(false);
      setIsDetailKrsDrawerOpen(false);
      setAlertNotice({
        title: 'Pengesahan KRS oleh Kaprodi Diterbitkan!',
        message: `KRS ${activeEscalation.nama} (${activeEscalation.nim}) resmi disahkan. Dokumen KRS Sah tersedia & mahasiswa diizinkan melakukan absensi kelas.`,
        type: 'success',
      });
    } catch (err) {
      setAlertNotice({
        title: 'Gagal Menerbitkan Pengesahan',
        message: err.message,
        type: 'danger',
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Filters
  const filteredProposals = waitingListProposals.filter((p) => {
    const matchSearch =
      p.namaMK.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.kodeMK.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.dosenKandidat.toLowerCase().includes(searchQuery.toLowerCase());
    if (classFilterTab === 'READY') return matchSearch && p.statusCukup;
    if (classFilterTab === 'PENDING') return matchSearch && !p.statusCukup;
    return matchSearch;
  });

  const filteredEscalations = escalatedList.filter((item) => {
    const matchSearch =
      item.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.nim.includes(searchQuery) ||
      item.dpa.toLowerCase().includes(searchQuery.toLowerCase());
    const matchDpa = bypassDpaFilter === 'ALL' ? true : item.dpa === bypassDpaFilter;
    return matchSearch && matchDpa;
  });

  const filteredHistory = approvedHistory.filter((h) => {
    const matchSearch =
      h.judul.toLowerCase().includes(searchQuery.toLowerCase()) ||
      h.kode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      h.pic.toLowerCase().includes(searchQuery.toLowerCase());
    if (historyFilterType === 'KELAS') {
      return matchSearch && (h.tipe === 'Pembukaan Kelas Baru' || h.tipe === 'Penolakan Kelas Baru');
    }
    if (historyFilterType === 'BYPASS') {
      return matchSearch && (h.tipe === 'Pengesahan Pasca-KPRS' || h.tipe === 'Bypass SLA 24 Jam');
    }
    return matchSearch;
  });

  const readyClassesCount = waitingListProposals.filter((p) => p.statusCukup).length;

  return (
    <div className="space-y-6 w-full max-w-7xl mx-auto pb-12">
      {/* 1. FLOATING TOAST */}
      {alertNotice && (
        <div className="fixed top-20 right-6 z-50 animate-fade-in max-w-md shadow-lg rounded-2xl overflow-hidden">
          <Alert variant={alertNotice.type} title={alertNotice.title}>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span>{alertNotice.message}</span>
              <button
                type="button"
                onClick={() => setAlertNotice(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <CloseIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </Alert>
        </div>
      )}

      {/* 2. COMPACT OPERATIONAL HEADER & PRIMARY UNDERLINE TABS */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-heading font-extrabold text-[#23364A] tracking-tight">
                Pusat Otorisasi &amp; Pengesahan Kaprodi
              </h1>
              <Badge
                variant={
                  periodeKRS.status === 'AKTIF'
                    ? 'success'
                    : periodeKRS.status === 'BELUM_DIBUKA'
                    ? 'primary'
                    : 'danger'
                }
                size="xs"
              >
                {periodeKRS.status === 'AKTIF'
                  ? periodeKRS.fase === 'KRS'
                    ? 'Masa KRS Aktif'
                    : 'Masa Perubahan (KPRS) Aktif'
                  : periodeKRS.status === 'BELUM_DIBUKA'
                  ? 'Tahap Pra-KRS (Penjadwalan MK)'
                  : 'Masa KPRS Berakhir'}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
              <span>
                Jadwal KRS: <strong className="font-mono text-[#23364A]">{periodeKRS.tanggalMulai}</strong> s/d <strong className="font-mono text-[#23364A]">{periodeKRS.tanggalSelesaiKrs || '2026-02-22'}</strong>
              </span>
              <span className="text-slate-300">&middot;</span>
              <span>
                KPRS &amp; Tutup: <strong className="font-mono text-[#23364A]">{periodeKRS.tanggalMulaiKprs || '2026-02-23'}</strong> s/d <strong className="font-mono text-[#23364A]">{periodeKRS.tanggalSelesai}</strong>
              </span>
              <span className="text-slate-300">&middot;</span>
              <span>
                <strong className={escalatedList.length > 0 ? 'text-rose-600' : 'text-[#23364A]'}>
                  {escalatedList.length}
                </strong>{' '}
                Permohonan Validasi Kaprodi
              </span>
            </div>
          </div>

          <Button
            variant={periodeKRS.status === 'AKTIF' ? 'outline' : 'primary'}
            size="sm"
            onClick={handleTogglePeriodeKprs}
            disabled={submitting || loading}
            className="shrink-0 self-start sm:self-auto"
          >
            {periodeKRS.status === 'AKTIF' ? (
              <>
                <LockIcon className="w-3.5 h-3.5" />
                <span>Akhiri Masa KPRS (Tutup Validasi DPA)</span>
              </>
            ) : (
              <>
                <CheckIcon className="w-3.5 h-3.5" />
                <span>Buka Kembali Masa KRS &amp; KPRS</span>
              </>
            )}
          </Button>
        </div>

        {/* Underline Tabs untuk Pergantian Panel Utama (Konsisten dengan Penetapan MK) */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
          <div className="flex items-center gap-6 border-b border-slate-200 w-full sm:w-auto overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveMainTab('KELAS_BARU')}
              className={`pb-2.5 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeMainTab === 'KELAS_BARU'
                  ? 'border-[#0878C9] text-[#0878C9]'
                  : 'border-transparent text-slate-500 hover:text-[#23364A]'
              }`}
            >
              <PlusIcon className="w-3.5 h-3.5" />
              <span>Otorisasi Kelas Baru</span>
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${
                  readyClassesCount > 0
                    ? 'bg-[#DDF7F0] text-[#178b7b] font-bold'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {readyClassesCount} Siap
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveMainTab('BYPASS_SLA')}
              className={`pb-2.5 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeMainTab === 'BYPASS_SLA'
                  ? 'border-[#0878C9] text-[#0878C9]'
                  : 'border-transparent text-slate-500 hover:text-[#23364A]'
              }`}
            >
              <ShieldCheckIcon className="w-3.5 h-3.5" />
              <span>Validasi Susulan (Pasca-KPRS)</span>
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${
                  escalatedList.length > 0
                    ? 'bg-rose-50 text-rose-700 font-bold border border-rose-200/70'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {escalatedList.length} Berkas
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveMainTab('RIWAYAT')}
              className={`pb-2.5 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeMainTab === 'RIWAYAT'
                  ? 'border-[#0878C9] text-[#0878C9]'
                  : 'border-transparent text-slate-500 hover:text-[#23364A]'
              }`}
            >
              <CheckCircleIcon className="w-3.5 h-3.5" />
              <span>Riwayat Otorisasi</span>
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${
                  activeMainTab === 'RIWAYAT'
                    ? 'bg-blue-50 text-[#0878C9]'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {approvedHistory.length}
              </span>
            </button>
          </div>

          <div className="relative w-full sm:w-72 pb-0.5">
            <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={
                activeMainTab === 'KELAS_BARU'
                  ? 'Cari MK, kode, atau dosen...'
                  : activeMainTab === 'BYPASS_SLA'
                  ? 'Cari mahasiswa, NIM, DPA...'
                  : 'Cari riwayat otorisasi...'
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0878C9]/30 focus:border-[#0878C9]"
            />
          </div>
        </div>
      </div>

      {/* 3. TAB 1: OTORISASI PEMBUKAAN KELAS BARU */}
      {activeMainTab === 'KELAS_BARU' && (
        <div className="space-y-4">
          {/* Sub-toolbar: Segmented Control Netral (3 Opsi Status Antrean) */}
          <div className="flex items-center justify-between gap-3 flex-wrap bg-white p-3.5 rounded-2xl border border-slate-200/90 shadow-2xs">
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/70">
              {[
                { id: 'ALL', label: `Semua (${waitingListProposals.length})` },
                { id: 'READY', label: 'Siap Disahkan' },
                { id: 'PENDING', label: 'Belum Cukup Kuota' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setClassFilterTab(tab.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    classFilterTab === tab.id
                      ? 'bg-white text-[#0878C9] shadow-2xs'
                      : 'text-slate-600 hover:text-[#23364A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-400 font-medium">
              Pengesahan kelas baru otomatis mendaftarkan mahasiswa antrean ke rombel baru.
            </span>
          </div>

          <div className="space-y-3">
            {filteredProposals.length === 0 ? (
              <div className="py-12 text-center bg-white rounded-2xl border border-dashed border-slate-300 p-8 space-y-2">
                <CheckCircleIcon className="w-10 h-10 text-[#20B5A0] mx-auto" />
                <div className="font-bold text-[#23364A] text-sm">Tidak Ada Antrean Menunggu Pembukaan Kelas</div>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Seluruh kelas ditawarkan memiliki kuota cukup atau usulan pembukaan kelas baru telah selesai disahkan.
                </p>
              </div>
            ) : (
              filteredProposals.map((prop) => {
                const queuePct = Math.min(100, Math.round((prop.jumlahAntrean / Math.max(1, prop.ambangBatas)) * 100));
                return (
                  <Card
                    key={prop.id}
                    className={`overflow-hidden transition-all border ${
                      prop.statusCukup ? 'border-[#20B5A0]/40 hover:shadow-md' : 'border-slate-200/90 hover:border-slate-300'
                    }`}
                  >
                    <div className="p-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
                      {/* Left: Eyebrow Tipografi + Judul + Info Penawaran Tanpa Box Berlapis */}
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-[#0878C9]">
                            {prop.kodeMK}
                          </span>
                          <span className="text-slate-300">&middot;</span>
                          <span className="text-xs text-slate-500 font-medium">
                            {prop.sks} SKS &middot; Sem {prop.semester}
                          </span>
                          <Badge variant={prop.statusCukup ? 'success' : 'neutral'} size="xs">
                            {prop.statusCukup ? 'Siap Disahkan' : 'Menunggu Kuota Minimal'}
                          </Badge>
                        </div>

                        <h3 className="font-heading font-bold text-[#23364A] text-base">
                          {prop.namaMK}
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 pt-0.5">
                          <span>
                            Rencana Dibuka: <strong className="text-[#0878C9]">{prop.usulanKelas}</strong> ({prop.kapasitasBaru} Kursi)
                          </span>
                          <span className="text-slate-300">&middot;</span>
                          <span>
                            Kandidat: <strong className="text-slate-700">{prop.dosenKandidat}</strong>
                          </span>
                          <span className="text-slate-300">&middot;</span>
                          <span>{prop.ruangKandidat}</span>
                        </div>

                        <div className="text-[11px] text-slate-400">
                          Eksisting: {prop.kelasAsal.join(', ')}
                        </div>
                      </div>

                      {/* Right: Progress Ambang Antrean & Single CTA */}
                      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 shrink-0 lg:border-l lg:border-slate-100 lg:pl-6 w-full lg:w-auto justify-between lg:justify-end">
                        <div className="w-full sm:w-44 space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500 font-medium">Antrean</span>
                            <span className="font-mono font-bold text-[#23364A]">
                              {prop.jumlahAntrean}/{prop.ambangBatas} Mhs
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                prop.statusCukup ? 'bg-[#20B5A0]' : 'bg-slate-400'
                              }`}
                              style={{ width: `${queuePct}%` }}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenDetailAntrean(prop)}
                            className="text-[11px] text-[#0878C9] hover:underline font-semibold inline-block cursor-pointer"
                          >
                            Lihat rincian antrean &rarr;
                          </button>
                        </div>

                        <div className="w-full sm:w-auto shrink-0 flex items-center gap-2 flex-wrap justify-end">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenRejectClass(prop)}
                            className="w-full sm:w-auto font-bold text-rose-600 border-rose-200 hover:bg-rose-50"
                          >
                            <CloseIcon className="w-3.5 h-3.5" />
                            Tolak
                          </Button>
                          {prop.statusCukup ? (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleOpenApproveClass(prop)}
                              className="w-full sm:w-auto font-bold gap-1.5"
                            >
                              <CheckIcon className="w-3.5 h-3.5" />
                              Sahkan Kelas Baru
                            </Button>
                          ) : (
                            <Button variant="outline" size="sm" disabled className="w-full sm:w-auto opacity-60">
                              Belum Cukup Kuota
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 4. TAB 2: PENGESAHAN LANGSUNG KAPRODI (BYPASS SLA 24 JAM) */}
      {activeMainTab === 'BYPASS_SLA' && (
        <div className="space-y-4">
          {/* Sub-toolbar dengan Dropdown Filter DPA (Cocok untuk daftar banyak dosen wali) */}
          <div className="flex items-center justify-between gap-3 flex-wrap bg-white p-3.5 rounded-2xl border border-slate-200/90 shadow-2xs">
            <div className="flex items-center gap-2">
              <label htmlFor="filter-dpa-bypass" className="text-xs font-semibold text-slate-500">
                Dosen Wali (DPA):
              </label>
              <select
                id="filter-dpa-bypass"
                value={bypassDpaFilter}
                onChange={(e) => setBypassDpaFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50/70 text-[#23364A] hover:border-slate-300 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0878C9]/20 cursor-pointer"
              >
                <option value="ALL">Semua Dosen Wali ({escalatedList.length})</option>
                {uniqueEscalationDpas.map((dpa) => (
                  <option key={dpa} value={dpa}>
                    {dpa}
                  </option>
                ))}
              </select>
            </div>
            <span className="text-xs text-slate-500 font-medium">
              Menampilkan <strong>{filteredEscalations.length}</strong> permohonan validasi Kaprodi
            </span>
          </div>

          <Card className="overflow-hidden">
            <CardBody className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] text-slate-500 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200/80">
                    <tr>
                      <th className="py-3.5 px-5">Mahasiswa</th>
                      <th className="py-3.5 px-4">Dosen Wali &amp; Alasan Pengalihan</th>
                      <th className="py-3.5 px-4">Beban SKS &amp; Status</th>
                      <th className="py-3.5 px-5 text-right">Aksi Kaprodi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredEscalations.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-12 px-6 text-center text-slate-500">
                          <CheckCircleIcon className="w-8 h-8 text-[#20B5A0] mx-auto mb-2" />
                          {periodeKRS.status !== 'DITUTUP' ? (
                            <div className="space-y-1 max-w-lg mx-auto">
                              <div className="font-bold text-[#23364A]">
                                {periodeKRS.status === 'BELUM_DIBUKA'
                                  ? `Tahap Pra-KRS (Pengisian Dibuka ${periodeKRS.tanggalMulai})`
                                  : `Masa KRS & KPRS Masih Dibuka Serentak (s/d ${periodeKRS.tanggalSelesai})`}
                              </div>
                              <p className="text-xs text-slate-500 leading-relaxed">
                                Selama masa KRS &amp; KPRS aktif, seluruh mahasiswa berada di bawah perwalian &amp; validasi Dosen Wali masing-masing. Saat Anda menekan <strong>Akhiri Masa KPRS</strong> di atas, pengajuan yang belum tervalidasi otomatis dialihkan ke antrean Kaprodi.
                              </p>
                            </div>
                          ) : (
                            'Tidak ada permohonan validasi susulan pasca-KPRS yang menunggu persetujuan saat ini.'
                          )}
                        </td>
                      </tr>
                    ) : (
                      filteredEscalations.map((item) => {
                        const totalSks = (item.selectedClasses || []).reduce((sum, m) => sum + m.sks, 0);
                        return (
                          <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-4 px-5">
                              <div className="font-bold text-[#23364A] text-sm">{item.nama}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                <span className="font-mono text-[#0878C9] font-semibold">{item.nim}</span>{' '}
                                &middot; Sem {item.semester} &middot; IPK {item.ipk.toFixed(2)}
                              </div>
                            </td>

                            <td className="py-4 px-4">
                              <div className="font-semibold text-[#23364A]">{item.dpa}</div>
                              <div className="text-[11px] text-rose-600 font-medium mt-0.5">
                                {item.alasanEscalation || 'Hak validasi diambil alih Kaprodi pasca masa KPRS'}
                              </div>
                            </td>

                            <td className="py-4 px-4">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono font-bold text-[#23364A] tabular-nums">
                                  {totalSks}/{item.sksMaks} SKS
                                </span>
                                <Badge variant="danger" size="xs">
                                  <ClockIcon className="w-3 h-3 shrink-0" />
                                  Ambil Alih Kaprodi
                                </Badge>
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                Diajukan: {item.waktuPengajuan || '-'}
                              </div>
                            </td>

                            <td className="py-4 px-5 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleOpenDetailKrs(item)}
                                  className="px-2.5 py-1.5 text-xs text-[#0878C9] hover:bg-blue-50 rounded-xl transition-colors font-semibold cursor-pointer"
                                >
                                  Detail MK
                                </button>
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={() => handleOpenApproveBypass(item)}
                                  className="!px-3 !py-1.5 text-xs font-bold gap-1.5"
                                >
                                  <ShieldCheckIcon className="w-3.5 h-3.5" />
                                  Validasi &amp; Sahkan
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {/* 5. TAB 3: RIWAYAT OTORISASI KAPRODI */}
      {activeMainTab === 'RIWAYAT' && (
        <Card className="overflow-hidden">
          <CardBody className="p-0">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h3 className="text-sm font-heading font-bold text-[#23364A]">
                  Arsip Otorisasi &amp; Pengesahan Kaprodi
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Catatan pembukaan kelas baru dan pengesahan langsung KRS oleh Kaprodi pasca-KPRS
                </p>
              </div>

              <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/70">
                {[
                  { id: 'ALL', label: 'Semua' },
                  { id: 'KELAS', label: 'Kelas Baru' },
                  { id: 'BYPASS', label: 'Pasca-KPRS' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setHistoryFilterType(f.id)}
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      historyFilterType === f.id
                        ? 'bg-white text-[#0878C9] shadow-2xs'
                        : 'text-slate-600 hover:text-[#23364A]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] text-slate-500 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200/80">
                  <tr>
                    <th className="py-3.5 px-5">Subjek &amp; Jenis Otorisasi</th>
                    <th className="py-3.5 px-4">Alokasi / PIC</th>
                    <th className="py-3.5 px-4">Dampak Sistem</th>
                    <th className="py-3.5 px-4">Waktu Eksekusi</th>
                    <th className="py-3.5 px-5 text-right whitespace-nowrap min-w-[150px]">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredHistory.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-400">
                        Belum ada catatan otorisasi pada kategori filter ini.
                      </td>
                    </tr>
                  ) : (
                    filteredHistory.map((hist) => (
                      <tr key={hist.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-4 px-5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-[#23364A] text-sm">{hist.judul}</span>
                            <Badge
                              variant={hist.tipe === 'Pembukaan Kelas Baru' ? 'success' : 'danger'}
                              size="xs"
                            >
                              {hist.tipe}
                            </Badge>
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono mt-0.5">{hist.kode}</div>
                        </td>
                        <td className="py-4 px-4 font-medium text-slate-700">{hist.pic}</td>
                        <td className="py-4 px-4 text-slate-600">{hist.volume}</td>
                        <td className="py-4 px-4 text-slate-500 font-mono text-[11px]">{hist.waktu}</td>
                        <td className="py-4 px-5 text-right whitespace-nowrap">
                          <Badge
                            variant={hist.tipe === 'Penolakan Kelas Baru' ? 'danger' : 'success'}
                            size="xs"
                            className="whitespace-nowrap text-nowrap [word-break:keep-all] font-semibold"
                          >
                            {hist.tipe === 'Penolakan Kelas Baru' ? (
                              <CloseIcon className="w-3 h-3 shrink-0" />
                            ) : (
                              <CheckCircleIcon className="w-3 h-3 shrink-0" />
                            )}
                            <span>{hist.status}</span>
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>
      )}

      {/* 6. DRAWER LIST ANTREAN MAHASISWA */}
      <Drawer
        isOpen={isDetailAntreanDrawerOpen}
        onClose={() => setIsDetailAntreanDrawerOpen(false)}
        maxWidth="max-w-xl"
      >
        {activeProposal && (
          <div className="flex flex-col flex-1 min-h-0">
            <DrawerHeader
              title={`Antrean Kuota: ${activeProposal.usulanKelas}`}
              subtitle={`${activeProposal.kodeMK} • ${activeProposal.namaMK}`}
              icon={<UsersIcon className="w-5 h-5 text-[#0878C9]" />}
              onClose={() => setIsDetailAntreanDrawerOpen(false)}
            />

            <DrawerBody className="p-6 space-y-4">
              <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-[#0878C9] space-y-1">
                <span className="font-bold">Pendaftaran Otomatis Mahasiswa Antrean:</span>
                <p className="text-slate-700">
                  Saat ini tercatat <strong>{activeProposal.jumlahAntrean} mahasiswa</strong> mengantre pada mata kuliah ini (ambang batas: {activeProposal.ambangBatas} mahasiswa). Jika disahkan, seluruh pengantre otomatis masuk rombel baru.
                </p>
              </div>

              {(() => {
                const realWaiters = activeProposal.waitingStudents || [];
                return (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                      Data Mahasiswa Mengantre ({realWaiters.length} dari {activeProposal.jumlahAntrean} Antrean):
                    </div>

                    {realWaiters.length > 0 ? (
                      <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 text-xs">
                        {realWaiters.map((mhs, idx) => (
                          <div key={`${mhs.nim}-${idx}`} className="p-3 flex items-center justify-between hover:bg-slate-50">
                            <div className="flex items-center gap-3">
                              <span className="font-mono text-slate-400 font-bold text-xs">#{mhs.nomorAntrean || idx + 1}</span>
                              <div>
                                <div className="font-bold text-[#23364A] text-xs">{mhs.nama}</div>
                                <div className="font-mono text-[11px] text-slate-500">{mhs.nim} &bull; Antre Kelas {mhs.kelasDiminta}</div>
                              </div>
                            </div>
                            <div className="text-right">
                              <span className="font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded text-[11px]">
                                IPK {mhs.ipk}
                              </span>
                              <div className="text-[10px] text-slate-400 font-mono mt-0.5">{mhs.waktuDaftar}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                        Total {activeProposal.jumlahAntrean} mahasiswa tercatat dalam log antrean engine SIAKAD.
                      </div>
                    )}
                  </div>
                );
              })()}
            </DrawerBody>

            <DrawerFooter className="gap-2.5 bg-slate-50 border-t border-slate-200">
              <Button variant="outline" size="sm" onClick={() => setIsDetailAntreanDrawerOpen(false)}>
                Tutup
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setIsDetailAntreanDrawerOpen(false);
                  handleOpenRejectClass(activeProposal);
                }}
                className="font-bold text-rose-600 border-rose-200 hover:bg-rose-50"
              >
                <CloseIcon className="w-4 h-4 mr-1" />
                Tolak Usulan
              </Button>
              {activeProposal.statusCukup && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setIsDetailAntreanDrawerOpen(false);
                    handleOpenApproveClass(activeProposal);
                  }}
                >
                  <CheckIcon className="w-4 h-4 mr-1" />
                  Lanjut Sahkan Kelas Baru
                </Button>
              )}
            </DrawerFooter>
          </div>
        )}
      </Drawer>

      {/* 7. DRAWER KONFIRMASI & PLOTTING PEMBUKAAN KELAS BARU */}
      <Drawer
        isOpen={isApproveClassModalOpen}
        onClose={() => setIsApproveClassModalOpen(false)}
        maxWidth="max-w-lg"
      >
        {activeProposal && (
          <div className="flex flex-col flex-1 min-h-0">
            <DrawerHeader
              title={`Sahkan Pembukaan ${activeProposal.usulanKelas}`}
              subtitle={`${activeProposal.kodeMK} • ${activeProposal.namaMK}`}
              icon={<CheckCircleIcon className="w-5 h-5 text-[#20B5A0]" />}
              onClose={() => setIsApproveClassModalOpen(false)}
            />

            <DrawerBody className="p-6 space-y-4">
              {approveClassError && (
                <Alert variant="danger" title="Bentrok Jadwal / Validasi Plotting">
                  <div className="flex items-start gap-2 text-xs">
                    <AlertTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{approveClassError}</span>
                  </div>
                </Alert>
              )}
              <div className="p-4 rounded-xl bg-[#DDF7F0]/70 border border-[#20B5A0]/30 text-xs text-[#23364A] space-y-1.5">
                <div className="font-bold flex items-center gap-1.5 text-[#178b7b]">
                  <CheckCircleIcon className="w-4 h-4 shrink-0" />
                  Auto-Enrollment Mahasiswa Antrean:
                </div>
                <p>
                  Rombel <strong>{activeProposal.usulanKelas}</strong> akan ditambahkan ke katalog mata kuliah dan seluruh <strong>{activeProposal.jumlahAntrean} mahasiswa antrean</strong> otomatis terdaftar ke kelas baru.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Dosen Pengampu</label>
                  <select
                    value={classConfig.pjmkId}
                    onChange={(e) => setClassConfig({ ...classConfig, pjmkId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                  >
                    {lecturers.map((l) => (
                      <option key={l.id} value={l.id}>{l.nama}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Ruang Perkuliahan</label>
                  <select
                    value={classConfig.ruangId}
                    onChange={(e) => setClassConfig({ ...classConfig, ruangId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                  >
                    {classrooms.map((r) => (
                      <option key={r.id} value={r.id}>{r.nama} (Kap. {r.kapasitas})</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Hari</label>
                    <select
                      value={classConfig.hari}
                      onChange={(e) => setClassConfig({ ...classConfig, hari: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                    >
                      {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'].map((h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Jam Kuliah</label>
                    <select
                      value={classConfig.jam}
                      onChange={(e) => setClassConfig({ ...classConfig, jam: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                    >
                      {['08:00 - 10:30', '10:30 - 13:00', '13:00 - 15:30', '15:30 - 18:00'].map((j) => (
                        <option key={j} value={j}>{j}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Kapasitas (Maks{' '}
                      {
                        validateQuotaAgainstClassroom(
                          classConfig.kapasitasBaru,
                          classConfig.ruangId,
                          classrooms,
                          activeProposal.maxKapasitasBaru || 50
                        ).maxQuota
                      }
                      )
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={
                        validateQuotaAgainstClassroom(
                          classConfig.kapasitasBaru,
                          classConfig.ruangId,
                          classrooms,
                          activeProposal.maxKapasitasBaru || 50
                        ).maxQuota
                      }
                      value={classConfig.kapasitasBaru}
                      onChange={(e) => {
                        setApproveClassError('');
                        setClassConfig({ ...classConfig, kapasitasBaru: e.target.value });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                    />
                  </div>
                </div>

                {(() => {
                  const qCheck = validateQuotaAgainstClassroom(
                    classConfig.kapasitasBaru,
                    classConfig.ruangId,
                    classrooms,
                    activeProposal.maxKapasitasBaru || 50
                  );
                  const capNum = parseInt(classConfig.kapasitasBaru, 10) || 0;
                  const queueLeft = Math.max(0, activeProposal.jumlahAntrean - Math.max(0, capNum));
                  return (
                    <div className="space-y-2">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-center justify-between gap-2 flex-wrap">
                        <span>
                          Pembatasan Kuota Kelas Baru:{' '}
                          <strong className="text-[#23364A]">
                            1 &ndash; {qCheck.maxQuota} kursi
                          </strong>
                          {qCheck.roomName ? ` (sesuai kapasitas ${qCheck.roomName})` : ''}
                        </span>
                        <span className="font-mono font-semibold text-[#0878C9]">
                          Antrean: {activeProposal.jumlahAntrean} mhs
                        </span>
                      </div>
                      {!qCheck.valid && (
                        <p className="text-[11px] font-semibold text-rose-600">{qCheck.message}</p>
                      )}
                      {qCheck.valid && queueLeft > 0 && (
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                          Karena kuota kelas baru dibatasi <strong>{capNum} kursi</strong>, hanya{' '}
                          <strong>{capNum} pengantre teratas (FIFO)</strong> yang didaftarkan otomatis;{' '}
                          <strong>{queueLeft} pengantre tersisa</strong> tetap berada di daftar antrean.
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </DrawerBody>

            <DrawerFooter className="gap-2.5 bg-slate-50 border-t border-slate-200">
              <Button variant="outline" size="sm" onClick={() => setIsApproveClassModalOpen(false)} disabled={submitting}>
                Batal
              </Button>
              <Button variant="primary" size="sm" onClick={handleConfirmApproveClass} disabled={submitting}>
                {submitting ? 'Memproses...' : 'Sahkan & Jalankan Auto-Enroll'}
              </Button>
            </DrawerFooter>
          </div>
        )}
      </Drawer>

      {/* 8. DRAWER DETAIL RENCANA STUDI MAHASISWA (BYPASS) */}
      <Drawer
        isOpen={isDetailKrsDrawerOpen}
        onClose={() => setIsDetailKrsDrawerOpen(false)}
        maxWidth="max-w-xl"
      >
        {activeEscalation && (
          <div className="flex flex-col flex-1 min-h-0">
            <DrawerHeader
              title={`Detail Rencana Studi: ${activeEscalation.nama}`}
              subtitle={`${activeEscalation.nim} • Semester ${activeEscalation.semester} • IPK ${activeEscalation.ipk.toFixed(2)}`}
              icon={<BookOpenIcon className="w-5 h-5 text-[#0878C9]" />}
              onClose={() => setIsDetailKrsDrawerOpen(false)}
            />

            <DrawerBody className="p-6 space-y-4">
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-rose-800">
                  <ClockIcon className="w-4 h-4 shrink-0" />
                  Hak Validasi Diambil Alih Kaprodi:
                </div>
                <p>
                  DPA: <strong>{activeEscalation.dpa}</strong> &bull; Alasan: {activeEscalation.alasanEscalation || 'Permohonan pengesahan susulan pasca berakhirnya masa KPRS.'}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 uppercase tracking-wider">
                    Mata Kuliah Diajukan ({(activeEscalation.selectedClasses || []).length} MK):
                  </span>
                  <span className="font-bold text-[#0878C9]">
                    Total: {(activeEscalation.selectedClasses || []).reduce((s, m) => s + m.sks, 0)} SKS
                  </span>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 text-xs">
                  {(activeEscalation.selectedClasses || []).map((mk, idx) => (
                    <div key={mk.kode} className="p-3 flex items-center justify-between hover:bg-slate-50">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-slate-400 font-bold">#{idx + 1}</span>
                        <div>
                          <div className="font-bold text-[#23364A]">{mk.nama}</div>
                          <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono mt-0.5">
                            <span>{mk.kode}</span>
                            <span>&bull;</span>
                            <span>Kelas {mk.kelas}</span>
                            <span>&bull;</span>
                            <span>{mk.hari}, {mk.jam}</span>
                          </div>
                        </div>
                      </div>
                      <span className="font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-xs">
                        {mk.sks} SKS
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </DrawerBody>

            <DrawerFooter className="gap-2.5 bg-slate-50 border-t border-slate-200">
              <Button variant="outline" size="sm" onClick={() => setIsDetailKrsDrawerOpen(false)}>
                Tutup
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setIsDetailKrsDrawerOpen(false);
                  handleOpenApproveBypass(activeEscalation);
                }}
              >
                <ShieldCheckIcon className="w-4 h-4 mr-1" />
                Lanjut Pengesahan Langsung
              </Button>
            </DrawerFooter>
          </div>
        )}
      </Drawer>

      {/* 9. DRAWER KONFIRMASI PENGESAHAN LANGSUNG KAPRODI */}
      <Drawer
        isOpen={isBypassModalOpen}
        onClose={() => setIsBypassModalOpen(false)}
        maxWidth="max-w-md"
      >
        {activeEscalation && (
          <div className="flex flex-col flex-1 min-h-0">
            <DrawerHeader
              title="Pengesahan Langsung oleh Kaprodi"
              subtitle={`${activeEscalation.nama} (${activeEscalation.nim})`}
              icon={<ShieldCheckIcon className="w-5 h-5 text-[#0878C9]" />}
              onClose={() => setIsBypassModalOpen(false)}
            />

            <DrawerBody className="p-6 space-y-4">
              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-[#0878C9] space-y-1.5">
                <div className="font-bold flex items-center gap-1.5">
                  <ShieldCheckIcon className="w-4 h-4 shrink-0" />
                  Otoritas Validasi Kaprodi (Pasca-KPRS):
                </div>
                <p className="text-slate-700">
                  Karena Dosen Wali tidak lagi berwenang memvalidasi pasca berakhirnya masa KRS &amp; KPRS, Kaprodi mengambil alih pengesahan agar <strong>Dokumen KRS Sah</strong> diterbitkan dan mahasiswa diizinkan absensi di kelas.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Catatan Pengesahan Kaprodi
                </label>
                <textarea
                  rows={3}
                  value={catatanKaprodi}
                  onChange={(e) => setCatatanKaprodi(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-[#0878C9]/20 font-medium"
                />
              </div>
            </DrawerBody>

            <DrawerFooter className="gap-2.5 bg-slate-50 border-t border-slate-200">
              <Button variant="outline" size="sm" onClick={() => setIsBypassModalOpen(false)} disabled={submitting}>
                Batal
              </Button>
              <Button variant="primary" size="sm" onClick={handleConfirmBypass} disabled={submitting}>
                {submitting ? 'Memproses...' : 'Sahkan Langsung & Terbitkan KRS'}
              </Button>
            </DrawerFooter>
          </div>
        )}
      </Drawer>

      {/* 10. DRAWER TOLAK PEMBUKAAN KELAS BARU */}
      <Drawer
        isOpen={isRejectClassModalOpen}
        onClose={() => setIsRejectClassModalOpen(false)}
        maxWidth="max-w-lg"
      >
        {activeProposal && (
          <div className="flex flex-col flex-1 min-h-0">
            <DrawerHeader
              title={`Tolak Usulan ${activeProposal.usulanKelas}`}
              subtitle={`${activeProposal.kodeMK} • ${activeProposal.namaMK}`}
              icon={<CloseIcon className="w-5 h-5 text-rose-600" />}
              onClose={() => setIsRejectClassModalOpen(false)}
            />

            <DrawerBody className="p-6 space-y-4">
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1.5">
                <div className="font-bold flex items-center gap-1.5 text-rose-800">
                  <AlertTriangleIcon className="w-4 h-4 shrink-0" />
                  Konfirmasi Penolakan Pembukaan Kelas Baru:
                </div>
                <p>
                  Seluruh <strong>{activeProposal.jumlahAntrean} mahasiswa antrean</strong> akan menerima notifikasi bahwa{' '}
                  <strong>{activeProposal.usulanKelas}</strong> belum dapat dibuka dan diarahkan memilih mata kuliah alternatif.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Alasan / Informasi untuk Mahasiswa Antrean
                </label>
                <textarea
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Contoh: Ruang kuliah dan dosen pengampu belum tersedia untuk kelas paralel baru."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-rose-500/20 font-medium"
                />
              </div>
            </DrawerBody>

            <DrawerFooter className="gap-2.5 bg-slate-50 border-t border-slate-200">
              <Button variant="outline" size="sm" onClick={() => setIsRejectClassModalOpen(false)} disabled={submitting}>
                Batal
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleConfirmRejectClass}
                disabled={submitting}
              >
                {submitting ? 'Memproses...' : 'Tolak & Beritahu Mahasiswa'}
              </Button>
            </DrawerFooter>
          </div>
        )}
      </Drawer>
    </div>
  );
}
