import React, { useState, useEffect, useCallback } from 'react';
import { Button, Badge } from '../../components/ui';
import {
  ClipboardCheckIcon,
  UsersIcon,
  CheckCircleIcon,
  PlusIcon,
  ShieldCheckIcon,
  ChevronRightIcon,
  InboxIcon,
  BookOpenIcon,
  ArrowRightIcon,
} from '../../assets/icon/IconSvg';
import { kaprodiApi } from '../../service/kaprodiApi';
import {
  formatDateTimeID,
  formatPersenDisplay,
  mapDosenStudentFromApi,
  mapPeriodFromApi,
} from '../../utils/academicHelpers';

/**
 * KaprodiDashboard — Pusat Kendali & Evaluasi Alur KRS Prodi (Sesuai BPMN To-Be)
 * Terhubung ke REST API Go + MySQL untuk menampilkan data nyata:
 *   1. Usulan Pembukaan Rombel Baru (Gateway: Antrean Cukup Kuota? -> Sahkan Kelas Baru)
 *   2. Pengesahan Susulan Pasca-KPRS (Saat masa KRS & KPRS berakhir -> Pengesahan Langsung oleh Kaprodi)
 *   3. Pemantauan Kapasitas & Kuota Rombel Kritis + Riwayat Audit Otorisasi Kaprodi
 */
