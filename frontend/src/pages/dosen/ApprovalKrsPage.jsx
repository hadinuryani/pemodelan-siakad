import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Button,
  Badge,
  Drawer,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
  Alert,
} from '../../components/ui';
import {
  ClipboardCheckIcon,
  ClockIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  SearchIcon,
  CloseIcon,
  BookOpenIcon,
  CalendarIcon,
  ChevronRightIcon,
  LockIcon,
} from '../../assets/icon/IconSvg';
import { dosenApi } from '../../service/dosenApi';
import { krsApi } from '../../service/krsApi';
import { mapDosenStudentFromApi, mapPeriodFromApi } from '../../utils/academicHelpers';
import StudentIpsHistoryPanel from '../../components/dosen/StudentIpsHistoryPanel';

export default function ApprovalKrsPage() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [periode, setPeriode] = useState(null);
  const [myStudents, setMyStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('student') || null;
  });
  const [statusFilter, setStatusFilter] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('tab') === 'IZIN_KPRS' ? 'IZIN_KPRS' : 'MENUNGGU_DPA';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [isRevisionMode, setIsRevisionMode] = useState(false);
  const [revisionNote, setRevisionNote] = useState('');
  const [revisionError, setRevisionError] = useState('');
  const [flaggedCourses, setFlaggedCourses] = useState([]);
  const [kprsDecisionNote, setKprsDecisionNote] = useState('');
  const [kprsDecisionError, setKprsDecisionError] = useState('');
  const [toastMsg, setToastMsg] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [periodRaw, studentsRaw] = await Promise.all([
        krsApi.getPeriod(),
        dosenApi.getStudents(),
      ]);
      setPeriode(mapPeriodFromApi(periodRaw));
      const mapped = (studentsRaw || [])
        .map(mapDosenStudentFromApi)
        .sort((a, b) => (a.waktuPengajuan || '').localeCompare(b.waktuPengajuan || ''));
      setMyStudents(mapped);

      const params = new URLSearchParams(window.location.search);
      const sid = params.get('student');
      if (sid) {
        const match = mapped.find((r) => String(r.id) === String(sid));
        if (match) {
          setStatusFilter(
            ['MENUNGGU_DPA', 'REVISI_DPA', 'KRS_SAH'].includes(match.statusKrs)
              ? match.statusKrs
              : 'ALL'
          );
        }
      }
    } catch (err) {
      setToastMsg({ message: err.message, type: 'danger' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const sync = () => loadData();
    const handlePop = () => {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (tabParam === 'IZIN_KPRS') {
        setStatusFilter('IZIN_KPRS');
      } else if (tabParam === 'MENUNGGU_DPA') {
        setStatusFilter('MENUNGGU_DPA');
      }
      const sid = params.get('student');
      if (sid) setSelectedStudentId(sid);
    };
    window.addEventListener('siakad_data_updated', sync);
    window.addEventListener('popstate', handlePop);
    return () => {
      window.removeEventListener('siakad_data_updated', sync);
      window.removeEventListener('popstate', handlePop);
    };
  }, [loadData]);

  const showToast = (message, type = 'success') => {
    setToastMsg({ message, type });
    setTimeout(() => setToastMsg((prev) => (prev?.message === message ? null : prev)), 4500);
  };

  const selectedStudent = useMemo(
    () => myStudents.find((s) => String(s.id) === String(selectedStudentId)) || null,
    [myStudents, selectedStudentId]
  );

  const effectiveSearch = searchQuery.trim().toLowerCase();

  const filteredList = useMemo(() => {
    return myStudents.filter((s) => {
      const matchStatus =
        statusFilter === 'ALL'
          ? true
          : statusFilter === 'IZIN_KPRS'
          ? s.statusKrs === 'KRS_SAH' && s.kprsIzinStatus === 'MENUNGGU_IZIN'
          : s.statusKrs === statusFilter;
      const matchSearch =
        !effectiveSearch ||
        s.nama.toLowerCase().includes(effectiveSearch) ||
        s.nim.toLowerCase().includes(effectiveSearch);
      return matchStatus && matchSearch;
    });
  }, [myStudents, statusFilter, effectiveSearch]);

  const counts = useMemo(
    () => ({
      pending: myStudents.filter((s) => s.statusKrs === 'MENUNGGU_DPA').length,
      kprsPerm: myStudents.filter(
        (s) => s.statusKrs === 'KRS_SAH' && s.kprsIzinStatus === 'MENUNGGU_IZIN'
      ).length,
      escalated: myStudents.filter((s) => s.statusKrs === 'ESKALASI_KAPRODI').length,
      revision: myStudents.filter((s) => s.statusKrs === 'REVISI_DPA').length,
      sah: myStudents.filter((s) => s.statusKrs === 'KRS_SAH').length,
      all: myStudents.length,
    }),
    [myStudents]
  );

  if (loading || !periode) {
    return <div className="h-72 rounded-2xl bg-slate-200/70 animate-pulse max-w-7xl mx-auto" />;
  }

  const isPeriodeBelumDibuka = periode.status === 'BELUM_DIBUKA';
  const isPeriodeClosed = periode.status === 'DITUTUP';

  const handleOpenEval = (student) => {
    setSelectedStudentId(student.id);
    setIsRevisionMode(false);
    setRevisionNote(student.catatanRevisi || '');
    setRevisionError('');
    setFlaggedCourses(student.revisiCourses || []);
    setKprsDecisionNote('');
    setKprsDecisionError('');
  };

  const handleCloseDrawer = () => {
    setSelectedStudentId(null);
    setIsRevisionMode(false);
    setRevisionError('');
    setKprsDecisionNote('');
    setKprsDecisionError('');
  };

  const handleDecideKprsPermission = async (approved) => {
    if (!selectedStudent || busy) return;
    if (!approved && !kprsDecisionNote.trim()) {
      setKprsDecisionError('Tuliskan catatan alasan penolakan izin KPRS untuk mahasiswa.');
      return;
    }
    setKprsDecisionError('');
    setBusy(true);
    try {
      const res = await dosenApi.decideKprsPermission(
        selectedStudent.id,
        approved,
        kprsDecisionNote.trim()
      );
      showToast(res.message, approved ? 'success' : 'warning');
      handleCloseDrawer();
      await loadData();
    } catch (err) {
      setKprsDecisionError(err.message);
      showToast(err.message, 'danger');
    } finally {
      setBusy(false);
    }
  };

  const handleApproveKrs = async () => {
    if (!selectedStudent || busy) return;
    setBusy(true);
    try {
      await dosenApi.approveKrs(selectedStudent.id);
      showToast(
        `Pengesahan KRS ${selectedStudent.nama} (${selectedStudent.nim}) diterbitkan. Mahasiswa kini dapat melakukan absensi & masuk kelas.`
      );
      handleCloseDrawer();
      await loadData();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitRevision = async (e) => {
    e.preventDefault();
    if (!selectedStudent || busy) return;
    if (!revisionNote.trim()) {
      setRevisionError(
        'Tuliskan catatan arahan revisi agar mahasiswa memahami bagian yang harus diperbaiki.'
      );
      return;
    }
    setRevisionError('');
    setBusy(true);
    try {
      await dosenApi.requestRevision(selectedStudent.id, revisionNote.trim(), flaggedCourses);
      showToast(
        `Catatan revisi KRS telah dikirimkan kepada ${selectedStudent.nama} untuk segera diperbaiki sebelum masa KPRS berakhir.`,
        'warning'
      );
      handleCloseDrawer();
      await loadData();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setBusy(false);
    }
  };

  const toggleFlagCourse = (kode) => {
    setFlaggedCourses((prev) =>
      prev.includes(kode) ? prev.filter((k) => k !== kode) : [...prev, kode]
    );
  };

  const getStatusBadgeProps = (statusKrs) => {
    switch (statusKrs) {
      case 'KRS_SAH':
        return { variant: 'success', label: 'KRS Sah' };
      case 'MENUNGGU_DPA':
        return { variant: 'primary', label: 'Menunggu DPA' };
      case 'REVISI_DPA':
        return { variant: 'neutral', label: 'Dalam Revisi' };
      case 'ESKALASI_KAPRODI':
        return { variant: 'danger', label: 'Diambil Alih Kaprodi' };
      default:
        return { variant: 'neutral', label: 'Draft' };
    }
  };

  return (
    <div className="space-y-6 w-full max-w-7xl mx-auto pb-12">
      {toastMsg && (
        <div className="fixed top-20 right-6 z-50 animate-fade-in max-w-md shadow-lg rounded-2xl overflow-hidden">
          <Alert variant={toastMsg.type} title="Keputusan Evaluasi DPA">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span>{toastMsg.message}</span>
              <button
                type="button"
                onClick={() => setToastMsg(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <CloseIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </Alert>
        </div>
      )}

      <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-heading font-extrabold text-[#23364A] tracking-tight">
                Evaluasi &amp; Pengesahan KRS Mahasiswa
              </h1>
              <Badge variant={isPeriodeClosed ? 'danger' : isPeriodeBelumDibuka ? 'neutral' : 'primary'} size="xs">
                {isPeriodeClosed ? (
                  <>
                    <LockIcon className="w-3 h-3 shrink-0" />
                    <span>Masa KPRS Berakhir &bull; Validasi Dikunci</span>
                  </>
                ) : isPeriodeBelumDibuka ? (
                  <>
                    <ClockIcon className="w-3 h-3 shrink-0" />
                    <span>Pra-KRS &bull; Pengisian Dibuka {periode.tanggalMulai}</span>
                  </>
                ) : (
                  <>
                    <CalendarIcon className="w-3 h-3 shrink-0" />
                    <span>
                      KRS ({periode.tanggalMulai} s/d {periode.tanggalSelesaiKrs}) &bull; KPRS ({periode.tanggalMulaiKprs} s/d {periode.tanggalSelesai})
                    </span>
                  </>
                )}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
              <span>
                <strong className="text-[#0878C9]">{counts.pending}</strong> Perlu Validasi
              </span>
              <span className="text-slate-300">&bull;</span>
              <span>
                <strong className={counts.kprsPerm > 0 ? 'text-[#0878C9]' : 'text-[#23364A]'}>
                  {counts.kprsPerm}
                </strong>{' '}
                Izin KPRS
              </span>
              <span className="text-slate-300">&bull;</span>
              <span>
                <strong className={counts.escalated > 0 ? 'text-rose-600' : 'text-[#23364A]'}>
                  {counts.escalated}
                </strong>{' '}
                Diambil Alih Kaprodi
              </span>
              <span className="text-slate-300">&bull;</span>
              <span>
                <strong className="text-[#178b7b]">{counts.sah}</strong> KRS Sudah Sah
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pt-1">
          <div className="flex items-center gap-6 border-b border-slate-200 w-full lg:w-auto overflow-x-auto">
            {[
              { id: 'MENUNGGU_DPA', label: 'Perlu Validasi', count: counts.pending, primary: true },
              { id: 'IZIN_KPRS', label: 'Izin KPRS', count: counts.kprsPerm, primary: counts.kprsPerm > 0 },
              { id: 'REVISI_DPA', label: 'Dalam Revisi', count: counts.revision },
              { id: 'KRS_SAH', label: 'Sudah Sah', count: counts.sah, success: true },
              { id: 'ALL', label: 'Semua Anak Wali', count: counts.all },
            ].map((tab) => {
              const isActive = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`pb-2.5 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'border-[#0878C9] text-[#0878C9]'
                      : 'border-transparent text-slate-500 hover:text-[#23364A]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${
                      tab.success
                        ? 'bg-[#DDF7F0] text-[#178b7b]'
                        : isActive || tab.primary
                        ? 'bg-blue-50 text-[#0878C9]'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-64 shrink-0">
            <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nama atau NIM..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0878C9]"
            />
          </div>
        </div>
      </div>

      {isPeriodeClosed && (
        <div className="bg-white rounded-2xl border border-slate-200/90 border-l-4 border-l-rose-600 p-4 sm:p-5 shadow-2xs flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <LockIcon className="w-4 h-4" />
          </div>
          <div className="text-xs space-y-0.5">
            <h2 className="font-heading font-bold text-[#23364A] text-sm">
              Masa KRS &amp; KPRS Berakhir &mdash; Validasi Dosen Wali Dikunci
            </h2>
            <p className="text-slate-600 leading-relaxed">
              Karena masa KRS &amp; KPRS telah berakhir, Dosen Wali tidak dapat lagi menyetujui maupun meminta revisi KRS anak bimbingan. Pengesahan susulan diambil alih oleh <strong className="text-rose-700">Kaprodi</strong>.
            </p>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {filteredList.length === 0 ? (
          <div className="py-14 text-center bg-white rounded-2xl border border-dashed border-slate-300 p-8 space-y-2">
            <CheckCircleIcon className="w-10 h-10 text-[#20B5A0] mx-auto" />
            <div className="font-bold text-[#23364A] text-sm">
              Tidak Ada Antrean pada Kategori Ini
            </div>
            <p className="text-xs text-slate-500">
              Seluruh pengajuan KRS anak wali pada status ini telah ditindaklanjuti.
            </p>
          </div>
        ) : (
          filteredList.map((student) => {
            const totalSks = student.totalSks ?? (student.selectedClasses || []).reduce((s, m) => s + m.sks, 0);
            const courseCount = (student.selectedClasses || []).length;
            const isWaiting = student.statusKrs === 'MENUNGGU_DPA';
            const isRequestingKprs =
              student.statusKrs === 'KRS_SAH' && student.kprsIzinStatus === 'MENUNGGU_IZIN';
            const canValidateNow = !isPeriodeClosed && !isPeriodeBelumDibuka && (isWaiting || isRequestingKprs);
            const statusProps = getStatusBadgeProps(student.statusKrs);

            const contextNote = isRequestingKprs
              ? `Permohonan izin KPRS: ${student.kprsIzinAlasan || 'Meminta izin perubahan MK di masa KPRS.'}`
              : isWaiting
              ? student.alasanBimbingan || 'Pengajuan perwalian rencana studi memerlukan evaluasi DPA.'
              : student.statusKrs === 'REVISI_DPA'
              ? `Catatan revisi: ${student.catatanRevisi || 'Menunggu perbaikan mata kuliah oleh mahasiswa.'}`
              : student.statusKrs === 'ESKALASI_KAPRODI'
              ? `${student.alasanEscalation || 'Hak validasi diambil alih oleh Kaprodi pasca berakhirnya masa KPRS.'}`
              : student.statusKrs === 'KRS_SAH'
              ? `Disahkan melalui ${student.jalurPengesahan || 'Dosen Wali'}${student.waktuSah ? ` • ${student.waktuSah}` : ''}.`
              : 'Mahasiswa belum mengajukan draft KRS.';

            return (
              <div
                key={student.id}
                onClick={() => handleOpenEval(student)}
                className="group bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:border-[#0878C9]/40 transition-all cursor-pointer"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-heading font-extrabold text-base text-[#23364A] group-hover:text-[#0878C9] transition-colors">
                        {student.nama}
                      </h2>
                      <Badge variant={statusProps.variant} size="xs">
                        {statusProps.label}
                      </Badge>
                      {isRequestingKprs && (
                        <Badge variant="warning" size="xs">
                          Minta Izin KPRS
                        </Badge>
                      )}
                      {student.waktuPengajuan && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono text-slate-600 bg-slate-100 border border-slate-200/70">
                          <ClockIcon className="w-3 h-3 shrink-0 text-slate-400" />
                          <span>Diajukan: {student.waktuPengajuan}</span>
                        </span>
                      )}
                      {student.bookedSlot && (
                        <Badge variant="success" size="xs">
                          <CalendarIcon className="w-3 h-3 shrink-0" />
                          <span>Bimbingan: {student.bookedSlot}</span>
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#0878C9]">{student.nim}</span>
                      <span className="text-slate-300">&bull;</span>
                      <span>Semester {student.semester}</span>
                      <span className="text-slate-300">&bull;</span>
                      <span>
                        IPK <strong className="text-[#23364A]">{student.ipk.toFixed(2)}</strong>
                      </span>
                      <span className="text-slate-300">&bull;</span>
                      <span>
                        <strong className="text-[#23364A]">{courseCount}</strong> Mata Kuliah Diajukan
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 pt-0.5 line-clamp-1">{contextNote}</p>
                  </div>

                  <div className="flex items-center justify-between lg:justify-end gap-5 lg:border-l lg:border-slate-100 lg:pl-6 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                    <div className="text-left lg:text-right">
                      <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider block">
                        Beban Diambil
                      </span>
                      <span className="text-lg font-heading font-extrabold text-[#23364A]">
                        {totalSks}{' '}
                        <span className="text-xs font-normal text-slate-500">/ {student.sksMaks} SKS</span>
                      </span>
                    </div>

                    <Button
                      variant={canValidateNow ? 'primary' : 'outline'}
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenEval(student);
                      }}
                    >
                      {canValidateNow ? (
                        <>
                          <ClipboardCheckIcon className="w-4 h-4" />
                          <span>{isRequestingKprs ? 'Putuskan Izin KPRS' : 'Evaluasi & Putuskan'}</span>
                        </>
                      ) : (
                        <>
                          <span>Lihat Detail</span>
                          <ChevronRightIcon className="w-3.5 h-3.5" />
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <Drawer isOpen={Boolean(selectedStudent)} onClose={handleCloseDrawer} maxWidth="max-w-xl">
        {selectedStudent && (
          <div className="flex flex-col flex-1 min-h-0">
            <DrawerHeader
              title={`Evaluasi KRS: ${selectedStudent.nama}`}
              subtitle={`${selectedStudent.nim} • Sem ${selectedStudent.semester} • IPK ${selectedStudent.ipk.toFixed(2)} (Maks ${selectedStudent.sksMaks} SKS)`}
              icon={<BookOpenIcon className="w-5 h-5 text-[#0878C9]" />}
              onClose={handleCloseDrawer}
            />

            <DrawerBody className="p-6 space-y-5">
              {isPeriodeClosed && selectedStudent.statusKrs !== 'KRS_SAH' && (
                <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 text-xs text-rose-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <LockIcon className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>Hak Validasi DPA Berakhir</span>
                  </div>
                  <p className="leading-relaxed">
                    Masa KRS &amp; KPRS telah ditutup sehingga Dosen Wali tidak dapat lagi memvalidasi berkas ini. Pengesahan harus diajukan ke <strong>Kaprodi</strong> agar mahasiswa dapat melakukan absensi kelas.
                  </p>
                </div>
              )}

              {selectedStudent.statusKrs === 'MENUNGGU_DPA' && selectedStudent.alasanBimbingan && (
                <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/80 text-xs text-[#23364A] space-y-1">
                  <div className="font-bold text-[#0878C9] flex items-center gap-1.5">
                    <AlertTriangleIcon className="w-4 h-4 shrink-0" />
                    <span>Alasan Memerlukan Evaluasi DPA</span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">{selectedStudent.alasanBimbingan}</p>
                </div>
              )}

              {selectedStudent.statusKrs === 'REVISI_DPA' && selectedStudent.catatanRevisi && (
                <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 text-xs text-rose-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangleIcon className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>Catatan Revisi Terkirim ke Mahasiswa</span>
                  </div>
                  <p className="leading-relaxed">{selectedStudent.catatanRevisi}</p>
                </div>
              )}

              {selectedStudent.statusKrs === 'ESKALASI_KAPRODI' && (
                <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 text-xs text-rose-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangleIcon className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>Hak Validasi Diambil Alih Kaprodi</span>
                  </div>
                  <p className="leading-relaxed">
                    {selectedStudent.alasanEscalation || 'Berkas menunggu pengesahan langsung dari Kaprodi.'}
                  </p>
                </div>
              )}

              {selectedStudent.statusKrs === 'KRS_SAH' && (
                <div className="p-3.5 rounded-xl bg-[#DDF7F0]/60 border border-[#20B5A0]/30 text-xs text-[#178b7b] space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <CheckCircleIcon className="w-4 h-4 shrink-0" />
                    <span>Dokumen KRS Sah Diterbitkan (Diizinkan Absensi &amp; Masuk Kelas)</span>
                  </div>
                  <p className="text-[#23364A]">
                    No. Dokumen: <strong className="font-mono">{selectedStudent.krsNumber || '-'}</strong> &bull; {selectedStudent.jalurPengesahan}
                  </p>
                </div>
              )}

              {selectedStudent.statusKrs === 'KRS_SAH' &&
                selectedStudent.kprsIzinStatus === 'MENUNGGU_IZIN' &&
                !isPeriodeClosed &&
                !isPeriodeBelumDibuka && (
                  <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-[#23364A] space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-bold text-amber-900 flex items-center gap-1.5">
                        <AlertTriangleIcon className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Permohonan Izin Perubahan KPRS</span>
                      </span>
                      {selectedStudent.kprsIzinWaktu && (
                        <span className="text-[11px] font-mono text-amber-800">
                          {selectedStudent.kprsIzinWaktu}
                        </span>
                      )}
                    </div>
                    <p className="bg-white px-3 py-2 rounded-lg border border-amber-200/80 text-slate-700">
                      <strong>Alasan Mahasiswa:</strong> &ldquo;{selectedStudent.kprsIzinAlasan}&rdquo;
                    </p>
                    {kprsDecisionError && <Alert variant="danger">{kprsDecisionError}</Alert>}
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Catatan Keputusan Izin KPRS (Wajib bila menolak)
                      </label>
                      <textarea
                        rows={2}
                        value={kprsDecisionNote}
                        onChange={(e) => {
                          setKprsDecisionNote(e.target.value);
                          if (kprsDecisionError) setKprsDecisionError('');
                        }}
                        placeholder="Contoh: Disetujui untuk penukaran kelas MK pilihan."
                        className="w-full px-3 py-2 text-xs rounded-xl border border-amber-300 bg-white focus:outline-hidden"
                      />
                    </div>
                  </div>
                )}

              {selectedStudent.kprsIzinStatus === 'DIIZINKAN' && (
                <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 text-xs text-[#23364A] space-y-1">
                  <div className="font-bold text-[#0878C9]">Izin Perubahan KPRS Sudah Diberikan</div>
                  <p className="text-slate-600">
                    {selectedStudent.kprsIzinCatatan || 'Mahasiswa telah diizinkan mengubah MK pada masa KPRS.'}
                  </p>
                </div>
              )}

              <StudentIpsHistoryPanel key={selectedStudent.id} student={selectedStudent} hideRunningCourses />

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#23364A] uppercase tracking-wider">
                    Rencana Studi Semester {selectedStudent.semester} ({(selectedStudent.selectedClasses || []).length} MK)
                  </span>
                  {isRevisionMode ? (
                    <span className="text-[11px] text-rose-600 font-semibold">
                      Centang MK yang perlu diperbaiki
                    </span>
                  ) : (
                    <span className="font-mono font-bold text-[#0878C9]">
                      {(selectedStudent.selectedClasses || []).reduce((s, m) => s + m.sks, 0)} / {selectedStudent.sksMaks} SKS Diajukan
                    </span>
                  )}
                </div>

                {(selectedStudent.selectedClasses || []).length === 0 ? (
                  <div className="p-5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-500 text-center">
                    Mahasiswa belum memilih mata kuliah pada draft KRS.
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 text-xs">
                    {selectedStudent.selectedClasses.map((mk) => {
                      const isFlagged = flaggedCourses.includes(mk.kode);
                      const isSavedRevisionFlag =
                        !isRevisionMode &&
                        selectedStudent.statusKrs === 'REVISI_DPA' &&
                        (selectedStudent.revisiCourses || []).includes(mk.kode);

                      return (
                        <div
                          key={mk.id || mk.kode}
                          onClick={() => isRevisionMode && toggleFlagCourse(mk.kode)}
                          className={`p-3 flex items-center justify-between gap-3 transition-colors ${
                            isRevisionMode ? 'cursor-pointer hover:bg-rose-50/40' : ''
                          } ${isFlagged || isSavedRevisionFlag ? 'bg-rose-50/60' : 'bg-white'}`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {isRevisionMode && (
                              <input
                                type="checkbox"
                                checked={isFlagged}
                                onClick={(e) => e.stopPropagation()}
                                onChange={() => toggleFlagCourse(mk.kode)}
                                className="rounded border-rose-300 text-rose-600 cursor-pointer shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-[#23364A]">
                                  {mk.kode} &bull; {mk.nama}
                                </span>
                                {isSavedRevisionFlag && (
                                  <Badge variant="danger" size="xs">Ditandai Revisi</Badge>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                Kelas {mk.kelas} (Sem {mk.semester}) &bull; {mk.hari}, {mk.jam} &bull; {mk.pjmk}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono font-bold text-[#23364A] bg-slate-100 px-2 py-0.5 rounded shrink-0">
                            {mk.sks} SKS
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {isRevisionMode && !isPeriodeClosed && (
                <form
                  id="revisionForm"
                  onSubmit={handleSubmitRevision}
                  className="space-y-3 p-4 rounded-xl bg-rose-50/50 border border-rose-200"
                >
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-rose-900">
                      Pemberian Catatan Revisi KRS *
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsRevisionMode(false)}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Batal Mode Revisi
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Kurangi 1 mata kuliah pilihan agar beban SKS ideal.',
                      'Batalkan mata kuliah lintas semester terlebih dahulu.',
                      'Silakan daftar jadwal bimbingan perwalian sebelum pengesahan.',
                    ].map((tpl) => (
                      <button
                        key={tpl}
                        type="button"
                        onClick={() => {
                          setRevisionNote(tpl);
                          setRevisionError('');
                        }}
                        className="text-[10px] px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-800 hover:bg-rose-100/60 cursor-pointer transition-colors text-left"
                      >
                        + {tpl}
                      </button>
                    ))}
                  </div>

                  {revisionError && <Alert variant="danger">{revisionError}</Alert>}

                  <textarea
                    rows={3}
                    value={revisionNote}
                    onChange={(e) => {
                      setRevisionNote(e.target.value);
                      if (revisionError) setRevisionError('');
                    }}
                    placeholder="Tuliskan arahan perbaikan pemilihan mata kuliah untuk mahasiswa..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-rose-300 bg-white focus:outline-none focus:border-rose-500"
                  />
                </form>
              )}
            </DrawerBody>

            <DrawerFooter className="justify-between gap-2.5 bg-[#F8FAFC] border-t border-slate-200">
              <Button type="button" variant="outline" size="sm" onClick={handleCloseDrawer}>
                Tutup
              </Button>

              {selectedStudent.statusKrs === 'KRS_SAH' &&
                selectedStudent.kprsIzinStatus === 'MENUNGGU_IZIN' &&
                !isPeriodeClosed &&
                !isPeriodeBelumDibuka && (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      disabled={busy}
                      onClick={() => handleDecideKprsPermission(false)}
                    >
                      Tolak Izin KPRS
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      isLoading={busy}
                      onClick={() => handleDecideKprsPermission(true)}
                    >
                      <CheckCircleIcon className="w-4 h-4" />
                      <span>Izinkan KPRS</span>
                    </Button>
                  </div>
                )}

              {selectedStudent.statusKrs === 'MENUNGGU_DPA' && !isPeriodeClosed && !isPeriodeBelumDibuka && (
                <div className="flex items-center gap-2">
                  {!isRevisionMode ? (
                    <>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        disabled={busy}
                        onClick={() => setIsRevisionMode(true)}
                      >
                        Minta Revisi
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        isLoading={busy}
                        onClick={handleApproveKrs}
                      >
                        <CheckCircleIcon className="w-4 h-4" />
                        <span>Setujui &amp; Sahkan KRS</span>
                      </Button>
                    </>
                  ) : (
                    <button
                      type="submit"
                      form="revisionForm"
                      disabled={busy}
                      className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold h-8 px-3.5 rounded-md bg-rose-600 text-white hover:bg-rose-700 transition-colors cursor-pointer shadow-xs"
                    >
                      {busy ? 'Mengirim...' : 'Kirim Catatan Revisi ke Mahasiswa'}
                    </button>
                  )}
                </div>
              )}

              {selectedStudent.statusKrs !== 'KRS_SAH' && isPeriodeClosed && (
                <span className="text-[11px] font-semibold text-rose-600">
                  Masa KPRS ditutup &bull; Pengesahan di Kaprodi
                </span>
              )}
            </DrawerFooter>
          </div>
        )}
      </Drawer>
    </div>
  );
}
