import React, { useState, useEffect, useCallback } from 'react';
import { Button, Badge } from '../../components/ui';
import {
  BookOpenIcon,
  DocumentTextIcon,
  CheckIcon,
  CheckCircleIcon,
  ClockIcon,
  AlertTriangleIcon,
  UsersIcon,
  CalendarIcon,
  ArrowRightIcon,
  ChevronRightIcon,
  LockIcon,
  InboxIcon,
  EditIcon,
} from '../../assets/icon/IconSvg';
import { krsApi } from '../../service/krsApi';
import KprsPermissionModal from '../../components/mahasiswa/KprsPermissionModal';
import {
  mapDraftToStudentView,
  mapPeriodFromApi,
  evaluateDpaReviewNotes,
} from '../../utils/academicHelpers';

export default function MahasiswaDashboard() {
  const [loading, setLoading] = useState(true);
  const [periode, setPeriode] = useState(null);
  const [student, setStudent] = useState(null);
  const [schedules, setSchedules] = useState([]);
  const [offeredCount, setOfferedCount] = useState(0);
  const [submittingBypass, setSubmittingBypass] = useState(false);
  const [isKprsPermModalOpen, setIsKprsPermModalOpen] = useState(false);
  const [kprsPermReason, setKprsPermReason] = useState('');
  const [kprsPermError, setKprsPermError] = useState('');
  const [submittingKprsPerm, setSubmittingKprsPerm] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [draft, offerings, bimSchedules] = await Promise.all([
        krsApi.getDraft(),
        krsApi.getOfferings(),
        krsApi.getBimbinganSchedules(),
      ]);
      setStudent(mapDraftToStudentView(draft));
      setPeriode(mapPeriodFromApi(draft?.periode));
      setOfferedCount(Array.isArray(offerings) ? offerings.length : 0);
      setSchedules(Array.isArray(bimSchedules) ? bimSchedules : []);
    } catch {
      // Handled gracefully by AuthGuard / layout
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

  const navigate = (path) => {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  if (loading || !student || !periode) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 rounded-2xl bg-slate-200/80" />
        <div className="h-36 rounded-2xl bg-slate-200/70" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="h-28 rounded-2xl bg-slate-200/70" />
          <div className="h-28 rounded-2xl bg-slate-200/70" />
          <div className="h-28 rounded-2xl bg-slate-200/70" />
          <div className="h-28 rounded-2xl bg-slate-200/70" />
        </div>
      </div>
    );
  }

  const selected = student.selectedClasses || [];
  const totalSks = selected.reduce((sum, m) => sum + m.sks, 0);
  const activeWaiters = (student.waitingList || []).filter((w) => w.status === 'MENUNGGU_KUOTA');
  const autoEnrolledWaiters = (student.waitingList || []).filter((w) => w.status === 'TERDAFTAR_OTOMATIS');
  const dpaNotes = evaluateDpaReviewNotes(student);
  const isPeriodeBelumDibuka = periode.status === 'BELUM_DIBUKA';
  const isPeriodeClosed = periode.status === 'DITUTUP';
  const showLecturer = periode.fase === 'KPRS' || periode.status === 'DITUTUP';
  const isKrsSah = student.statusKrs === 'KRS_SAH';
  const isRevisiKprs = Boolean(student.krsNumber) && periode.fase === 'KPRS';
  const canRevisiKprs = isKrsSah && periode.status === 'AKTIF' && periode.fase === 'KPRS';
  const hasKprsPermission = canRevisiKprs && student.kprsIzinStatus === 'DIIZINKAN';
  const isKprsPermPending = canRevisiKprs && student.kprsIzinStatus === 'MENUNGGU_IZIN';
  const canUseBimbingan =
    (!isKrsSah || student.kprsIzinStatus === 'MENUNGGU_IZIN' || student.kprsIzinStatus === 'DIIZINKAN') &&
    !isPeriodeBelumDibuka &&
    !isPeriodeClosed &&
    student.statusKrs !== 'ESKALASI_KAPRODI';

  const initials = (student.nama || 'MH')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  const currentStepIdx =
    student.statusKrs === 'KRS_SAH'
      ? 4
      : student.statusKrs === 'MENUNGGU_DPA' ||
        student.statusKrs === 'ESKALASI_KAPRODI' ||
        student.statusKrs === 'REVISI_DPA'
      ? 3
      : selected.length > 0
      ? 2
      : 1;

  const steps = [
    { num: 1, label: 'Jadwal & Kuota Siap', desc: 'Tersinkronisasi SIAKAD' },
    { num: 2, label: 'Pilih & Validasi MK', desc: 'Prasyarat, SKS & Jadwal' },
    {
      num: 3,
      label: isRevisiKprs && !isPeriodeClosed ? 'Izin & Validasi KPRS' : 'Perwalian & Validasi',
      desc: isPeriodeClosed
        ? 'Validasi Kaprodi (Susulan)'
        : isRevisiKprs
        ? 'Wajib Izin DPA Sebelum KPRS'
        : 'Wajib Perwalian DPA',
    },
    { num: 4, label: 'Dokumen KRS Sah', desc: 'Diizinkan Absensi & Kelas' },
  ];

  const statusDisplayMap = {
    DRAFT: { label: 'Draft Pengisian KRS', tableLabel: 'Draft', badge: 'primary' },
    MENUNGGU_DPA: { label: 'Menunggu Validasi DPA', tableLabel: 'Menunggu DPA', badge: 'primary' },
    REVISI_DPA: { label: 'Perlu Revisi DPA', tableLabel: 'Revisi DPA', badge: 'danger' },
    ESKALASI_KAPRODI: { label: 'Menunggu Validasi Kaprodi', tableLabel: 'Alih Kaprodi', badge: 'danger' },
    KRS_SAH: { label: 'KRS Sah • Bisa Absensi', tableLabel: 'KRS Sah', badge: 'success' },
  };
  const statusInfo = statusDisplayMap[student.statusKrs] || statusDisplayMap.DRAFT;

  const handleRequestKaprodi = async () => {
    setSubmittingBypass(true);
    try {
      await krsApi.requestKaprodiBypass(
        'Permohonan validasi susulan oleh mahasiswa karena masa KRS & KPRS berakhir sebelum KRS disahkan'
      );
      await loadData();
    } finally {
      setSubmittingBypass(false);
    }
  };

  const handleSubmitKprsPerm = async (e) => {
    if (e) e.preventDefault();
    if (!kprsPermReason.trim()) {
      setKprsPermError('Tuliskan alasan permohonan perubahan KPRS agar DPA dapat mempertimbangkan.');
      return;
    }
    setKprsPermError('');
    setSubmittingKprsPerm(true);
    try {
      await krsApi.requestKprsPermission(kprsPermReason.trim());
      setIsKprsPermModalOpen(false);
      await loadData();
    } catch (err) {
      setKprsPermError(err.message || 'Gagal mengajukan izin KPRS');
    } finally {
      setSubmittingKprsPerm(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. HERO STATUS BANNER */}
      <div className="bg-[#0878C9] rounded-2xl p-6 text-white shadow-xs relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-white/15 border border-white/25 text-white flex items-center justify-center font-heading font-extrabold text-lg shrink-0 mt-0.5">
              {initials}
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/15 text-white border border-white/20">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isPeriodeBelumDibuka
                        ? 'bg-white'
                        : !isPeriodeClosed
                        ? 'bg-[#20B5A0] animate-pulse'
                        : 'bg-rose-400'
                    }`}
                  />
                  Periode {periode.semester} (
                  {isPeriodeBelumDibuka
                    ? 'Pra-KRS • Jadwal Siap'
                    : !isPeriodeClosed
                    ? periode.fase === 'KPRS'
                      ? 'Masa KPRS Dibuka'
                      : 'Masa KRS Dibuka'
                    : 'Masa KPRS Berakhir'}
                  )
                </span>
                <span className="text-white/40 text-xs">&bull;</span>
                <span className="text-xs font-mono text-white/90 font-semibold">
                  NIM {student.nim}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-white tracking-tight">
                Halo, {student.nama}
              </h1>

              <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                {student.prodi} (Semester {student.semester} &bull; Angkatan {student.angkatan}) &bull; Dosen Wali:{' '}
                <strong className="text-white font-semibold">{student.dpa}</strong>
              </p>

              <p className="text-[11px] font-mono text-white/80">
                {isPeriodeBelumDibuka
                  ? `Matkul Sudah Dijadwalkan (${offeredCount} MK) • Pengisian KRS Dibuka Mulai: ${periode.tanggalMulai}`
                  : !isPeriodeClosed
                  ? `Jadwal Serentak Prodi — KRS: ${periode.tanggalMulai} s/d ${periode.tanggalSelesaiKrs} • KPRS & Tutup: ${periode.tanggalMulaiKprs} s/d ${periode.tanggalSelesai}`
                  : `Masa KPRS Ditutup Serentak (${periode.tanggalSelesai}) • Hak Validasi Diambil Alih Kaprodi`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start lg:self-auto">
            {canUseBimbingan && (
              <button
                type="button"
                onClick={() => navigate('/mahasiswa/bimbingan')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/25 transition-colors cursor-pointer"
              >
                <CalendarIcon className="w-4 h-4 shrink-0" />
                <span>Bimbingan DPA ({schedules.length})</span>
              </button>
            )}

            {isKrsSah ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/mahasiswa/dokumen-krs')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-white hover:bg-blue-50 text-[#0878C9] shadow-2xs transition-colors cursor-pointer"
                >
                  <DocumentTextIcon className="w-4 h-4 shrink-0" />
                  <span>Unduh / Cetak KRS Sah</span>
                </button>
                {canRevisiKprs && (
                  hasKprsPermission ? (
                    <button
                      type="button"
                      onClick={() => navigate('/mahasiswa/krs')}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 text-white border border-white/30 transition-colors cursor-pointer"
                    >
                      <EditIcon className="w-4 h-4 shrink-0" />
                      <span>Revisi KPRS (Diizinkan)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isKprsPermPending}
                      onClick={() => {
                        setKprsPermReason('');
                        setKprsPermError('');
                        setIsKprsPermModalOpen(true);
                      }}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 text-white border border-white/30 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <EditIcon className="w-4 h-4 shrink-0" />
                      <span>
                        {isKprsPermPending
                          ? 'Menunggu Izin KPRS'
                          : student.kprsIzinStatus === 'DITOLAK'
                          ? 'Ajukan Ulang Izin KPRS'
                          : 'Ajukan Izin KPRS'}
                      </span>
                    </button>
                  )
                )}
              </>
            ) : !isPeriodeClosed && student.statusKrs === 'REVISI_DPA' ? (
              <button
                type="button"
                onClick={() => navigate('/mahasiswa/krs')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-2xs transition-colors cursor-pointer"
              >
                <AlertTriangleIcon className="w-4 h-4 shrink-0" />
                <span>Perbaiki KRS Sekarang</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/mahasiswa/krs')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-white hover:bg-blue-50 text-[#0878C9] shadow-2xs transition-colors cursor-pointer"
              >
                <BookOpenIcon className="w-4 h-4 shrink-0" />
                <span>
                  {isPeriodeBelumDibuka
                    ? `Tinjau Matkul (${offeredCount} MK)`
                    : isPeriodeClosed
                    ? 'Lihat Rencana Studi'
                    : 'Pengisian & KPRS Online'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. GOAL-GRADIENT STEPPER */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#0878C9]">
              Progres Rencana Studi Anda
            </span>
            <h2 className="font-heading font-bold text-base text-[#23364A] mt-0.5">
              Tahapan Pengisian hingga Pengesahan KRS
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">
              Akses Kelas:{' '}
              <strong className={student.statusKrs === 'KRS_SAH' ? 'text-[#178b7b]' : 'text-slate-700'}>
                {student.statusKrs === 'KRS_SAH' ? 'Diizinkan Absensi' : 'Belum Bisa Absensi'}
              </strong>
            </span>
            <Badge variant={statusInfo.badge} size="sm">
              {statusInfo.label}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {steps.map((st) => {
            const done = currentStepIdx > st.num || (st.num === 4 && currentStepIdx === 4);
            const active = currentStepIdx === st.num && st.num !== 4;
            const isStepUrgent =
              active &&
              st.num === 3 &&
              (student.statusKrs === 'REVISI_DPA' ||
                student.statusKrs === 'ESKALASI_KAPRODI' ||
                (isPeriodeClosed && student.statusKrs !== 'KRS_SAH'));

            return (
              <div
                key={st.num}
                className={`p-3.5 rounded-xl border transition-all flex items-start gap-3 ${
                  done
                    ? 'bg-[#DDF7F0]/55 border-[#20B5A0]/40'
                    : isStepUrgent
                    ? 'bg-rose-50/70 border-rose-200 ring-2 ring-rose-500/10'
                    : active
                    ? 'bg-blue-50/70 border-[#0878C9]/35 ring-2 ring-[#0878C9]/10'
                    : 'bg-[#F8FAFC] border-slate-200/80'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                    done
                      ? 'bg-[#20B5A0] text-white'
                      : isStepUrgent
                      ? 'bg-rose-600 text-white'
                      : active
                      ? 'bg-[#0878C9] text-white'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {done ? <CheckIcon className="w-4 h-4" /> : st.num}
                </div>
                <div>
                  <div className="font-bold text-xs text-[#23364A]">{st.label}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{st.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. KONTEKSTUAL ALERTS */}
      {isPeriodeBelumDibuka && (
        <div className="bg-white rounded-2xl border border-slate-200/90 border-l-4 border-l-[#0878C9] p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0878C9] flex items-center justify-center shrink-0">
              <ClockIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-[#23364A] text-sm">
                Jadwal Mata Kuliah Sudah Ditetapkan ({offeredCount} MK) &mdash; Belum Masuk Masa KRS
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Kaprodi telah menetapkan mata kuliah, dosen pengampu, ruang, dan kuota kelas. Anda dapat meninjau jadwalnya terlebih dahulu sebelum pengisian checklist KRS dibuka pada <strong className="text-[#0878C9]">{periode.tanggalMulai}</strong>.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0 font-bold text-[#0878C9] border-slate-200 hover:bg-blue-50 self-start sm:self-auto"
            onClick={() => navigate('/mahasiswa/krs')}
          >
            <span>Lihat Daftar Matkul</span>
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </Button>
        </div>
      )}

      {isPeriodeClosed && student.statusKrs !== 'KRS_SAH' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 border-l-4 border-l-rose-600 p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <LockIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-[#23364A] text-sm">
                Masa KRS &amp; KPRS Berakhir &mdash; Belum Dapat Melakukan Absensi / Masuk Kelas
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {student.statusKrs === 'ESKALASI_KAPRODI'
                  ? 'Permohonan pengesahan Anda telah diteruskan kepada Kaprodi. Anda belum diizinkan melakukan absensi kelas hingga KRS disahkan oleh Kaprodi.'
                  : 'Karena masa KRS & KPRS berakhir sebelum KRS divalidasi oleh Dosen Wali, hak validasi Dosen Wali ditutup. Silakan ajukan permohonan validasi langsung ke Kaprodi agar dapat mengikuti perkuliahan dan absensi.'}
              </p>
            </div>
          </div>
          {student.statusKrs !== 'ESKALASI_KAPRODI' && selected.length > 0 && (
            <button
              type="button"
              disabled={submittingBypass}
              onClick={handleRequestKaprodi}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors shrink-0 self-start sm:self-auto cursor-pointer disabled:opacity-60"
            >
              <span>{submittingBypass ? 'Mengirim...' : 'Minta Validasi ke Kaprodi'}</span>
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {!isPeriodeClosed && !isPeriodeBelumDibuka && student.statusKrs === 'MENUNGGU_DPA' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 border-l-4 border-l-[#0878C9] p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0878C9] flex items-center justify-center shrink-0">
              <ClockIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-[#23364A] text-sm">
                Menunggu Validasi Dosen Wali &mdash; Daftar MK Masih Bisa Diubah
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Selagi KRS belum divalidasi oleh <strong>{student.dpa}</strong>, Anda masih dapat menambah atau menghapus mata kuliah di halaman pengisian KRS. Selesaikan perwalian sebelum {periode.tanggalSelesai} agar diizinkan absensi kelas.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0 font-bold text-[#0878C9] border-slate-200 hover:bg-blue-50 self-start sm:self-auto"
            onClick={() => navigate('/mahasiswa/krs')}
          >
            <span>Ubah / Kelola KRS</span>
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </Button>
        </div>
      )}

      {!isPeriodeClosed && !isPeriodeBelumDibuka && student.statusKrs === 'REVISI_DPA' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 border-l-4 border-l-rose-600 p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangleIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-[#23364A] text-sm">
                Dosen Wali Meminta Revisi Rencana Studi
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{student.catatanRevisi}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/mahasiswa/krs')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <span>Perbaiki Pilihan MK</span>
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {autoEnrolledWaiters.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/90 border-l-4 border-l-[#20B5A0] p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#DDF7F0] text-[#178b7b] flex items-center justify-center shrink-0">
              <CheckCircleIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-[#23364A] text-sm">
                Pendaftaran Otomatis Antrean Kuota Berhasil
              </h3>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                Kaprodi telah mengesahkan pembukaan kelas baru untuk{' '}
                <strong className="text-[#23364A]">
                  {autoEnrolledWaiters[0].kode} - {autoEnrolledWaiters[0].nama}
                </strong>
                . Sistem otomatis memasukkan Anda ke{' '}
                <strong className="text-[#178b7b]">Kelas {autoEnrolledWaiters[0].assignedClass}</strong>.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0 font-bold text-[#178b7b] border-slate-200 hover:bg-[#DDF7F0]/50 self-start sm:self-auto"
            onClick={() => navigate('/mahasiswa/krs')}
          >
            <span>Cek KRS Saya</span>
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </Button>
        </div>
      )}

      {/* 4. STAT METRIC CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Beban SKS Terpilih
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#0878C9] flex items-center justify-center shrink-0">
              <BookOpenIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-extrabold text-[#23364A]">
            {totalSks} <span className="text-sm font-normal text-slate-400">/ {student.sksMaks} SKS</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {dpaNotes.reasons.length === 0 ? 'Beban Normal • Wajib Perwalian DPA' : 'Evaluasi Khusus & Wajib DPA'}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Acuan IPK &amp; Lulus
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#DDF7F0] text-[#178b7b] flex items-center justify-center shrink-0">
              <CheckCircleIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-extrabold text-[#23364A]">
            {student.ipk.toFixed(2)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            IPS Lalu: <strong className="text-slate-700">{student.ipsLalu.toFixed(2)}</strong> &bull;{' '}
            {student.passedCourses.length} MK Lulus
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/mahasiswa/krs?tab=antrean')}
          className="text-left bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:border-[#0878C9]/50 hover:shadow-xs transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Antrean Kuota Kelas
            </span>
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                activeWaiters.length > 0 ? 'bg-blue-50 text-[#0878C9]' : 'bg-slate-100 text-slate-500'
              }`}
            >
              <UsersIcon className="w-4 h-4" />
            </div>
          </div>
          <div
            className={`text-2xl sm:text-3xl font-heading font-extrabold ${
              activeWaiters.length > 0 ? 'text-[#0878C9]' : 'text-[#23364A]'
            }`}
          >
            {activeWaiters.length}
          </div>
          <p className="text-xs text-slate-500 mt-1 flex items-center justify-between gap-1">
            <span>{activeWaiters.length > 0 ? 'Menunggu pembukaan kuota' : 'Tidak ada antrean aktif'}</span>
            <ChevronRightIcon className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0878C9] group-hover:translate-x-0.5 transition-all shrink-0" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/mahasiswa/bimbingan')}
          className="text-left bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:border-[#20B5A0]/60 hover:shadow-xs transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Jadwal Bimbingan DPA
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#DDF7F0] text-[#178b7b] flex items-center justify-center shrink-0">
              <CalendarIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-extrabold text-[#23364A]">
            {schedules.length} <span className="text-sm font-normal text-slate-400">Sesi Siap</span>
          </div>
          <p className="text-xs text-[#178b7b] font-medium mt-1 flex items-center justify-between gap-1">
            <span>Tersinkronisasi SIAKAD</span>
            <ChevronRightIcon className="w-3.5 h-3.5 text-[#178b7b] group-hover:translate-x-0.5 transition-transform shrink-0" />
          </p>
        </button>
      </div>

      {/* 5. TABEL RENCANA STUDI SAAT INI */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="p-5 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100">
          <div>
            <span className="text-[11px] font-bold text-[#0878C9] uppercase tracking-wider block">
              Rencana Studi Berjalan &bull; {periode.semester}
            </span>
            <h3 className="text-base sm:text-lg font-heading font-bold text-[#23364A] mt-0.5">
              Daftar Mata Kuliah di Rencana Studi Anda
            </h3>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/mahasiswa/krs')}
            className="shrink-0 font-semibold text-[#0878C9] border-slate-200 hover:bg-blue-50/50 self-start sm:self-auto"
          >
            <span>{isPeriodeClosed ? 'Lihat Detail KRS' : 'Kelola / Tambah & Batal MK'}</span>
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </Button>
        </div>

        {selected.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs space-y-3">
            <InboxIcon className="w-8 h-8 mx-auto text-slate-300" />
            <p>
              {isPeriodeBelumDibuka
                ? `Belum masuk masa pengisian KRS. Anda sudah dapat melihat ${offeredCount} mata kuliah terjadwal.`
                : 'Belum ada mata kuliah yang dipilih di rencana studi Anda.'}
            </p>
            {!isPeriodeClosed && (
              <Button variant="primary" size="sm" onClick={() => navigate('/mahasiswa/krs')}>
                {isPeriodeBelumDibuka ? 'Tinjau Daftar Mata Kuliah' : 'Mulai Pilih Mata Kuliah'}
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] text-slate-500 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200/80">
                <tr>
                  <th className="py-3.5 px-5">Mata Kuliah</th>
                  <th className="py-3.5 px-4 text-center whitespace-nowrap">Kelas &amp; SKS</th>
                  {showLecturer && <th className="py-3.5 px-4">Dosen Pengampu</th>}
                  <th className="py-3.5 px-4 whitespace-nowrap">Jadwal &amp; Ruang</th>
                  <th className="py-3.5 px-5 text-center whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selected.map((item) => (
                  <tr key={item.id || item.kode} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="font-bold text-[#23364A] text-sm">{item.nama}</div>
                      <div className="text-[11px] font-mono font-semibold text-[#0878C9] mt-0.5">
                        {item.kode}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="font-bold text-[#23364A]">Kelas {item.kelas}</div>
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">{item.sks} SKS</div>
                    </td>
                    {showLecturer && <td className="py-3.5 px-4 text-slate-600">{item.pjmk}</td>}
                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-600">
                      <div className="font-medium text-[#23364A]">
                        {item.hari}, {item.jam}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{item.ruang}</div>
                    </td>
                    <td className="py-3.5 px-5 text-center whitespace-nowrap">
                      <Badge variant={statusInfo.badge} size="xs">
                        {statusInfo.tableLabel}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-500 gap-2">
          <span>
            Total: <strong className="text-[#23364A]">{selected.length} Mata Kuliah</strong> &bull;{' '}
            <strong className="text-[#23364A]">
              {totalSks} / {student.sksMaks} SKS
            </strong>
          </span>
          <span className="text-[#0878C9] font-medium flex items-center gap-1.5">
            <ClockIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Batas Periode KRS &amp; KPRS Serentak: {periode.tanggalSelesai}</span>
          </span>
        </div>
      </div>

      <KprsPermissionModal
        isOpen={isKprsPermModalOpen}
        onClose={() => setIsKprsPermModalOpen(false)}
        reason={kprsPermReason}
        onReasonChange={(val) => {
          setKprsPermReason(val);
          if (kprsPermError) setKprsPermError('');
        }}
        onSubmit={handleSubmitKprsPerm}
        dpaName={student.dpa}
        isSubmitting={submittingKprsPerm}
        error={kprsPermError}
      />
    </div>
  );
}