export default function KaprodiDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      setErrorMsg('');
      const data = await kaprodiApi.getDashboard();
      setDashboard(data);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal memuat dashboard Kaprodi');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    const handleDataUpdated = () => loadDashboard();
    window.addEventListener('siakad_data_updated', handleDataUpdated);
    return () => window.removeEventListener('siakad_data_updated', handleDataUpdated);
  }, [loadDashboard]);

  const navigate = (path) => {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  if (loading && !dashboard) {
    return (
      <div className="py-16 text-center text-sm text-slate-500">
        Memuat pusat kendali &amp; statistik program studi...
      </div>
    );
  }

  if (errorMsg && !dashboard) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-rose-200 text-center space-y-3">
        <p className="text-sm font-semibold text-rose-700">{errorMsg}</p>
        <Button variant="primary" size="sm" onClick={loadDashboard}>
          Muat Ulang
        </Button>
      </div>
    );
  }

  const periode = mapPeriodFromApi(dashboard?.periode);
  const rawSummary = dashboard?.summary || {};
  const summary = {
    sahCount: rawSummary.sah_count || 0,
    dpaApprovedCount: rawSummary.dpa_approved_count || 0,
    waitingDpaCount: rawSummary.waiting_dpa_count || 0,
    totalMahasiswa: rawSummary.total_mahasiswa || 0,
    keterisianPersen: rawSummary.keterisian_persen || 0,
    totalTerisi: rawSummary.total_terisi || 0,
    totalKapasitas: rawSummary.total_kapasitas || 0,
    totalAntrean: rawSummary.total_antrean || 0,
  };

  const criticalClasses = (dashboard?.critical_classes || []).map((c) => ({
    courseId: c.course_id,
    kode: c.kode,
    nama: c.nama,
    sks: c.sks,
    kelas: c.kelas,
    kuota: c.kuota,
    terisi: c.terisi,
    antrean: c.antrean,
    percentage: c.percentage,
    pjmk: c.pjmk,
    ruang: c.ruang,
  }));

  const proposals = (dashboard?.proposals || []).map((p) => ({
    id: p.id,
    courseId: p.course_id,
    kodeMK: p.kode_mk,
    namaMK: p.nama_mk,
    usulanKelas: p.usulan_kelas,
    dosenKandidat: p.default_pjmk || 'Belum Ditetapkan',
    jumlahAntrean: p.jumlah_antrean,
    ambangBatas: p.ambang_batas,
    statusCukup: Boolean(p.status_cukup),
  }));

  const escalatedList = (dashboard?.escalated_students || []).map(mapDosenStudentFromApi);
  const auditHistory = (dashboard?.audit_history || []).map((hist) => ({
    ...hist,
    waktu: formatDateTimeID(hist.waktu),
  }));

  // Data Tugas Eskalasi Riil dari API
  const readyNewClasses = proposals.filter((p) => p.statusCukup);
  const totalMahasiswaRecord = summary.totalMahasiswa || 1;
  const sahPersenText = formatPersenDisplay(summary.sahCount, totalMahasiswaRecord);
  const keterisianPersenText = formatPersenDisplay(summary.totalTerisi, summary.totalKapasitas);
  const dpaPersen = summary.sahCount > 0 ? Math.round((summary.dpaApprovedCount / summary.sahCount) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* 1. HEADER OPERASIONAL: Solid Clean #0878C9 Header */}
      <div className="bg-[#0878C9] rounded-2xl p-6 text-white shadow-xs relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/15 text-white border border-white/20">
                <span
                  className={`w-2 h-2 rounded-full ${
                    periode.status === 'AKTIF'
                      ? 'bg-[#20B5A0] animate-pulse'
                      : periode.status === 'BELUM_DIBUKA'
                      ? 'bg-white'
                      : 'bg-rose-400'
                  }`}
                />
                Periode {periode.status === 'AKTIF' && periode.fase === 'KPRS' ? 'KPRS' : 'KRS'} {periode.semester} (
                {periode.status === 'AKTIF'
                  ? 'Aktif Dibuka'
                  : periode.status === 'BELUM_DIBUKA'
                  ? 'Pra-KRS / Penjadwalan'
                  : 'Ditutup'}
                )
              </span>
              <span className="text-white/40 text-xs">&bull;</span>
              <span className="text-xs text-white/85 font-medium">
                S1 Teknik Informatika
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-white tracking-tight">
              Pusat Kendali &amp; Otorisasi KRS Prodi
            </h1>
            <p className="text-xs sm:text-sm text-white/80 max-w-2xl leading-relaxed">
              Pantau kapasitas rombel, sahkan pembukaan kelas baru untuk auto-enrollment antrean, dan ambil alih validasi KRS mahasiswa pasca berakhirnya masa KRS &amp; KPRS.
            </p>
          </div>

          <div className="shrink-0 self-start md:self-auto">
            <div className="bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-left min-w-[230px] space-y-1">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-white/75">
                  Jadwal Serentak Prodi
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/kaprodi/penetapan-matakuliah')}
                  className="text-[10px] font-bold underline text-white/90 hover:text-white cursor-pointer"
                >
                  Atur Jadwal
                </button>
              </div>
              <div className="text-base font-heading font-extrabold text-white">
                {periode.status === 'AKTIF'
                  ? (periode.sisaHari ?? 5) > 0
                    ? `${periode.sisaHari ?? 5} Hari Tersisa`
                    : (periode.sisaHari ?? 0) === 0
                    ? 'Hari Terakhir Periode'
                    : 'Aktif (Diperpanjang)'
                  : periode.status === 'BELUM_DIBUKA'
                  ? `Dibuka ${periode.tanggalMulai}`
                  : 'Masa KPRS Ditutup'}
              </div>
              <div className="text-[11px] text-white/85 font-mono space-y-0.5">
                <div>KRS : {periode.tanggalMulai} s/d {periode.tanggalSelesaiKrs || '2026-02-22'}</div>
                <div>KPRS: {periode.tanggalMulaiKprs || '2026-02-23'} s/d {periode.tanggalSelesai}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. OPERATIONAL ACTION CARDS: Clean White Cards with Subtle Semantic Highlights */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Urgent Task 1: Kaprodi Sahkan Pembukaan Kelas Baru */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#DDF7F0] text-[#178b7b] flex items-center justify-center shrink-0">
                  <PlusIcon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-heading font-bold text-[#23364A] text-base leading-tight">
                    Otorisasi Pembukaan Kelas Baru
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {readyNewClasses.length > 0
                      ? `${readyNewClasses.length} mata kuliah telah memenuhi syarat kuota antrean`
                      : 'Tidak ada usulan yang memenuhi kuota saat ini'}
                  </p>
                </div>
              </div>
              <Badge variant={readyNewClasses.length > 0 ? 'success' : 'neutral'} size="sm">
                {readyNewClasses.length} Siap Disahkan
              </Badge>
            </div>

            <div className="space-y-2 mb-4">
              {readyNewClasses.length === 0 ? (
                <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-4 text-xs text-slate-500 text-center">
                  Semua antrean kelas berada di bawah ambang batas atau telah tertangani.
                </div>
              ) : (
                readyNewClasses.slice(0, 2).map((prop) => (
                  <div
                    key={prop.id}
                    className="bg-slate-50/70 border border-slate-200/70 rounded-xl p-3 flex items-center justify-between text-xs hover:bg-slate-50 transition-colors"
                  >
                    <div className="min-w-0 pr-3">
                      <span className="font-bold text-[#23364A] truncate block">
                        {prop.kodeMK} &ndash; {prop.namaMK}
                      </span>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Usulan: <strong className="text-slate-700">{prop.usulanKelas}</strong> &bull; Dosen: {prop.dosenKandidat}
                      </div>
                    </div>
                    <Badge variant="success" size="xs">
                      Antrean: {prop.jumlahAntrean}/{prop.ambangBatas}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="w-full justify-between bg-slate-50 hover:bg-[#DDF7F0]/40 text-[#0878C9] border-slate-200 hover:border-[#20B5A0]/40 font-semibold cursor-pointer"
            onClick={() => navigate('/kaprodi/pembukaan-kelas')}
          >
            <span>Tinjau &amp; Sahkan Pembukaan Kelas</span>
            <ChevronRightIcon className="w-4 h-4 text-[#0878C9]" />
          </Button>
        </div>

        {/* Urgent Task 2: Pengesahan Langsung oleh Kaprodi (Ambil Alih Pasca-KPRS) */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <ShieldCheckIcon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-heading font-bold text-[#23364A] text-base leading-tight">
                    Pengesahan Susulan (Pasca-KPRS)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {escalatedList.length > 0
                      ? `${escalatedList.length} mahasiswa membutuhkan validasi langsung Kaprodi`
                      : 'Tidak ada permohonan pengesahan susulan saat ini'}
                  </p>
                </div>
              </div>
              <Badge variant={escalatedList.length > 0 ? 'danger' : 'neutral'} size="sm">
                {escalatedList.length} Menunggu
              </Badge>
            </div>

            <div className="space-y-2 mb-4">
              {escalatedList.length === 0 ? (
                <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-4 text-xs text-slate-500 text-center">
                  Seluruh KRS mahasiswa telah divalidasi tepat waktu selama perwalian.
                </div>
              ) : (
                escalatedList.slice(0, 2).map((item) => {
                  const totalSks = (item.selectedClasses || []).reduce((sum, m) => sum + m.sks, 0);
                  return (
                    <div
                      key={item.id}
                      className="bg-slate-50/70 border border-slate-200/70 rounded-xl p-3 flex items-center justify-between text-xs hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0 pr-3">
                        <span className="font-bold text-[#23364A] truncate block">
                          {item.nim} &bull; {item.nama}
                        </span>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          DPA: {item.dpa} &bull; {totalSks} SKS
                        </div>
                      </div>
                      <span className="font-semibold text-[11px] text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md shrink-0 whitespace-nowrap">
                        Alih Kaprodi
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="w-full justify-between bg-slate-50 hover:bg-rose-50/40 text-rose-700 border-slate-200 hover:border-rose-200 font-semibold cursor-pointer"
            onClick={() => navigate('/kaprodi/pengesahan')}
          >
            <span>Buka Antrean Pengesahan Kaprodi</span>
            <ChevronRightIcon className="w-4 h-4 text-rose-600" />
          </Button>
        </div>
      </div>

      {/* 3. METRIK OPERASIONAL REALTIME DARI STORE: Clean Unified White Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Dokumen KRS Sah
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#DDF7F0] text-[#178b7b] flex items-center justify-center">
              <ClipboardCheckIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-extrabold text-[#23364A]">
            {sahPersenText}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {summary.sahCount} dari {totalMahasiswaRecord} Mhs Terbit KRS Sah
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Kapasitas Rombel Terisi
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#0878C9] flex items-center justify-center">
              <BookOpenIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-extrabold text-[#23364A]">
            {keterisianPersenText}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {summary.totalTerisi} dari {summary.totalKapasitas} Kursi Terisi
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Antrean Kuota
            </span>
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center">
              <UsersIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-extrabold text-[#23364A]">
            {summary.totalAntrean} <span className="text-sm font-normal text-slate-500">Mhs</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">Tercatat pada Engine Waiting List</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Validasi Perwalian DPA
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#DDF7F0] text-[#178b7b] flex items-center justify-center">
              <CheckCircleIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-heading font-extrabold text-[#23364A]">
            {dpaPersen}%
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {summary.dpaApprovedCount} disahkan DPA &bull; {summary.waitingDpaCount} menunggu
          </p>
        </div>
      </div>

      {/* 4. DAFTAR KELAS KRITIS: Clean 5-Column Table */}
      <div className="bg-white rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
        <div className="p-5 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-bold text-[#0878C9] uppercase tracking-wider">
              <span>Cek Ketersediaan Kuota Kelas</span>
              <span>&bull;</span>
              <span>Keterisian &ge; 80% Atau Memiliki Antrean</span>
            </div>
            <h2 className="text-base sm:text-lg font-heading font-bold text-[#23364A] mt-0.5">
              Rombel Kelas Aktif Memerlukan Perhatian Kaprodi
            </h2>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/kaprodi/penetapan-matakuliah')}
            className="text-xs shrink-0 flex items-center gap-1.5 font-semibold text-[#0878C9] border-slate-200 hover:bg-blue-50/50 cursor-pointer"
          >
            <span>Kelola MK &amp; Kuota</span>
            <ArrowRightIcon className="w-3.5 h-3.5 text-[#0878C9]" />
          </Button>
        </div>

        <div>
          {criticalClasses.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs">
              <InboxIcon className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              Seluruh kelas yang ditawarkan memiliki kapasitas aman tanpa antrean.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] text-slate-500 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200/80">
                  <tr>
                    <th className="py-3.5 px-5">Mata Kuliah &amp; Kelas</th>
                    <th className="py-3.5 px-4">Dosen PJMK</th>
                    <th className="py-3.5 px-4">Ruang</th>
                    <th className="py-3.5 px-4 min-w-[180px]">Keterisian Kuota</th>
                    <th className="py-3.5 px-5 text-right whitespace-nowrap min-w-[120px]">Antrean</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {criticalClasses.map((item) => {
                    const isFull = item.percentage >= 100;
                    return (
                      <tr key={`${item.courseId}-${item.kelas}`} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-2.5">
                            <span className="w-7 h-7 rounded-lg bg-slate-100 text-[#0878C9] font-bold text-xs inline-flex items-center justify-center border border-slate-200 shrink-0">
                              {item.kelas}
                            </span>
                            <div className="min-w-0">
                              <span className="font-bold text-[#23364A] text-sm block truncate">
                                {item.nama}
                              </span>
                              <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                                {item.kode} &bull; {item.sks} SKS
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-medium text-slate-700">
                          {item.pjmk}
                        </td>

                        <td className="py-3.5 px-4 text-slate-600">
                          {item.ruang}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="font-bold text-[#23364A] font-mono">
                              {item.terisi} / {item.kuota}
                            </span>
                            <span
                              className={`text-[11px] font-bold ${
                                isFull ? 'text-rose-600' : 'text-[#0878C9]'
                              }`}
                            >
                              {item.percentage}%
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isFull ? 'bg-rose-500' : 'bg-[#0878C9]'
                              }`}
                              style={{ width: `${Math.min(100, item.percentage)}%` }}
                            />
                          </div>
                        </td>

                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          {item.antrean > 0 ? (
                            <Badge variant="warning" size="xs">
                              +{item.antrean} Mhs
                            </Badge>
                          ) : (
                            <span className="text-slate-400 text-xs">Nihil</span>
                          )}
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

      {/* 5. RIWAYAT OTORISASI KAPRODI LIVE DARI STORE */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
          <div>
            <h2 className="font-heading font-bold text-[#23364A] text-base">
              Riwayat Otorisasi &amp; Pengesahan Terkini
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Catatan persetujuan pembukaan kelas baru dan pengesahan susulan pasca-KPRS oleh Kaprodi
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/kaprodi/laporan')}
            className="text-xs font-semibold text-[#0878C9] hover:text-[#076bb3] flex items-center gap-1 cursor-pointer self-start sm:self-auto"
          >
            <span>Buka Audit Lengkap</span>
            <ChevronRightIcon className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-2.5">
          {auditHistory.length === 0 ? (
            <div className="p-6 text-center text-slate-400 text-xs bg-slate-50/70 rounded-xl border border-slate-200/60">
              Belum ada aktivitas otorisasi pembukaan kelas atau pengesahan susulan pada periode ini.
            </div>
          ) : (
            auditHistory.slice(0, 4).map((hist) => (
              <div
                key={hist.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50/70 border border-slate-200/60 text-xs hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Badge
                    variant={hist.tipe === 'Pembukaan Kelas Baru' ? 'success' : 'danger'}
                    size="xs"
                  >
                    {hist.tipe}
                  </Badge>
                  <div className="truncate">
                    <span className="font-bold text-[#23364A]">{hist.judul}</span>
                    <span className="text-slate-500 ml-1.5 hidden sm:inline">&bull; {hist.volume} ({hist.pic})</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-slate-400 font-mono hidden md:inline">{hist.waktu}</span>
                  <Badge variant="success" size="xs">
                    {hist.status}
                  </Badge>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
