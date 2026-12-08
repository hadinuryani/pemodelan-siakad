import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Button, Badge } from '../../components/ui';
import {
  UsersIcon,
  CalendarIcon,
  ClipboardCheckIcon,
  CheckCircleIcon,
  LockIcon,
  ShieldCheckIcon,
  ChevronRightIcon,
  ArrowRightIcon,
  InboxIcon,
} from '../../assets/icon/IconSvg';
import { dosenApi } from '../../service/dosenApi';
import { krsApi } from '../../service/krsApi';
import {
  mapDosenStudentFromApi,
  mapPeriodFromApi,
  mapBimbinganFromApi,
} from '../../utils/academicHelpers';

const STATUS_PRIORITY = {
  MENUNGGU_DPA: 0,
  REVISI_DPA: 1,
  ESKALASI_KAPRODI: 2,
  DRAFT: 3,
  KRS_SAH: 4,
};

export default function DosenDashboard() {
  const [loading, setLoading] = useState(true);
  const [periode, setPeriode] = useState(null);
  const [myStudents, setMyStudents] = useState([]);
  const [schedules, setSchedules] = useState([]);

  const loadData = useCallback(async () => {
    try {
      const [periodRaw, studentsRaw, bimRaw] = await Promise.all([
        krsApi.getPeriod(),
        dosenApi.getStudents(),
        dosenApi.getBimbinganSchedules(),
      ]);
      setPeriode(mapPeriodFromApi(periodRaw));
      setMyStudents((studentsRaw || []).map(mapDosenStudentFromApi));
      setSchedules((bimRaw || []).map(mapBimbinganFromApi));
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

  const prioritizedStudents = useMemo(
    () =>
      [...myStudents].sort((a, b) => {
        const pA = STATUS_PRIORITY[a.statusKrs] ?? 9;
        const pB = STATUS_PRIORITY[b.statusKrs] ?? 9;
        if (pA !== pB) return pA - pB;
        return (a.waktuPengajuan || '').localeCompare(b.waktuPengajuan || '');
      }),
    [myStudents]
  );

  const pendingList = useMemo(
    () => prioritizedStudents.filter((r) => r.statusKrs === 'MENUNGGU_DPA'),
    [prioritizedStudents]
  );

  const kprsPermissionList = useMemo(
    () =>
      prioritizedStudents.filter(
        (r) => r.statusKrs === 'KRS_SAH' && r.kprsIzinStatus === 'MENUNGGU_IZIN'
      ),
    [prioritizedStudents]
  );

  if (loading || !periode) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 rounded-2xl bg-slate-200/80" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="h-28 rounded-2xl bg-slate-200/70" />
          <div className="h-28 rounded-2xl bg-slate-200/70" />
          <div className="h-28 rounded-2xl bg-slate-200/70" />
          <div className="h-28 rounded-2xl bg-slate-200/70" />
        </div>
      </div>
    );
  }

  const isPeriodeBelumDibuka = periode.status === 'BELUM_DIBUKA';
  const isPeriodeClosed = periode.status === 'DITUTUP';
  const escalatedCount = myStudents.filter((r) => r.statusKrs === 'ESKALASI_KAPRODI').length;
  const sahCount = myStudents.filter((r) => r.statusKrs === 'KRS_SAH').length;
  const totalBookings = schedules.reduce((sum, s) => sum + (s.terdaftar?.length || 0), 0);

  return (
    <div className="space-y-6">
      <div className="bg-[#0878C9] rounded-2xl p-6 text-white shadow-xs relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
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
                Periode KRS {periode.semester} (
                {isPeriodeBelumDibuka
                  ? 'Pra-KRS / Penjadwalan'
                  : !isPeriodeClosed
                  ? 'KRS & KPRS Dibuka'
                  : 'Masa KPRS Berakhir'}
                )
              </span>
              <span className="text-white/40 text-xs">&bull;</span>
              <span className="text-xs text-white/85 font-medium">
                {isPeriodeBelumDibuka
                  ? `Pra-KRS • Pembukaan Pengisian Mahasiswa Mulai ${periode.tanggalMulai}`
                  : !isPeriodeClosed
                  ? `KRS: ${periode.tanggalMulai} s/d ${periode.tanggalSelesaiKrs} • KPRS & Tutup: ${periode.tanggalMulaiKprs} s/d ${periode.tanggalSelesai}`
                  : 'Masa KPRS Ditutup Serentak • Validasi Diambil Alih Kaprodi'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-white tracking-tight">
              Portal Dosen Pembimbing Akademik
            </h1>
            <p className="text-xs sm:text-sm text-white/80 max-w-2xl leading-relaxed">
              Atur jadwal perwalian, tinjau riwayat IPS tiap semester, dan validasi rencana studi mahasiswa sebelum masa KRS &amp; KPRS berakhir agar mahasiswa dapat mengikuti perkuliahan &amp; absensi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => navigate('/dosen/jadwal-bimbingan')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/25 transition-colors cursor-pointer"
            >
              <CalendarIcon className="w-4 h-4 shrink-0" />
              <span>Jadwal Bimbingan ({schedules.length})</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/dosen/approval-krs')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-white hover:bg-blue-50 text-[#0878C9] shadow-2xs transition-colors cursor-pointer"
            >
              <ClipboardCheckIcon className="w-4 h-4 shrink-0" />
              <span>{isPeriodeClosed ? 'Lihat Pengajuan KRS' : `Evaluasi KRS (${pendingList.length})`}</span>
            </button>
          </div>
        </div>
      </div>

      {isPeriodeClosed ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 border-l-4 border-l-rose-600 p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <LockIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-heading font-bold text-[#23364A] text-sm">
                Masa KRS &amp; KPRS Telah Berakhir &mdash; Hak Validasi DPA Ditutup
              </h2>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                Dosen Wali tidak lagi dapat memvalidasi KRS anak bimbingan. Mahasiswa yang KRS-nya belum disahkan belum dapat melakukan absensi kelas dan harus mengajukan pengesahan langsung ke <strong className="text-rose-700">Kaprodi</strong>.
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="shrink-0 font-bold self-start sm:self-auto text-[#0878C9] border-slate-200"
            onClick={() => navigate('/dosen/monitoring-bimbingan')}
          >
            <span>Cek Status Mahasiswa</span>
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </Button>
        </div>
      ) : (
        <>
          {kprsPermissionList.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/90 border-l-4 border-l-[#20B5A0] p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#DDF7F0] text-[#178b7b] flex items-center justify-center shrink-0">
                  <ClipboardCheckIcon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-heading font-bold text-[#23364A] text-sm">
                    {kprsPermissionList.length} Permohonan Izin KPRS Menunggu Persetujuan Anda
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Mahasiswa yang sudah berstatus KRS Sah memerlukan persetujuan izin dari Anda sebelum dapat mengubah MK pada masa KPRS.
                  </p>
                </div>
              </div>

              <Button
                variant="primary"
                size="sm"
                className="shrink-0 font-bold self-start sm:self-auto"
                onClick={() => navigate('/dosen/approval-krs?tab=IZIN_KPRS')}
              >
                <span>Putuskan Izin KPRS</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}

          {pendingList.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/90 border-l-4 border-l-[#0878C9] p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0878C9] flex items-center justify-center shrink-0">
                  <ClipboardCheckIcon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-heading font-bold text-[#23364A] text-sm">
                    {pendingList.length} Pengajuan Perwalian KRS Menunggu Validasi Anda
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Selesaikan validasi sebelum masa KRS &amp; KPRS berakhir (<strong className="text-[#0878C9]">{periode.tanggalSelesai}</strong>). Jika melewati masa KPRS tanpa validasi, mahasiswa tidak dapat melakukan absensi kelas dan hak validasi berpindah ke Kaprodi.
                  </p>
                </div>
              </div>

              <Button
                variant="primary"
                size="sm"
                className="shrink-0 font-bold self-start sm:self-auto"
                onClick={() => navigate('/dosen/approval-krs')}
              >
                <span>Evaluasi Sekarang</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}
        </>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Menunggu Validasi DPA
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#0878C9] flex items-center justify-center shrink-0">
              <ClipboardCheckIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-extrabold text-[#23364A]">
            {pendingList.length}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {isPeriodeClosed ? 'Tertunda hingga masa KPRS ditutup' : 'Antrean perwalian & validasi KRS'}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Diambil Alih Kaprodi
            </span>
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                escalatedCount > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-500'
              }`}
            >
              <ShieldCheckIcon className="w-4 h-4" />
            </div>
          </div>
          <div
            className={`text-2xl sm:text-3xl font-heading font-extrabold ${
              escalatedCount > 0 ? 'text-rose-600' : 'text-[#23364A]'
            }`}
          >
            {escalatedCount}
          </div>
          <p className="text-xs text-slate-500 mt-1">Validasi susulan oleh Kaprodi</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Slot Bimbingan Siap
            </span>
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
              <CalendarIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-extrabold text-[#23364A]">
            {schedules.length}{' '}
            <span className="text-sm font-normal text-slate-500">Sesi</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {totalBookings} Mahasiswa terdaftar bimbingan
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Mahasiswa Tervalidasi
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#DDF7F0] text-[#178b7b] flex items-center justify-center shrink-0">
              <UsersIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-extrabold text-[#23364A]">
            {sahCount}{' '}
            <span className="text-sm font-normal text-slate-500">/ {myStudents.length} Sah</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">Diizinkan absensi &amp; masuk kelas</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-5 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100">
              <div>
                <span className="text-[11px] font-bold text-[#0878C9] uppercase tracking-wider block">
                  Perwalian &amp; Evaluasi Dosen Wali
                </span>
                <h2 className="text-base sm:text-lg font-heading font-bold text-[#23364A] mt-0.5">
                  Daftar Pengajuan KRS Anak Wali
                </h2>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/dosen/approval-krs')}
                className="text-xs shrink-0 flex items-center gap-1.5 font-semibold text-[#0878C9] border-slate-200 hover:bg-blue-50/50 self-start sm:self-auto"
              >
                <span>Kelola Semua ({myStudents.length})</span>
                <ArrowRightIcon className="w-3.5 h-3.5 text-[#0878C9]" />
              </Button>
            </div>

            {prioritizedStudents.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-xs">
                <InboxIcon className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                Belum ada mahasiswa bimbingan yang tercatat.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] text-slate-500 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200/80">
                    <tr>
                      <th className="py-3.5 px-5">Mahasiswa &amp; IPK</th>
                      <th className="py-3.5 px-4 text-center whitespace-nowrap">SKS</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Waktu Pengajuan</th>
                      <th className="py-3.5 px-4 text-center whitespace-nowrap">Status</th>
                      <th className="py-3.5 px-5 text-right whitespace-nowrap">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {prioritizedStudents.slice(0, 6).map((mhs) => {
                      const totalSks = mhs.totalSks ?? (mhs.selectedClasses || []).reduce((s, m) => s + m.sks, 0);
                      const isWaitingDpa = mhs.statusKrs === 'MENUNGGU_DPA';

                      return (
                        <tr key={mhs.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-5">
                            <div className="font-bold text-[#23364A] text-sm">{mhs.nama}</div>
                            <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                              {mhs.nim} &bull; IPK {mhs.ipk.toFixed(2)}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-center font-mono font-bold text-[#23364A] whitespace-nowrap">
                            {totalSks} / {mhs.sksMaks}
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[11px] text-slate-500">
                            {mhs.waktuPengajuan || 'Belum diajukan'}
                          </td>

                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <Badge
                              variant={
                                mhs.statusKrs === 'KRS_SAH'
                                  ? 'success'
                                  : isWaitingDpa
                                  ? 'primary'
                                  : mhs.statusKrs === 'ESKALASI_KAPRODI'
                                  ? 'danger'
                                  : 'neutral'
                              }
                              size="xs"
                            >
                              {mhs.statusKrs === 'KRS_SAH'
                                ? 'KRS Sah'
                                : isWaitingDpa
                                ? 'Menunggu DPA'
                                : mhs.statusKrs === 'REVISI_DPA'
                                ? 'Revisi Mhs'
                                : mhs.statusKrs === 'ESKALASI_KAPRODI'
                                ? 'Alih Kaprodi'
                                : 'Draft'}
                            </Badge>
                          </td>

                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => navigate(`/dosen/approval-krs?student=${mhs.id}`)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-[#0878C9] bg-blue-50/80 hover:bg-[#0878C9] hover:text-white transition-colors cursor-pointer"
                            >
                              <span>{!isPeriodeClosed && isWaitingDpa ? 'Evaluasi' : 'Detail'}</span>
                              <ChevronRightIcon className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3.5">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#178b7b] block">
                  Sinkronisasi SIAKAD
                </span>
                <h2 className="font-heading font-bold text-base text-[#23364A] mt-0.5">
                  Jadwal Bimbingan Aktif
                </h2>
              </div>
              <CheckCircleIcon className="w-5 h-5 text-[#20B5A0] shrink-0 mt-0.5" />
            </div>

            {schedules.length === 0 ? (
              <div className="p-6 rounded-xl bg-slate-50 border border-slate-200/60 text-center text-xs text-slate-500">
                Belum ada sesi bimbingan yang dibuka untuk periode ini.
              </div>
            ) : (
              <div className="space-y-2.5">
                {schedules.slice(0, 4).map((slot) => {
                  const bookedCount = (slot.terdaftar || []).length;
                  const isSlotFull = bookedCount >= slot.kuota;
                  return (
                    <div
                      key={slot.id}
                      className="p-3 rounded-xl bg-slate-50/70 border border-slate-200/70 space-y-1 text-xs hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#23364A] truncate">
                          {slot.hari}, {slot.tanggal}
                        </span>
                        <Badge variant={isSlotFull ? 'neutral' : 'success'} size="xs">
                          {bookedCount}/{slot.kuota} Mhs
                        </Badge>
                      </div>
                      <div className="font-mono text-[11px] text-[#0878C9] font-semibold">
                        {slot.jamMulai} &ndash; {slot.jamSelesai} WIB
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {slot.mode} &bull; {slot.lokasi}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <Button
            variant="outline"
            size="sm"
            className="w-full justify-between text-[#0878C9] border-slate-200 hover:bg-blue-50/50 font-semibold"
            onClick={() => navigate('/dosen/jadwal-bimbingan')}
          >
            <span>Kelola Jadwal Bimbingan PA</span>
            <ChevronRightIcon className="w-4 h-4 text-[#0878C9]" />
          </Button>
        </div>
      </div>
    </div>
  );
}
