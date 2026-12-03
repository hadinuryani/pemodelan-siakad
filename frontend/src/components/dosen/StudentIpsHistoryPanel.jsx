import React, { useState, useMemo } from 'react';
import { Badge } from '../ui';
import { ChartBarIcon } from '../../assets/icon/IconSvg';

/**
 * Panel Pemantauan IPS & Nilai Mata Kuliah per Semester (Smt 1 s/d Semester Sekarang)
 */
export default function StudentIpsHistoryPanel({ student, hideRunningCourses = true }) {
  const currentSem = student?.semester || 1;
  const [selectedSemester, setSelectedSemester] = useState(currentSem);

  const history = useMemo(() => {
    if (!student) return [];
    if (Array.isArray(student.ipsHistory) && student.ipsHistory.length > 0) {
      return student.ipsHistory;
    }
    const items = student.selectedClasses || [];
    return [
      {
        semester: currentSem,
        tahunAkademik: 'Semester Berjalan',
        ips: null,
        sksTempuh: items.reduce((sum, mk) => sum + (mk.sks || 0), 0),
        status: 'BERJALAN',
        mataKuliah: items.map((mk) => ({
          kode: mk.kode,
          nama: mk.nama,
          sks: mk.sks,
          nilaiHuruf: null,
          bobot: null,
        })),
      },
    ];
  }, [student, currentSem]);

  if (!student || history.length === 0) return null;

  const activeEntry =
    history.find((h) => h.semester === selectedSemester) || history[history.length - 1];
  const prevEntry = history.find((h) => h.semester === activeEntry.semester - 1) || null;

  const isRunning = activeEntry.status === 'BERJALAN';
  const coursesInSem = activeEntry.mataKuliah || [];
  const delta =
    !isRunning && prevEntry && prevEntry.ips !== null && activeEntry.ips !== null
      ? Number((activeEntry.ips - prevEntry.ips).toFixed(2))
      : null;

  const getIpsToneClass = (val) => {
    if (val === null || val === undefined) return 'text-[#23364A]';
    if (val < 2.75) return 'text-rose-600';
    if (val >= 3.5) return 'text-[#178b7b]';
    return 'text-[#0878C9]';
  };

  const getGradeVariant = (grade) => {
    if (!grade) return 'neutral';
    if (grade === 'A' || grade === 'A-') return 'success';
    if (grade === 'B+' || grade === 'B' || grade === 'B-') return 'primary';
    if (grade === 'D' || grade === 'E') return 'danger';
    return 'neutral';
  };

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#0878C9] flex items-center justify-center shrink-0">
            <ChartBarIcon className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-[#23364A] uppercase tracking-wider">
              Riwayat IPS &amp; Nilai Matkul (Smt 1 &ndash; {currentSem})
            </h3>
            <p className="text-[11px] text-slate-500">
              Pilih semester untuk melihat capaian IPS &amp; nilai tiap mata kuliah
            </p>
          </div>
        </div>

        <select
          value={selectedSemester}
          onChange={(e) => setSelectedSemester(Number(e.target.value))}
          aria-label="Pilih Semester IPS"
          className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-[#23364A] focus:outline-none focus:border-[#0878C9] cursor-pointer shrink-0"
        >
          {history.map((item) => (
            <option key={item.semester} value={item.semester}>
              Semester {item.semester}{' '}
              {item.semester === currentSem ? '(Sekarang)' : `• ${item.tahunAkademik}`}
            </option>
          ))}
        </select>
      </div>

      <div
        className={`grid gap-1.5 ${
          history.length <= 4 ? 'grid-cols-4' : 'grid-cols-3 sm:grid-cols-6'
        }`}
      >
        {history.map((item) => {
          const isSelected = item.semester === activeEntry.semester;
          const isItemRunning = item.status === 'BERJALAN';
          const barWidth =
            item.ips !== null && item.ips !== undefined
              ? Math.max(15, Math.min(100, Math.round((item.ips / 4) * 100)))
              : 100;
          const barColor = isItemRunning
            ? 'bg-[#0878C9]/30'
            : item.ips < 2.75
            ? 'bg-rose-500'
            : item.ips >= 3.5
            ? 'bg-[#20B5A0]'
            : 'bg-[#0878C9]';

          return (
            <button
              key={item.semester}
              type="button"
              onClick={() => setSelectedSemester(item.semester)}
              className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                isSelected
                  ? 'bg-blue-50/70 border-[#0878C9] ring-1 ring-[#0878C9]/20'
                  : 'bg-white border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] text-slate-500 font-medium">
                <span>Smt {item.semester}</span>
                {item.semester === currentSem && (
                  <span className="text-[#0878C9] font-bold">Kini</span>
                )}
              </div>
              <div
                className={`text-xs font-mono font-bold mt-0.5 ${
                  isItemRunning ? 'text-[#0878C9]' : getIpsToneClass(item.ips)
                }`}
              >
                {item.ips !== null && item.ips !== undefined ? item.ips.toFixed(2) : 'Berjalan'}
              </div>
              <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden mt-1.5">
                <div className={`h-full rounded-full ${barColor}`} style={{ width: `${barWidth}%` }} />
              </div>
            </button>
          );
        })}
      </div>

      <div className="bg-white rounded-xl border border-slate-200/80 overflow-hidden">
        <div className="p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <span className="text-xs font-bold text-[#23364A]">
              Semester {activeEntry.semester} &bull; {activeEntry.tahunAkademik}
            </span>
            <Badge variant={isRunning ? 'primary' : 'success'} size="xs">
              {isRunning ? 'Berjalan (Pengisian KRS)' : 'Nilai Selesai'}
            </Badge>
          </div>

          {isRunning ? (
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                  IPS Terakhir (Smt {Math.max(1, currentSem - 1)})
                </span>
                <span
                  className={`font-heading font-extrabold text-base block mt-0.5 ${getIpsToneClass(
                    student.ipsLalu
                  )}`}
                >
                  {Number(student.ipsLalu || 0).toFixed(2)}
                </span>
                <span className="text-[11px] text-slate-500 block">
                  Acuan beban SKS semester ini
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                  Status Nilai Smt {currentSem}
                </span>
                <span className="font-bold text-[#23364A] text-sm block mt-1">
                  Belum Terbit
                </span>
                <span className="text-[11px] text-slate-500 block">
                  Terbit setelah akhir semester
                </span>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                  IPS Semester {activeEntry.semester}
                </span>
                <span
                  className={`font-heading font-extrabold text-base block mt-0.5 ${getIpsToneClass(
                    activeEntry.ips
                  )}`}
                >
                  {Number(activeEntry.ips).toFixed(2)}
                </span>
                <span className="text-[11px] block">
                  {delta === null ? (
                    <span className="text-slate-400">Semester Awal</span>
                  ) : delta > 0 ? (
                    <span className="font-semibold text-[#178b7b]">Naik +{delta.toFixed(2)}</span>
                  ) : delta < 0 ? (
                    <span className="font-semibold text-rose-600">Turun {delta.toFixed(2)}</span>
                  ) : (
                    <span className="text-slate-500">Stabil (0.00)</span>
                  )}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                  Beban Kredit Lulus
                </span>
                <span className="font-heading font-extrabold text-base text-[#23364A] block mt-0.5">
                  {activeEntry.sksTempuh} SKS
                </span>
                <span className="text-[11px] text-slate-500 block">
                  {coursesInSem.length} Mata Kuliah selesai
                </span>
              </div>
            </div>
          )}
        </div>

        {isRunning && hideRunningCourses ? (
          <div className="px-3.5 py-2.5 bg-[#F8FAFC] border-t border-slate-100 text-[11px] text-slate-500">
            {currentSem <= 1 ? (
              <>
                Mahasiswa Semester 1 belum memiliki riwayat nilai semester sebelumnya.
                Rencana studi semester berjalan tercantum di bawah.
              </>
            ) : (
              <>
                Rencana studi semester {currentSem} tercantum di bawah. Klik{' '}
                <strong className="text-[#23364A]">
                  {currentSem === 2 ? 'Smt 1' : `Smt 1–${currentSem - 1}`}
                </strong>{' '}
                di atas untuk melihat nilai setiap mata kuliah sebelumnya.
              </>
            )}
          </div>
        ) : (
          <div className="border-t border-slate-100">
            <div className="px-3.5 py-2 bg-[#F8FAFC] border-b border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              <span>
                Nilai Mata Kuliah &bull; Semester {activeEntry.semester} ({coursesInSem.length} MK)
              </span>
              <span>{isRunning ? 'Status' : 'Nilai / Bobot'}</span>
            </div>

            {coursesInSem.length === 0 ? (
              <div className="px-3.5 py-4 text-center text-xs text-slate-400">
                Belum ada catatan mata kuliah pada semester ini.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto">
                {coursesInSem.map((mk) => (
                  <div
                    key={mk.kode}
                    className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#23364A] truncate">{mk.nama}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {mk.kode} &bull; {mk.sks} SKS
                      </div>
                    </div>

                    {isRunning ? (
                      <Badge variant="neutral" size="xs">
                        Berjalan
                      </Badge>
                    ) : (
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-mono text-slate-400">
                          {Number(mk.bobot || 0).toFixed(2)}
                        </span>
                        <Badge
                          variant={getGradeVariant(mk.nilaiHuruf)}
                          size="xs"
                          className="min-w-[30px] justify-center"
                        >
                          {mk.nilaiHuruf}
                        </Badge>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
