import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Badge,
  Button,
  Drawer,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
} from '../../components/ui';
import {
  CheckCircleIcon,
  AlertTriangleIcon,
  SearchIcon,
  ClockIcon,
  InboxIcon,
  ChevronRightIcon,
  BookOpenIcon,
  LockIcon,
} from '../../assets/icon/IconSvg';
import { dosenApi } from '../../service/dosenApi';
import { krsApi } from '../../service/krsApi';
import { mapDosenStudentFromApi, mapPeriodFromApi } from '../../utils/academicHelpers';
import StudentIpsHistoryPanel from '../../components/dosen/StudentIpsHistoryPanel';

const STATUS_PRIORITY = {
  MENUNGGU_DPA: 0,
  REVISI_DPA: 1,
  ESKALASI_KAPRODI: 2,
  DRAFT: 3,
  KRS_SAH: 4,
};

export default function MonitoringMahasiswaBimbinganPage() {
  const [loading, setLoading] = useState(true);
  const [periode, setPeriode] = useState(null);
  const [myStudents, setMyStudents] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [detailStudentId, setDetailStudentId] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [periodRaw, studentsRaw] = await Promise.all([
        krsApi.getPeriod(),
        dosenApi.getStudents(),
      ]);
      setPeriode(mapPeriodFromApi(periodRaw));
      setMyStudents(
        (studentsRaw || [])
          .map(mapDosenStudentFromApi)
          .sort((a, b) => {
            const pA = STATUS_PRIORITY[a.statusKrs] ?? 9;
            const pB = STATUS_PRIORITY[b.statusKrs] ?? 9;
            if (pA !== pB) return pA - pB;
            return (a.waktuPengajuan || '').localeCompare(b.waktuPengajuan || '');
          })
      );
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

  const detailStudent = useMemo(
    () => myStudents.find((s) => s.id === detailStudentId) || null,
    [myStudents, detailStudentId]
  );

  const counts = useMemo(
    () => ({
      all: myStudents.length,
      waiting: myStudents.filter((s) => s.statusKrs === 'MENUNGGU_DPA').length,
      revision: myStudents.filter((s) => s.statusKrs === 'REVISI_DPA').length,
      escalated: myStudents.filter((s) => s.statusKrs === 'ESKALASI_KAPRODI').length,
      sah: myStudents.filter((s) => s.statusKrs === 'KRS_SAH').length,
    }),
    [myStudents]
  );

  const effectiveSearch = searchQuery.trim().toLowerCase();

  const filtered = useMemo(() => {
    return myStudents.filter((s) => {
      const matchStage = stageFilter === 'ALL' ? true : s.statusKrs === stageFilter;
      const matchSearch =
        !effectiveSearch ||
        s.nama.toLowerCase().includes(effectiveSearch) ||
        s.nim.toLowerCase().includes(effectiveSearch);
      return matchStage && matchSearch;
    });
  }, [myStudents, stageFilter, effectiveSearch]);

  if (loading || !periode) {
    return <div className="h-72 rounded-2xl bg-slate-200/70 animate-pulse max-w-7xl mx-auto" />;
  }

  const isPeriodeBelumDibuka = periode.status === 'BELUM_DIBUKA';
  const isPeriodeClosed = periode.status === 'DITUTUP';

  const getStatusBadgeProps = (statusKrs) => {
    switch (statusKrs) {
      case 'KRS_SAH':
        return { variant: 'success', label: 'KRS Sah' };
      case 'MENUNGGU_DPA':
        return { variant: 'primary', label: 'Menunggu Validasi' };
      case 'REVISI_DPA':
        return { variant: 'neutral', label: 'Sedang Revisi' };
      case 'ESKALASI_KAPRODI':
        return { variant: 'danger', label: 'Alih Kaprodi' };
      default:
        return { variant: 'neutral', label: 'Draft' };
    }
  };

  return (
    <div className="space-y-6 w-full max-w-7xl mx-auto pb-12">
      <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-heading font-extrabold text-[#23364A] tracking-tight">
                Monitoring Status Validasi KRS Mahasiswa
              </h1>
              <Badge variant={isPeriodeClosed ? 'danger' : isPeriodeBelumDibuka ? 'primary' : 'success'} size="xs">
                {isPeriodeClosed ? (
                  <>
                    <LockIcon className="w-3 h-3 shrink-0" />
                    <span>Masa KPRS Berakhir (Validasi Kaprodi)</span>
                  </>
                ) : isPeriodeBelumDibuka ? (
                  <>
                    <ClockIcon className="w-3 h-3 shrink-0" />
                    <span>Pra-KRS (Dibuka {periode.tanggalMulai})</span>
                  </>
                ) : (
                  <>
                    <ClockIcon className="w-3 h-3 shrink-0" />
                    <span>Masa KRS &amp; KPRS Aktif</span>
                  </>
                )}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
              <span>
                <strong className="text-[#0878C9]">{counts.waiting}</strong> Menunggu Validasi
              </span>
              <span className="text-slate-300">&bull;</span>
              <span>
                <strong className="text-[#23364A]">{counts.revision}</strong> Revisi Mahasiswa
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
                <strong className="text-[#178b7b]">{counts.sah}</strong> Sah (Dapat Absensi Kelas)
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pt-1">
          <div className="flex items-center gap-5 border-b border-slate-200 w-full lg:w-auto overflow-x-auto">
            {[
              { id: 'ALL', label: 'Semua', count: counts.all },
              { id: 'MENUNGGU_DPA', label: 'Menunggu DPA', count: counts.waiting, primary: true },
              { id: 'REVISI_DPA', label: 'Revisi Mhs', count: counts.revision },
              { id: 'ESKALASI_KAPRODI', label: 'Alih Kaprodi', count: counts.escalated, danger: counts.escalated > 0 },
              { id: 'KRS_SAH', label: 'KRS Sah', count: counts.sah, success: true },
            ].map((tab) => {
              const isActive = stageFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStageFilter(tab.id)}
                  className={`pb-2.5 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'border-[#0878C9] text-[#0878C9]'
                      : 'border-transparent text-slate-500 hover:text-[#23364A]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${
                      tab.danger
                        ? 'bg-rose-50 text-rose-700 border border-rose-200/70'
                        : tab.success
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
              placeholder="Cari NIM atau nama..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0878C9]"
            />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] text-slate-500 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200/80">
              <tr>
                <th className="py-3.5 px-5">Mahasiswa Bimbingan</th>
                <th className="py-3.5 px-4 text-center whitespace-nowrap">SKS &amp; IPK</th>
                <th className="py-3.5 px-4">Hak Perkuliahan &amp; Absensi</th>
                <th className="py-3.5 px-4">Keterangan / Jalur Validasi</th>
                <th className="py-3.5 px-4 text-center whitespace-nowrap">Status</th>
                <th className="py-3.5 px-5 text-right whitespace-nowrap">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 px-5 text-center text-slate-400">
                    <InboxIcon className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <div className="font-semibold text-[#23364A] text-xs">
                      Tidak Ada Data Mahasiswa Bimbingan
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Coba ubah kata kunci pencarian atau pilih kategori tab status lainnya.
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const totalSks = s.totalSks ?? (s.selectedClasses || []).reduce((acc, m) => acc + m.sks, 0);
                  const statusProps = getStatusBadgeProps(s.statusKrs);
                  const noteText =
                    s.kprsIzinStatus === 'MENUNGGU_IZIN'
                      ? `Permohonan Izin KPRS: ${s.kprsIzinAlasan}`
                      : s.kprsIzinStatus === 'DIIZINKAN'
                      ? `Izin KPRS Diberikan: ${s.kprsIzinCatatan || 'Menunggu perubahan KPRS mahasiswa'}`
                      : s.jalurPengesahan ||
                        s.catatanRevisi ||
                        s.alasanEscalation ||
                        s.alasanBimbingan ||
                        'Pengisian Draft KRS';

                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-4 px-5">
                        <div className="font-bold text-[#23364A] text-sm">{s.nama}</div>
                        <div className="text-[11px] font-mono text-[#0878C9] font-semibold mt-0.5">
                          {s.nim} &bull; Sem {s.semester}
                        </div>
                      </td>

                      <td className="py-4 px-4 text-center whitespace-nowrap">
                        <div className="font-mono font-bold text-[#23364A]">
                          {totalSks} / {s.sksMaks} SKS
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          IPK {s.ipk.toFixed(2)}
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        {s.statusKrs === 'KRS_SAH' ? (
                          <div className="inline-flex items-center gap-1.5 text-[#178b7b] font-semibold">
                            <CheckCircleIcon className="w-4 h-4 shrink-0 text-[#20B5A0]" />
                            <span>Bisa Absensi &amp; Masuk Kelas</span>
                          </div>
                        ) : s.statusKrs === 'ESKALASI_KAPRODI' ? (
                          <div className="inline-flex items-center gap-1.5 text-rose-600 font-semibold">
                            <AlertTriangleIcon className="w-4 h-4 shrink-0" />
                            <span>Belum Bisa Absensi (Menunggu Kaprodi)</span>
                          </div>
                        ) : isPeriodeClosed ? (
                          <div className="inline-flex items-center gap-1.5 text-rose-600 font-semibold">
                            <LockIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>Terblokir &bull; Perlu Validasi Kaprodi</span>
                          </div>
                        ) : (
                          <span className="text-slate-600 font-medium">
                            Belum Sah (Menunggu Validasi Perwalian)
                          </span>
                        )}
                      </td>

                      <td className="py-4 px-4 text-slate-600 max-w-xs">
                        <p className="line-clamp-2 leading-relaxed" title={noteText}>
                          {noteText}
                        </p>
                      </td>

                      <td className="py-4 px-4 text-center whitespace-nowrap space-y-1">
                        <Badge variant={statusProps.variant} size="xs">
                          {statusProps.label}
                        </Badge>
                        {s.kprsIzinStatus === 'MENUNGGU_IZIN' && (
                          <div>
                            <Badge variant="warning" size="xs">Minta Izin KPRS</Badge>
                          </div>
                        )}
                      </td>

                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setDetailStudentId(s.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-[#0878C9] bg-blue-50/80 hover:bg-[#0878C9] hover:text-white transition-colors cursor-pointer"
                        >
                          <span>IPS &amp; Detail</span>
                          <ChevronRightIcon className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Drawer isOpen={Boolean(detailStudent)} onClose={() => setDetailStudentId(null)} maxWidth="max-w-xl">
        {detailStudent && (
          <div className="flex flex-col flex-1 min-h-0">
            <DrawerHeader
              title={`Pemantauan Akademik: ${detailStudent.nama}`}
              subtitle={`${detailStudent.nim} • Sem ${detailStudent.semester} • IPK ${detailStudent.ipk.toFixed(2)} (Maks ${detailStudent.sksMaks} SKS)`}
              icon={<BookOpenIcon className="w-5 h-5 text-[#0878C9]" />}
              onClose={() => setDetailStudentId(null)}
            />

            <DrawerBody className="p-6 space-y-5">
              <StudentIpsHistoryPanel key={detailStudent.id} student={detailStudent} hideRunningCourses />

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#23364A] uppercase tracking-wider">
                    Rencana Studi Semester {detailStudent.semester} ({(detailStudent.selectedClasses || []).length} MK)
                  </span>
                  <span className="font-mono font-bold text-[#0878C9]">
                    {(detailStudent.selectedClasses || []).reduce((s, m) => s + m.sks, 0)} / {detailStudent.sksMaks} SKS
                  </span>
                </div>
                {(detailStudent.selectedClasses || []).length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-500 text-center">
                    Mahasiswa belum memilih mata kuliah untuk semester ini.
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 text-xs">
                    {detailStudent.selectedClasses.map((mk) => (
                      <div key={mk.id || mk.kode} className="p-3 flex items-center justify-between gap-3 bg-white">
                        <div>
                          <div className="font-bold text-[#23364A]">
                            {mk.kode} &bull; {mk.nama}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Kelas {mk.kelas} &bull; {mk.hari}, {mk.jam}
                          </div>
                        </div>
                        <span className="font-mono font-bold text-[#23364A] bg-slate-100 px-2 py-0.5 rounded shrink-0">
                          {mk.sks} SKS
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </DrawerBody>

            <DrawerFooter className="justify-between gap-2.5 bg-[#F8FAFC] border-t border-slate-200">
              <Button type="button" variant="outline" size="sm" onClick={() => setDetailStudentId(null)}>
                Tutup
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => navigate(`/dosen/approval-krs?student=${detailStudent.id}`)}
              >
                <span>Buka Evaluasi KRS</span>
                <ChevronRightIcon className="w-3.5 h-3.5" />
              </Button>
            </DrawerFooter>
          </div>
        )}
      </Drawer>
    </div>
  );
}
