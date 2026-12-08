import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Button,
  Badge,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Alert,
} from '../../components/ui';
import {
  CheckIcon,
  PlusIcon,
  TrashIcon,
  SearchIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  ClockIcon,
  LockIcon,
  SendIcon,
  UsersIcon,
  CloseIcon,
  ClipboardCheckIcon,
  CalendarIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
  BookOpenIcon,
} from '../../assets/icon/IconSvg';
import { krsApi } from '../../service/krsApi';
import BypassRequestModal from '../../components/mahasiswa/BypassRequestModal';
import KprsPermissionModal from '../../components/mahasiswa/KprsPermissionModal';
import {
  mapDraftToStudentView,
  mapPeriodFromApi,
  mapCourseFromApi,
  canStudentModifyKrs,
  checkCoursePrerequisite,
  validateCourseSelection,
  evaluateDpaReviewNotes,
} from '../../utils/academicHelpers';

const resolveTabFromLocation = (fallbackTab = 'KATALOG') => {
  const params = new URLSearchParams(window.location.search);
  const tabParam = params.get('tab');
  if (tabParam === 'antrean') return 'ANTREAN';
  if (tabParam === 'katalog' || tabParam === 'revisi') return 'KATALOG';
  if (window.location.pathname === '/mahasiswa/antrean') return 'ANTREAN';
  return fallbackTab;
};

export default function PengisianKrsPage({ initialTab = 'KATALOG' }) {
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState(null);
  const [periode, setPeriode] = useState(null);
  const [courses, setCourses] = useState([]);
  const [student, setStudent] = useState(null);

  const [mainTab, setMainTab] = useState(() => resolveTabFromLocation(initialTab));
  const [selectedSem, setSelectedSem] = useState('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [cartView, setCartView] = useState('LIST');
  const [toastMsg, setToastMsg] = useState(null);

  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [consultationNote, setConsultationNote] = useState('');
  const [isBypassModalOpen, setIsBypassModalOpen] = useState(false);
  const [bypassReason, setBypassReason] = useState('');
  const [isKprsPermModalOpen, setIsKprsPermModalOpen] = useState(false);
  const [kprsPermReason, setKprsPermReason] = useState('');
  const [kprsPermError, setKprsPermError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [draft, offerings] = await Promise.all([
        krsApi.getDraft(),
        krsApi.getOfferings(),
      ]);
      setStudent(mapDraftToStudentView(draft));
      setPeriode(mapPeriodFromApi(draft?.periode));
      setCourses((offerings || []).map(mapCourseFromApi));
    } catch (err) {
      setToastMsg({ message: err.message, type: 'danger', action: null });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const sync = () => loadData();
    const handlePop = () => setMainTab(resolveTabFromLocation(initialTab));

    window.addEventListener('siakad_data_updated', sync);
    window.addEventListener('popstate', handlePop);
    return () => {
      window.removeEventListener('siakad_data_updated', sync);
      window.removeEventListener('popstate', handlePop);
    };
  }, [initialTab, loadData]);

  const navigate = (path) => {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const showToast = (message, type = 'success', action = null) => {
    setToastMsg({ message, type, action });
    setTimeout(() => setToastMsg((prev) => (prev?.message === message ? null : prev)), 4200);
  };

  const availableSemesters = useMemo(() => {
    return [...new Set(courses.map((c) => c.semester))].sort((a, b) => a - b);
  }, [courses]);

  const effectiveSearch = searchQuery.toLowerCase();

  const offeredCourses = useMemo(() => {
    if (!student) return [];
    const selectedCourseIds = new Set((student.selectedClasses || []).map((m) => m.courseId));
    return courses.filter((c) => {
      if ((c.statusPenawaran || 'DITAWARKAN') !== 'DITAWARKAN') return false;
      const matchSem = selectedSem === 'ALL' ? true : c.semester === parseInt(selectedSem, 10);
      const matchSearch =
        c.kode.toLowerCase().includes(effectiveSearch) ||
        c.nama.toLowerCase().includes(effectiveSearch);
      if (!matchSem || !matchSearch) return false;

      if (availabilityFilter === 'SELECTED') {
        return selectedCourseIds.has(c.id);
      }
      if (availabilityFilter === 'AVAILABLE') {
        if (selectedCourseIds.has(c.id)) return true;
        return (c.kelasList || []).some((cls) => {
          if (cls.terisi >= cls.kuota) return false;
          return validateCourseSelection(student, c, cls).valid;
        });
      }
      return true;
    });
  }, [courses, selectedSem, availabilityFilter, effectiveSearch, student]);

  const availableAlternatives = useMemo(() => {
    if (!student) return [];
    const takenIds = new Set((student.selectedClasses || []).map((m) => m.courseId));
    return courses.filter((c) => {
      if ((c.statusPenawaran || 'DITAWARKAN') !== 'DITAWARKAN') return false;
      if (takenIds.has(c.id)) return false;
      return (c.kelasList || []).some((k) => k.terisi < k.kuota);
    });
  }, [courses, student]);

  if (loading || !student || !periode) {
    return (
      <div className="space-y-4 w-full max-w-7xl mx-auto animate-pulse">
        <div className="h-28 rounded-2xl bg-slate-200/80" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 h-96 rounded-2xl bg-slate-200/70" />
          <div className="lg:col-span-4 h-96 rounded-2xl bg-slate-200/70" />
        </div>
      </div>
    );
  }

  const isPeriodeBelumDibuka = periode.status === 'BELUM_DIBUKA';
  const isPeriodeClosed = periode.status === 'DITUTUP';
  const showLecturer = periode.fase === 'KPRS' || periode.status === 'DITUTUP';

  const selectedList = student.selectedClasses || [];
  const totalSks = selectedList.reduce((sum, m) => sum + m.sks, 0);
  const waitingList = student.waitingList || [];
  const activeWaitingCount = waitingList.filter((w) => w.status === 'MENUNGGU_KUOTA').length;
  const flaggedRevisionItems = selectedList.filter((mk) =>
    (student.revisiCourses || []).includes(mk.kode)
  );

  const editPermission = canStudentModifyKrs(student, periode);
  const canEditChecklist = editPermission.allowed;
  const isLockedAfterValidation =
    periode.status === 'AKTIF' && student.statusKrs === 'KRS_SAH' && periode.fase === 'KPRS' ? false :
    periode.status === 'AKTIF' && student.statusKrs === 'KRS_SAH' && periode.fase === 'KRS';
  const needsKprsPermission =
    periode.status === 'AKTIF' &&
    periode.fase === 'KPRS' &&
    student.statusKrs === 'KRS_SAH' &&
    student.kprsIzinStatus !== 'DIIZINKAN';
  const isReadyToEditKprs =
    periode.status === 'AKTIF' &&
    periode.fase === 'KPRS' &&
    student.statusKrs === 'KRS_SAH' &&
    student.kprsIzinStatus === 'DIIZINKAN';
  const isRevisiKprs = Boolean(student.krsNumber) && periode.fase === 'KPRS';

  const dpaNotes = evaluateDpaReviewNotes(student);
  const sksPct = Math.min(100, Math.round((totalSks / student.sksMaks) * 100));

  const switchMainTab = (nextTab) => {
    setMainTab(nextTab);
    const targetUrl = nextTab === 'ANTREAN' ? '/mahasiswa/krs?tab=antrean' : '/mahasiswa/krs';
    if (window.location.pathname + window.location.search !== targetUrl) {
      window.history.replaceState({}, '', targetUrl);
    }
  };

  const handleRowSelect = async (course, cls, selectedItem, validation, isPenuh) => {
    if (busyKey) return;
    if (!canEditChecklist) {
      showToast(editPermission.message, 'warning');
      return;
    }

    const isChecked = Boolean(selectedItem && selectedItem.classId === cls.id);
    const isSameCourseOtherClass = Boolean(selectedItem && !isChecked);

    setBusyKey(`cls-${cls.id}`);
    try {
      if (isChecked) {
        await krsApi.removeClass(selectedItem.id);
        showToast(`${course.kode} - ${course.nama} dihapus dari daftar pilihan.`, 'info');
      } else {
        if (!validation.valid) {
          showToast(validation.message, 'danger');
          return;
        }
        if (isPenuh && !isSameCourseOtherClass) {
          const res = await krsApi.addClass(course.id, cls.id);
          showToast(res.message, res.is_waiting_list ? 'warning' : 'success');
          await loadData();
          return;
        }
        const res = isSameCourseOtherClass
          ? await krsApi.swapClass(course.id, cls.id)
          : await krsApi.addClass(course.id, cls.id);
        showToast(res.message, res.is_waiting_list ? 'warning' : 'success');
      }
      await loadData();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setBusyKey(null);
    }
  };

  const handleOpenKprsPermModal = () => {
    setKprsPermReason('');
    setKprsPermError('');
    setIsKprsPermModalOpen(true);
  };

  const handleSubmitKprsPermission = async (e) => {
    if (e) e.preventDefault();
    if (!kprsPermReason.trim()) {
      setKprsPermError('Tuliskan alasan permohonan perubahan KPRS agar DPA dapat mempertimbangkan.');
      return;
    }
    setKprsPermError('');
    setBusyKey('kprs-perm');
    try {
      const res = await krsApi.requestKprsPermission(kprsPermReason.trim());
      setIsKprsPermModalOpen(false);
      showToast(res.message, 'success');
      await loadData();
    } catch (err) {
      setKprsPermError(err.message || 'Gagal mengajukan permohonan izin KPRS');
    } finally {
      setBusyKey(null);
    }
  };

  const handleJoinWaitingQueue = async (course, cls) => {
    if (busyKey) return;
    setBusyKey(`wl-${cls.id}`);
    try {
      const waitRes = await krsApi.joinWaitingList(course.id, cls.id);
      showToast(waitRes.message, 'warning', {
        label: 'Lihat Tab Antrean →',
        onClick: () => switchMainTab('ANTREAN'),
      });
      await loadData();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setBusyKey(null);
    }
  };

  const handleLeaveWaiting = async (entry) => {
    if (busyKey) return;
    setBusyKey(`wl-del-${entry.id}`);
    try {
      await krsApi.removeWaitingList(entry.id);
      showToast(`Antrean untuk ${entry.kode} - ${entry.nama} dibatalkan.`, 'info');
      await loadData();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setBusyKey(null);
    }
  };

  const handlePickAlternative = async (altCourse, openClass) => {
    if (!canEditChecklist) {
      showToast(editPermission.message, 'warning');
      return;
    }
    setBusyKey(`alt-${openClass.id}`);
    try {
      const res = await krsApi.addClass(altCourse.id, openClass.id);
      showToast(res.message, res.is_waiting_list ? 'warning' : 'success');
      await loadData();
    } catch (err) {
      showToast(err.message, 'warning');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDropItem = async (item) => {
    if (busyKey) return;
    setBusyKey(`drop-${item.id}`);
    try {
      await krsApi.removeClass(item.id);
      showToast(`${item.kode} - ${item.nama} dihapus dari daftar pilihan.`, 'info');
      await loadData();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmSubmitKrs = async (e) => {
    e.preventDefault();
    setBusyKey('submit');
    try {
      const note =
        consultationNote ||
        (student.statusKrs === 'REVISI_DPA'
          ? 'Telah melakukan perbaikan pemilihan mata kuliah sesuai catatan revisi DPA.'
          : '');
      const res = await krsApi.submitKRS(note);
      setIsSubmitModalOpen(false);
      showToast(res.message, 'success');
      await loadData();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setBusyKey(null);
    }
  };

  const handleOpenBypassModal = () => {
    setBypassReason('Belum sempat disahkan DPA sebelum masa KRS & KPRS berakhir serentak.');
    setIsBypassModalOpen(true);
  };

  const handleRequestBypass = async (e) => {
    if (e) e.preventDefault();
    setBusyKey('bypass');
    try {
      const res = await krsApi.requestKaprodiBypass(bypassReason.trim());
      setIsBypassModalOpen(false);
      showToast(res.message, 'success');
      await loadData();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setBusyKey(null);
    }
  };

  const overallStatusLabel =
    student.statusKrs === 'KRS_SAH'
      ? `Disahkan (${student.jalurPengesahan})`
      : student.statusKrs === 'MENUNGGU_DPA'
      ? 'Menunggu Validasi DPA (Masih bisa ubah MK)'
      : student.statusKrs === 'REVISI_DPA'
      ? 'Perlu Perbaikan Revisi DPA'
      : student.statusKrs === 'ESKALASI_KAPRODI'
      ? 'Menunggu Pengesahan Kaprodi'
      : 'Draft Rencana Studi';

  return (
    <div className="space-y-5 w-full max-w-7xl mx-auto pb-12">
      {/* Floating Toast */}
      {toastMsg && (
        <div className="fixed top-20 right-6 z-50 animate-fade-in max-w-md shadow-lg rounded-2xl overflow-hidden">
          <Alert variant={toastMsg.type} title="SIAKAD KRS">
            <div className="flex items-start justify-between gap-3 text-xs">
              <div className="space-y-1">
                <span>{toastMsg.message}</span>
                {toastMsg.action && (
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        toastMsg.action.onClick();
                        setToastMsg(null);
                      }}
                      className="font-bold underline text-[#0878C9] cursor-pointer"
                    >
                      {toastMsg.action.label}
                    </button>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setToastMsg(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
              >
                <CloseIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </Alert>
        </div>
      )}

      {/* 1. COMPACT HEADER & UNDERLINE TABS */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-heading font-extrabold text-[#23364A]">
                Pengisian KRS, KPRS &amp; Antrean Kelas
              </h1>
              <Badge
                variant={isPeriodeBelumDibuka ? 'primary' : isPeriodeClosed ? 'danger' : 'success'}
                size="xs"
              >
                {isPeriodeBelumDibuka
                  ? `Pra-KRS (${periode.semester})`
                  : isPeriodeClosed
                  ? 'Masa KPRS Ditutup'
                  : `${periode.semester} • ${periode.fase === 'KPRS' ? 'Masa KPRS' : 'Masa KRS'}`}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              KRS <strong className="font-mono text-[#23364A]">{periode.tanggalMulai}</strong>&ndash;
              <strong className="font-mono text-[#23364A]">{periode.tanggalSelesaiKrs}</strong>
              <span className="mx-1.5 text-slate-300">&middot;</span>
              KPRS <strong className="font-mono text-[#23364A]">{periode.tanggalMulaiKprs}</strong>&ndash;
              <strong className="font-mono text-[#23364A]">{periode.tanggalSelesai}</strong>
              {!showLecturer && (
                <>
                  <span className="mx-1.5 text-slate-300">&middot;</span>
                  <span className="text-slate-500">Nama dosen ditampilkan saat masa KPRS</span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6 border-b border-slate-200 overflow-x-auto">
          <button
            type="button"
            onClick={() => switchMainTab('KATALOG')}
            className={`pb-2.5 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              mainTab === 'KATALOG'
                ? 'border-[#0878C9] text-[#0878C9]'
                : 'border-transparent text-slate-500 hover:text-[#23364A]'
            }`}
          >
            <BookOpenIcon className="w-3.5 h-3.5" />
            <span>Daftar Mata Kuliah</span>
            <span
              className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${
                student.statusKrs === 'REVISI_DPA'
                  ? 'bg-rose-50 text-rose-600 font-bold'
                  : 'bg-blue-50 text-[#0878C9] font-bold'
              }`}
            >
              {student.statusKrs === 'REVISI_DPA' ? 'Revisi' : offeredCourses.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchMainTab('ANTREAN')}
            className={`pb-2.5 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              mainTab === 'ANTREAN'
                ? 'border-[#0878C9] text-[#0878C9]'
                : 'border-transparent text-slate-500 hover:text-[#23364A]'
            }`}
          >
            <UsersIcon className="w-3.5 h-3.5" />
            <span>Antrean Kuota</span>
            <span
              className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${
                activeWaitingCount > 0
                  ? 'bg-blue-50 text-[#0878C9] font-bold'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {waitingList.length}
            </span>
          </button>
        </div>
      </div>

      {/* 2. BANNER KONTEKSTUAL TUNGGAL */}
      {isPeriodeBelumDibuka ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 border-l-4 border-l-[#0878C9] p-4 shadow-2xs flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0878C9] flex items-center justify-center shrink-0">
            <ClockIcon className="w-4 h-4" />
          </div>
          <div className="text-xs">
            <h2 className="font-heading font-bold text-[#23364A] text-sm">
              Jadwal Mata Kuliah Sudah Terbit &mdash; Belum Masuk Masa Pengisian KRS
            </h2>
            <p className="text-slate-600 mt-0.5">
              Anda sudah dapat meninjau daftar mata kuliah dan jadwal kelas di bawah. Checklist pemilihan aktif mulai{' '}
              <strong className="text-[#0878C9]">{periode.tanggalMulai}</strong>.
            </p>
          </div>
        </div>
      ) : isPeriodeClosed ? (
        <div
          className={`bg-white rounded-2xl border border-slate-200/90 border-l-4 p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            student.statusKrs === 'KRS_SAH' ? 'border-l-[#20B5A0]' : 'border-l-rose-600'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                student.statusKrs === 'KRS_SAH'
                  ? 'bg-[#DDF7F0] text-[#178b7b]'
                  : 'bg-rose-50 text-rose-600'
              }`}
            >
              {student.statusKrs === 'KRS_SAH' ? (
                <CheckCircleIcon className="w-4 h-4" />
              ) : (
                <LockIcon className="w-4 h-4" />
              )}
            </div>
            <div className="text-xs">
              <h2 className="font-heading font-bold text-[#23364A] text-sm">
                {student.statusKrs === 'KRS_SAH'
                  ? 'Masa KPRS Berakhir — Dokumen KRS Anda Telah Sah'
                  : 'Masa KPRS Berakhir — Belum Diizinkan Absensi Kelas'}
              </h2>
              <p className="text-slate-600 mt-0.5">
                {student.statusKrs === 'KRS_SAH'
                  ? 'Anda dapat langsung mencetak dokumen KRS resmi.'
                  : student.statusKrs === 'ESKALASI_KAPRODI'
                  ? 'Permohonan pengesahan Anda sedang menunggu persetujuan Kaprodi.'
                  : 'Hak validasi DPA telah berakhir. Ajukan validasi langsung ke Kaprodi agar dapat melakukan absensi kelas.'}
              </p>
            </div>
          </div>

          {student.statusKrs === 'KRS_SAH' ? (
            <Button
              variant="primary"
              size="sm"
              className="shrink-0"
              onClick={() => navigate('/mahasiswa/dokumen-krs')}
            >
              Dokumen KRS Sah &rarr;
            </Button>
          ) : (
            student.statusKrs !== 'ESKALASI_KAPRODI' &&
            selectedList.length > 0 && (
              <button
                type="button"
                disabled={busyKey === 'bypass'}
                onClick={handleOpenBypassModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors shrink-0 cursor-pointer"
              >
                <span>{busyKey === 'bypass' ? 'Mengirim...' : 'Minta Validasi ke Kaprodi'}</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </button>
            )
          )}
        </div>
      ) : student.statusKrs === 'REVISI_DPA' ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 border-l-4 border-l-rose-600 p-4 shadow-2xs space-y-2.5">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangleIcon className="w-4 h-4" />
            </div>
            <div className="text-xs space-y-1 flex-1">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="font-heading font-bold text-[#23364A] text-sm">
                  Arahan Revisi dari {student.dpa}
                </h2>
                <Badge variant={flaggedRevisionItems.length === 0 ? 'success' : 'danger'} size="xs">
                  {flaggedRevisionItems.length === 0
                    ? 'Siap Ajukan Ulang di Panel Kanan'
                    : `${flaggedRevisionItems.length} MK Perlu Ditindaklanjuti`}
                </Badge>
              </div>
              <p className="text-slate-700 bg-rose-50/60 px-3 py-2 rounded-lg border border-rose-200/70 font-medium">
                &ldquo;{student.catatanRevisi}&rdquo;
              </p>
            </div>
          </div>

          {flaggedRevisionItems.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap pl-12 text-xs">
              <span className="text-slate-500 font-semibold">Hapus cepat:</span>
              {flaggedRevisionItems.map((mk) => (
                <button
                  key={mk.id}
                  type="button"
                  onClick={() => handleDropItem(mk)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-600 hover:text-white font-bold text-[11px] transition-colors cursor-pointer"
                >
                  <TrashIcon className="w-3 h-3" />
                  <span>{mk.kode} ({mk.nama})</span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : student.statusKrs === 'MENUNGGU_DPA' ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 border-l-4 border-l-[#0878C9] p-4 shadow-2xs flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0878C9] flex items-center justify-center shrink-0">
            <ClipboardCheckIcon className="w-4 h-4" />
          </div>
          <div className="text-xs">
            <h2 className="font-heading font-bold text-[#23364A] text-sm">
              Menunggu Validasi Dospem &mdash; Pilihan MK Masih Bisa Diubah
            </h2>
            <p className="text-slate-600 mt-0.5">
              Selagi belum divalidasi oleh <strong>{student.dpa}</strong>, Anda bebas menambah atau membatalkan mata kuliah lalu menyimpan perubahan di panel kanan.
            </p>
          </div>
        </div>
      ) : student.statusKrs === 'KRS_SAH' ? (
        <div
          className={`bg-white rounded-2xl border border-slate-200/90 border-l-4 p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            student.kprsIzinStatus === 'DITOLAK'
              ? 'border-l-rose-600'
              : needsKprsPermission && student.kprsIzinStatus === 'MENUNGGU_IZIN'
              ? 'border-l-[#0878C9]'
              : 'border-l-[#20B5A0]'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                student.kprsIzinStatus === 'DITOLAK'
                  ? 'bg-rose-50 text-rose-600'
                  : needsKprsPermission && student.kprsIzinStatus === 'MENUNGGU_IZIN'
                  ? 'bg-blue-50 text-[#0878C9]'
                  : 'bg-[#DDF7F0] text-[#178b7b]'
              }`}
            >
              {student.kprsIzinStatus === 'DITOLAK' ? (
                <AlertTriangleIcon className="w-4 h-4" />
              ) : needsKprsPermission ? (
                <LockIcon className="w-4 h-4" />
              ) : (
                <ShieldCheckIcon className="w-4 h-4" />
              )}
            </div>
            <div className="text-xs space-y-1">
              <h2 className="font-heading font-bold text-[#23364A] text-sm">
                {isLockedAfterValidation
                  ? `KRS Sudah Disahkan (${student.jalurPengesahan})`
                  : student.kprsIzinStatus === 'DIIZINKAN'
                  ? `Izin KPRS Disetujui oleh ${student.dpa}`
                  : student.kprsIzinStatus === 'MENUNGGU_IZIN'
                  ? `Menunggu Persetujuan Izin KPRS dari ${student.dpa}`
                  : student.kprsIzinStatus === 'DITOLAK'
                  ? `Permohonan Izin KPRS Ditolak oleh ${student.dpa}`
                  : `KRS Sudah Sah — Wajib Izin ${student.dpa} Sebelum KPRS`}
              </h2>
              <p className="text-slate-600">
                {isLockedAfterValidation
                  ? `Daftar MK terkunci pada tahap KRS awal. Perubahan baru dibuka saat masa KPRS (${periode.tanggalMulaiKprs}).`
                  : student.kprsIzinStatus === 'DIIZINKAN'
                  ? `${student.kprsIzinCatatan || 'Akses perubahan KPRS dibuka.'} Silakan tambah/tukar/hapus MK lalu ajukan validasi ulang ke DPA.`
                  : student.kprsIzinStatus === 'MENUNGGU_IZIN'
                  ? `Alasan diajukan: "${student.kprsIzinAlasan}". Pilihan MK tetap terkunci sampai DPA memberikan persetujuan izin KPRS.`
                  : student.kprsIzinStatus === 'DITOLAK'
                  ? `Catatan DPA: "${student.kprsIzinCatatan || 'Permohonan perubahan ditolak.'}". KRS awal Anda tetap sah.`
                  : 'Sebelum melakukan perubahan mata kuliah di masa KPRS, Anda wajib meminta perizinan terlebih dahulu kepada Dosen Pembimbing Akademik (DPA).'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {needsKprsPermission && student.kprsIzinStatus !== 'MENUNGGU_IZIN' && (
              <Button
                variant="primary"
                size="sm"
                onClick={handleOpenKprsPermModal}
              >
                {student.kprsIzinStatus === 'DITOLAK' ? 'Ajukan Ulang Izin KPRS' : 'Ajukan Izin KPRS'}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              className="font-bold text-[#178b7b] border-slate-200 hover:bg-[#DDF7F0]/40"
              onClick={() => navigate('/mahasiswa/dokumen-krs')}
            >
              Cetak KRS Sah &rarr;
            </Button>
          </div>
        </div>
      ) : null}

      {/* 3. LAYOUT 2 KOLOM */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          {mainTab === 'KATALOG' ? (
            <>
              <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Cari kode atau nama mata kuliah..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0878C9]/25"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <select
                    aria-label="Filter Semester"
                    value={selectedSem}
                    onChange={(e) => setSelectedSem(e.target.value)}
                    className="px-3 py-2 text-xs font-semibold text-[#23364A] rounded-xl border border-slate-200 bg-[#F8FAFC] focus:outline-hidden focus:ring-2 focus:ring-[#0878C9]/25 cursor-pointer"
                  >
                    <option value="ALL">Semua Semester</option>
                    {availableSemesters.map((sem) => (
                      <option key={sem} value={String(sem)}>
                        Semester {sem}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter Ketersediaan Kelas"
                    value={availabilityFilter}
                    onChange={(e) => setAvailabilityFilter(e.target.value)}
                    className="px-3 py-2 text-xs font-semibold text-[#23364A] rounded-xl border border-slate-200 bg-[#F8FAFC] focus:outline-hidden focus:ring-2 focus:ring-[#0878C9]/25 cursor-pointer"
                  >
                    <option value="ALL">Semua Kondisi</option>
                    <option value="AVAILABLE">Kelas Tersedia Saja</option>
                    <option value="SELECTED">Sudah Terceklis</option>
                  </select>
                </div>
              </div>

              {offeredCourses.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-xs text-slate-500 space-y-2">
                  <div className="font-bold text-[#23364A]">Tidak Ada Mata Kuliah yang Cocok</div>
                  <p>Ubah kata kunci pencarian atau filter dropdown di atas.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {offeredCourses.map((course) => {
                    const selectedForCourse = selectedList.find((m) => m.courseId === course.id);
                    const isCourseFlaggedRevision = (student.revisiCourses || []).includes(course.kode);
                    const prereqCheck = checkCoursePrerequisite(student, course);
                    const isPrereqBlocked = !prereqCheck.met;
                    const isQueued = waitingList.some(
                      (w) => w.courseId === course.id && w.status === 'MENUNGGU_KUOTA'
                    );

                    return (
                      <div
                        key={course.id}
                        className={`rounded-2xl border bg-white overflow-hidden transition-all shadow-2xs ${
                          isCourseFlaggedRevision
                            ? 'border-rose-300 ring-1 ring-rose-500/15'
                            : isPrereqBlocked
                            ? 'border-slate-200/80 opacity-85'
                            : selectedForCourse
                            ? 'border-[#0878C9]/55 ring-1 ring-[#0878C9]/10'
                            : 'border-slate-200/90'
                        }`}
                      >
                        <div className="px-4 sm:px-5 py-3.5 bg-white border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-bold text-[#0878C9] bg-blue-50 px-2 py-0.5 rounded">
                                {course.kode}
                              </span>
                              <h3 className="font-heading font-extrabold text-sm text-[#23364A]">
                                {course.nama}
                              </h3>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-slate-700">{course.sks} SKS</span>
                              <span>&bull;</span>
                              <span>Sem {course.semester} ({course.sifat})</span>
                              {course.prasyarat && course.prasyarat !== '-' && (
                                <>
                                  <span>&bull;</span>
                                  <span>
                                    Prasyarat:{' '}
                                    <strong
                                      className={
                                        isPrereqBlocked ? 'text-rose-600' : 'text-[#178b7b]'
                                      }
                                    >
                                      {course.prasyarat} ({isPrereqBlocked ? 'Belum Lulus' : 'Terpenuhi'})
                                    </strong>
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="shrink-0">
                            {isCourseFlaggedRevision ? (
                              <Badge variant="danger" size="xs">Revisi DPA</Badge>
                            ) : isPrereqBlocked ? (
                              <Badge variant="danger" size="xs">
                                <LockIcon className="w-3 h-3" /> Prasyarat Belum Terpenuhi
                              </Badge>
                            ) : isQueued ? (
                              <Badge variant="neutral" size="xs">Dalam Antrean</Badge>
                            ) : null}
                          </div>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-[#F8FAFC] text-slate-500 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200/70">
                              <tr>
                                <th className="py-2.5 pl-4 pr-3 w-32">Pilih Kelas</th>
                                <th className="py-2.5 px-3">Jadwal &amp; Ruang</th>
                                {showLecturer && <th className="py-2.5 px-3">Dosen Pengampu</th>}
                                <th className="py-2.5 px-3 text-center whitespace-nowrap w-24">Kuota</th>
                                <th className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap w-32">
                                  Status
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {(course.kelasList || []).map((cls) => {
                                const isThisClassSelected = Boolean(
                                  selectedForCourse && selectedForCourse.classId === cls.id
                                );
                                const isSameCourseOtherClass = Boolean(
                                  selectedForCourse && !isThisClassSelected
                                );
                                const validation = validateCourseSelection(student, course, cls, {
                                  allowSameCourseSwap: isSameCourseOtherClass,
                                });
                                const isPenuh = cls.terisi >= cls.kuota;
                                const rowCanInteract =
                                  canEditChecklist &&
                                  (isThisClassSelected || (validation.valid && !isPenuh));

                                return (
                                  <tr
                                    key={cls.id}
                                    onClick={() => {
                                      if (rowCanInteract) {
                                        handleRowSelect(course, cls, selectedForCourse, validation, isPenuh);
                                      }
                                    }}
                                    className={`transition-colors ${
                                      isThisClassSelected
                                        ? 'bg-blue-50/55'
                                        : rowCanInteract
                                        ? 'hover:bg-blue-50/30 cursor-pointer'
                                        : 'bg-[#F8FAFC]/60'
                                    }`}
                                  >
                                    <td className="py-3 pl-4 pr-3 whitespace-nowrap">
                                      <div className="inline-flex items-center gap-2.5">
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleRowSelect(course, cls, selectedForCourse, validation, isPenuh);
                                          }}
                                          aria-label={`Pilih ${course.kode} Kelas ${cls.nama}`}
                                          aria-pressed={isThisClassSelected}
                                          className={`w-4.5 h-4.5 rounded border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                                            isThisClassSelected
                                              ? 'bg-[#0878C9] border-[#0878C9] text-white'
                                              : rowCanInteract
                                              ? 'bg-white border-slate-300 hover:border-[#0878C9]'
                                              : 'bg-slate-100 border-slate-300 text-slate-400 cursor-not-allowed'
                                          }`}
                                        >
                                          {isThisClassSelected ? (
                                            <CheckIcon className="w-3 h-3" />
                                          ) : !rowCanInteract &&
                                            !isPeriodeBelumDibuka &&
                                            (isPenuh || !validation.valid) ? (
                                            <LockIcon className="w-2.5 h-2.5" />
                                          ) : null}
                                        </button>
                                        <span
                                          className={`font-bold ${
                                            isThisClassSelected ? 'text-[#0878C9]' : 'text-[#23364A]'
                                          }`}
                                        >
                                          Kelas {cls.nama}
                                        </span>
                                      </div>
                                    </td>

                                    <td className="py-3 px-3">
                                      <div className="font-semibold text-[#23364A] whitespace-nowrap">
                                        {cls.hari}, {cls.jam}
                                      </div>
                                      <div className="text-[11px] text-slate-500 mt-0.5">{cls.ruang}</div>
                                      {!isPrereqBlocked && !isThisClassSelected && !validation.valid && (
                                        <div className="text-[11px] text-rose-600 font-medium mt-0.5">
                                          {validation.message}
                                        </div>
                                      )}
                                      {!isPrereqBlocked && !isThisClassSelected && validation.valid && isPenuh && (
                                        <div className="text-[11px] text-rose-600 font-medium mt-0.5">
                                          Kelas penuh &mdash; tersedia antrean pembukaan kelas baru.
                                        </div>
                                      )}
                                    </td>

                                    {showLecturer && (
                                      <td className="py-3 px-3 text-slate-600 text-[11px]">{cls.pjmk}</td>
                                    )}

                                    <td className="py-3 px-3 text-center whitespace-nowrap">
                                      <span
                                        className={`font-mono font-bold ${
                                          isPenuh ? 'text-rose-600' : 'text-[#178b7b]'
                                        }`}
                                      >
                                        {cls.terisi}/{cls.kuota}
                                      </span>
                                      {isPenuh && cls.antrean > 0 && (
                                        <div className="text-[10px] text-slate-400">{cls.antrean} antre</div>
                                      )}
                                    </td>

                                    <td
                                      className="py-3 pl-3 pr-4 text-right whitespace-nowrap"
                                      onClick={(e) => {
                                        if (isPenuh && canEditChecklist && validation.valid) {
                                          e.stopPropagation();
                                        }
                                      }}
                                    >
                                      {isPeriodeBelumDibuka ? (
                                        <span className="text-[11px] font-semibold text-slate-400">
                                          Belum Dibuka
                                        </span>
                                      ) : !canEditChecklist ? (
                                        <span
                                          className={`text-[11px] font-semibold ${
                                            isThisClassSelected ? 'text-[#178b7b]' : 'text-slate-400'
                                          }`}
                                        >
                                          {isThisClassSelected ? 'Terdaftar' : 'Terkunci'}
                                        </span>
                                      ) : isThisClassSelected ? (
                                        <Badge variant="success" size="xs">Dipilih</Badge>
                                      ) : isPrereqBlocked ? (
                                        <span className="text-[11px] font-semibold text-slate-400">
                                          Terkunci
                                        </span>
                                      ) : !validation.valid ? (
                                        <Badge variant="danger" size="xs">
                                          {validation.reasonType === 'BENTROK'
                                            ? 'Bentrok'
                                            : validation.reasonType === 'SKS'
                                            ? 'Maks SKS'
                                            : 'Terkunci'}
                                        </Badge>
                                      ) : isPenuh ? (
                                        <button
                                          type="button"
                                          disabled={isQueued || busyKey === `wl-${cls.id}`}
                                          onClick={() => handleJoinWaitingQueue(course, cls)}
                                          className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition-colors ${
                                            isQueued
                                              ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                              : 'bg-white text-slate-700 border-slate-300 hover:border-[#0878C9] hover:text-[#0878C9] cursor-pointer'
                                          }`}
                                        >
                                          {isQueued ? 'Sudah Antre' : 'Daftar Antrean'}
                                        </button>
                                      ) : (
                                        <span className="text-[11px] font-semibold text-[#178b7b]">
                                          Tersedia
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-5">
              {waitingList.length === 0 ? (
                <div className="py-12 text-center bg-white rounded-2xl border border-dashed border-slate-300 p-8 space-y-3">
                  <UsersIcon className="w-10 h-10 text-slate-300 mx-auto" />
                  <div className="font-bold text-[#23364A] text-sm">
                    Belum Ada Mata Kuliah di Daftar Antrean
                  </div>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Bila kelas yang Anda inginkan penuh pada Tab Daftar Mata Kuliah, tekan{' '}
                    <strong>Daftar Antrean</strong> untuk memantau pembukaan rombel baru.
                  </p>
                  <Button variant="primary" size="sm" onClick={() => switchMainTab('KATALOG')}>
                    Lihat Daftar Mata Kuliah
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {waitingList.map((entry) => {
                    const liveCourse = courses.find((c) => c.id === entry.courseId);
                    const totalAntrean = (liveCourse?.kelasList || []).reduce(
                      (s, k) => s + k.antrean,
                      0
                    );
                    const ambang = liveCourse?.minAntreanBaru || 20;
                    const isCukup = totalAntrean >= ambang;
                    const progressPct = Math.min(100, Math.round((totalAntrean / ambang) * 100));
                    const isAutoEnrolled = entry.status === 'TERDAFTAR_OTOMATIS';
                    const isConflict = entry.status === 'BENTROK_JADWAL_SKS';
                    const isRejectedProposal = entry.status === 'DITOLAK_KAPRODI';

                    return (
                      <div
                        key={entry.id}
                        className={`bg-white rounded-2xl p-5 border shadow-2xs space-y-4 ${
                          isAutoEnrolled
                            ? 'border-[#20B5A0]/60'
                            : isConflict || isRejectedProposal
                            ? 'border-rose-300'
                            : isCukup
                            ? 'border-[#0878C9]/45'
                            : 'border-slate-200/90'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-bold text-[#0878C9] bg-blue-50 px-2 py-0.5 rounded">
                                {entry.kode}
                              </span>
                              <span className="text-xs font-bold text-slate-600">{entry.sks} SKS</span>
                              <Badge
                                variant={
                                  isAutoEnrolled
                                    ? 'success'
                                    : isConflict || isRejectedProposal
                                    ? 'danger'
                                    : isCukup
                                    ? 'primary'
                                    : 'neutral'
                                }
                                size="xs"
                              >
                                {isAutoEnrolled
                                  ? `Auto-Enroll (Kls ${entry.assignedClass})`
                                  : isRejectedProposal
                                  ? 'Kelas Belum Dapat Dibuka'
                                  : isConflict
                                  ? `Gagal Auto-Enroll (Kls ${entry.assignedClass})`
                                  : isCukup
                                  ? 'Menunggu Kaprodi'
                                  : 'Belum Cukup Kuota'}
                              </Badge>
                            </div>
                            <h3 className="font-heading font-extrabold text-base text-[#23364A] mt-2">
                              {entry.nama}
                            </h3>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Antrean <strong className="font-mono text-[#0878C9]">#{entry.nomorAntrean}</strong> &bull; {entry.waktuDaftar}
                            </p>
                          </div>

                          {!isAutoEnrolled && canEditChecklist && (
                            <button
                              type="button"
                              onClick={() => handleLeaveWaiting(entry)}
                              title="Keluar dari Antrean"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            >
                              <TrashIcon className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        {isAutoEnrolled ? (
                          <div className="p-3 rounded-xl bg-[#DDF7F0]/50 border border-[#20B5A0]/40 text-[11px] text-[#23364A]">
                            Kaprodi membuka kelas baru &mdash; Anda otomatis masuk ke{' '}
                            <strong>Kelas {entry.assignedClass}</strong> dan tercatat di Rencana Studi Pilihan. Pastikan mengajukan KRS untuk validasi Dosen Wali.
                          </div>
                        ) : isRejectedProposal ? (
                          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-700">
                            <strong>Kelas baru belum dapat dibuka oleh Kaprodi:</strong>{' '}
                            {entry.conflictNote || 'Kapasitas ruang atau dosen pengampu belum tersedia.'}{' '}
                            Silakan pilih mata kuliah atau rombel alternatif yang tersedia di bawah.
                          </div>
                        ) : isConflict ? (
                          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-700">
                            <strong>Kelas {entry.assignedClass} dibuka, namun belum dapat masuk KRS:</strong>{' '}
                            {entry.conflictNote}. Sesuaikan pilihan MK pada Daftar Mata Kuliah.
                          </div>
                        ) : (
                          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200/80 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-slate-600">Ambang Kelas Baru</span>
                              <span className="font-mono font-bold text-[#23364A]">
                                {totalAntrean}/{ambang} Mhs ({progressPct}%)
                              </span>
                            </div>
                            <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  isCukup ? 'bg-[#20B5A0]' : 'bg-[#0878C9]'
                                }`}
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
                <div className="border-b border-slate-100 pb-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#0878C9]">
                    Alternatif Mata Kuliah Lain
                  </span>
                  <h2 className="font-heading font-bold text-base text-[#23364A] mt-0.5">
                    Rombel Lain yang Masih Tersedia
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {availableAlternatives.slice(0, 6).map((alt) => {
                    const openClass = (alt.kelasList || []).find((k) => k.terisi < k.kuota);
                    if (!openClass) return null;
                    const validation = validateCourseSelection(student, alt, openClass);

                    return (
                      <div
                        key={alt.id}
                        className="p-4 rounded-xl border border-slate-200/90 bg-[#F8FAFC] flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-[#0878C9]">
                              {alt.kode}
                            </span>
                            <span className="text-[11px] font-bold text-[#178b7b] bg-[#DDF7F0] px-2 py-0.5 rounded">
                              Sisa {openClass.kuota - openClass.terisi} Kursi (Kls {openClass.nama})
                            </span>
                          </div>
                          <div className="font-bold text-xs text-[#23364A] mt-1.5">{alt.nama}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {alt.sks} SKS &bull; {openClass.hari}, {openClass.jam}
                            {showLecturer ? ` • ${openClass.pjmk}` : ''}
                          </div>
                          {!validation.valid && (
                            <div className="text-[11px] text-rose-600 font-semibold mt-1">
                              {validation.reasonType === 'BENTROK'
                                ? 'Bentrok jadwal dengan checklist'
                                : validation.reasonType === 'PRASYARAT'
                                ? 'Prasyarat belum lulus'
                                : 'Periksa syarat / SKS maksimal'}
                            </div>
                          )}
                        </div>

                        <Button
                          variant={canEditChecklist && validation.valid ? 'outline' : 'ghost'}
                          size="sm"
                          disabled={!canEditChecklist || !validation.valid || busyKey === `alt-${openClass.id}`}
                          onClick={() => handlePickAlternative(alt, openClass)}
                          className="w-full"
                        >
                          <PlusIcon className="w-3.5 h-3.5 mr-1" />
                          <span>{!canEditChecklist ? 'Pengisian Terkunci' : 'Pilih Alternatif Ini'}</span>
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* KOLOM KANAN (STICKY) */}
        <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
            <div className="p-4 sm:p-5 bg-[#0878C9] text-white space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="font-heading font-extrabold text-base text-white">
                  Rencana Studi Pilihan
                </h2>
                <span className="font-mono text-xs font-extrabold text-white">
                  {totalSks} / {student.sksMaks} SKS
                </span>
              </div>
              <div className="w-full bg-white/20 h-2 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#20B5A0] rounded-full transition-all duration-300"
                  style={{ width: `${sksPct}%` }}
                />
              </div>
            </div>

            <div className="px-4 py-2.5 bg-white border-b border-slate-200 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setCartView('LIST')}
                className={`py-1.5 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  cartView === 'LIST'
                    ? 'bg-blue-50 text-[#0878C9] border border-blue-200'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <ClipboardCheckIcon className="w-3.5 h-3.5" />
                <span>Daftar ({selectedList.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setCartView('SCHEDULE')}
                className={`py-1.5 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  cartView === 'SCHEDULE'
                    ? 'bg-blue-50 text-[#0878C9] border border-blue-200'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <CalendarIcon className="w-3.5 h-3.5" />
                <span>Jadwal</span>
              </button>
            </div>

            <div className="p-4 space-y-2.5 max-h-[400px] overflow-y-auto bg-[#F8FAFC]">
              {selectedList.length === 0 ? (
                <div className="py-10 text-center space-y-2 text-xs text-slate-400">
                  <ClipboardCheckIcon className="w-8 h-8 text-slate-300 mx-auto" />
                  <div className="font-bold text-slate-600">
                    {isPeriodeBelumDibuka ? 'Belum Masa Pengisian' : 'Belum Ada MK Dipilih'}
                  </div>
                  <p className="text-[11px] max-w-[220px] mx-auto leading-relaxed">
                    {isPeriodeBelumDibuka
                      ? `Pemilihan aktif mulai ${periode.tanggalMulai}.`
                      : 'Centang kelas di daftar kiri lalu klik Submit di bawah.'}
                  </p>
                </div>
              ) : cartView === 'SCHEDULE' ? (
                <div className="space-y-2.5">
                  {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'].map((day) => {
                    const dayItems = selectedList
                      .filter((m) => m.hari === day)
                      .sort((a, b) => (a.jam || '').localeCompare(b.jam || ''));
                    if (dayItems.length === 0) return null;
                    return (
                      <div key={day} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                        <div className="px-3 py-1.5 bg-slate-100 text-[11px] font-extrabold text-[#23364A] flex items-center justify-between">
                          <span>{day}</span>
                          <span className="text-slate-500 font-semibold">{dayItems.length} MK</span>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {dayItems.map((m) => (
                            <div key={m.id || m.kode} className="px-3 py-2 text-[11px]">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono font-bold text-[#0878C9]">{m.jam}</span>
                                <span className="font-bold text-slate-600">{m.kode} &bull; Kls {m.kelas}</span>
                              </div>
                              <div className="font-semibold text-[#23364A] mt-0.5 truncate">{m.nama}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                selectedList.map((item) => {
                  const isFlaggedRevision = (student.revisiCourses || []).includes(item.kode);
                  return (
                    <div
                      key={item.id || item.kode}
                      className={`p-3 rounded-xl border bg-white flex items-start justify-between gap-2 text-xs shadow-2xs ${
                        isFlaggedRevision ? 'border-rose-300 bg-rose-50/35' : 'border-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-bold text-[#0878C9]">{item.kode}</span>
                          <span className="px-1.5 py-0.2 rounded bg-slate-100 font-bold text-[10px] text-[#23364A]">
                            Kls {item.kelas}
                          </span>
                          <span className="text-[10px] font-bold text-slate-500">{item.sks} SKS</span>
                          {isFlaggedRevision && (
                            <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                              Revisi
                            </span>
                          )}
                        </div>
                        <div className="font-bold text-[#23364A] mt-1 leading-snug">{item.nama}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {item.hari}, {item.jam}
                        </div>
                      </div>

                      {canEditChecklist && (
                        <button
                          type="button"
                          onClick={() => handleDropItem(item)}
                          title="Hapus dari Daftar Pilihan"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-4 bg-white border-t border-slate-200 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-500">Status KRS:</span>
                <span
                  className={`font-bold text-right ${
                    student.statusKrs === 'KRS_SAH'
                      ? 'text-[#178b7b]'
                      : student.statusKrs === 'REVISI_DPA' || student.statusKrs === 'ESKALASI_KAPRODI'
                      ? 'text-rose-600'
                      : 'text-[#0878C9]'
                  }`}
                >
                  {overallStatusLabel}
                </span>
              </div>

              {needsKprsPermission ? (
                <Button
                  variant={student.kprsIzinStatus === 'MENUNGGU_IZIN' ? 'outline' : 'primary'}
                  size="md"
                  fullWidth
                  disabled={student.kprsIzinStatus === 'MENUNGGU_IZIN'}
                  onClick={handleOpenKprsPermModal}
                >
                  <LockIcon className="w-4 h-4 mr-1.5" />
                  {student.kprsIzinStatus === 'MENUNGGU_IZIN'
                    ? 'Menunggu Izin KPRS dari DPA'
                    : student.kprsIzinStatus === 'DITOLAK'
                    ? 'Ajukan Ulang Izin KPRS ke DPA'
                    : 'Ajukan Izin KPRS ke DPA'}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="md"
                  fullWidth
                  disabled={!canEditChecklist || isReadyToEditKprs || selectedList.length === 0}
                  onClick={() => {
                    setConsultationNote('');
                    setIsSubmitModalOpen(true);
                  }}
                >
                  <SendIcon className="w-4 h-4 mr-1.5" />
                  {isPeriodeBelumDibuka
                    ? `Dibuka Mulai ${periode.tanggalMulai}`
                    : isPeriodeClosed
                    ? 'Masa KRS & KPRS Ditutup'
                    : isLockedAfterValidation
                    ? 'Sudah Disahkan (Terkunci)'
                    : isReadyToEditKprs
                    ? 'Ubah / Tambah MK untuk Revisi KPRS'
                    : student.statusKrs === 'REVISI_DPA'
                    ? `Ajukan Ulang Perbaikan (${selectedList.length} MK • ${totalSks} SKS)`
                    : student.statusKrs === 'MENUNGGU_DPA'
                    ? `Simpan Perubahan & Ajukan (${selectedList.length} MK • ${totalSks} SKS)`
                    : `Submit & Ajukan KRS (${selectedList.length} MK • ${totalSks} SKS)`}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modal Konfirmasi Submit */}
      <Modal
        isOpen={isSubmitModalOpen}
        onClose={() => setIsSubmitModalOpen(false)}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleConfirmSubmitKrs} className="flex flex-col flex-1 min-h-0">
          <ModalHeader
            title={isRevisiKprs ? 'Konfirmasi Submit Revisi KPRS' : 'Konfirmasi Submit & Pengajuan KRS'}
            subtitle={
              isRevisiKprs
                ? 'Mengirim perubahan MK (dengan izin KPRS DPA) untuk validasi ulang Dosen Pembimbing'
                : 'Mengunci pilihan mata kuliah & mengirim ke antrean perwalian DPA'
            }
            onClose={() => setIsSubmitModalOpen(false)}
          />
          <ModalBody className="p-6 space-y-4 text-xs text-slate-700">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="font-bold text-slate-600">Ringkasan Kelas Dipilih:</span>
                <span className="font-heading font-extrabold text-sm text-[#0878C9]">
                  {selectedList.length} MK ({totalSks} SKS)
                </span>
              </div>
              <div className="space-y-1 max-h-36 overflow-y-auto">
                {selectedList.map((m) => (
                  <div key={m.id || m.kode} className="flex justify-between text-[11px]">
                    <span>
                      <strong>{m.kode}</strong> {m.nama} (Kelas {m.kelas})
                    </span>
                    <span className="font-mono font-bold text-[#23364A]">{m.sks} SKS</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 text-[#23364A] space-y-1.5">
              <div className="font-bold text-[#0878C9] flex items-center gap-1.5">
                <ClipboardCheckIcon className="w-4 h-4 shrink-0" />
                {isRevisiKprs
                  ? 'Validasi Ulang Dosen Wali (Setelah Izin KPRS)'
                  : 'Wajib Perwalian & Validasi Dosen Wali (DPA)'}
              </div>
              <p className="text-[11px] leading-relaxed text-slate-600">
                {dpaNotes.reasons.length > 0
                  ? `Catatan evaluasi akademik: ${dpaNotes.reasons.join('; ')}. `
                  : 'Pilihan mata kuliah dan prasyarat telah memenuhi aturan. '}
                {isRevisiKprs ? (
                  <>
                    Karena telah mendapat izin KPRS dari <strong>{student.dpa}</strong>, pengajuan perubahan rencana studi Anda akan divalidasi ulang sebelum masa KPRS berakhir ({periode.tanggalSelesai}).
                  </>
                ) : (
                  <>
                    Seluruh pengajuan KRS/KPRS wajib divalidasi oleh <strong>{student.dpa}</strong> sebelum masa KPRS berakhir ({periode.tanggalSelesai}). Selama belum divalidasi DPA, pilihan MK tetap dapat Anda ubah.
                  </>
                )}
              </p>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Catatan untuk Dosen Wali (Opsional)
              </label>
              <textarea
                rows={2}
                value={consultationNote}
                onChange={(e) => setConsultationNote(e.target.value)}
                placeholder="Contoh: Mohon arahan dan validasi rencana studi semester ini."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0878C9]/20"
              />
            </div>
          </ModalBody>
          <ModalFooter className="gap-2 bg-[#F8FAFC] border-t border-slate-200">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsSubmitModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={busyKey === 'submit'}>
              Ya, Kunci Kuota &amp; Submit KRS
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      <BypassRequestModal
        isOpen={isBypassModalOpen}
        onClose={() => setIsBypassModalOpen(false)}
        reason={bypassReason}
        onReasonChange={setBypassReason}
        onSubmit={handleRequestBypass}
        isSubmitting={busyKey === 'bypass'}
      />

      <KprsPermissionModal
        isOpen={isKprsPermModalOpen}
        onClose={() => setIsKprsPermModalOpen(false)}
        reason={kprsPermReason}
        onReasonChange={(val) => {
          setKprsPermReason(val);
          if (kprsPermError) setKprsPermError('');
        }}
        onSubmit={handleSubmitKprsPermission}
        dpaName={student.dpa}
        isSubmitting={busyKey === 'kprs-perm'}
        error={kprsPermError}
      />
    </div>
  );
}
