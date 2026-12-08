import React, { useState, useEffect, useCallback } from 'react';
import { Button, Badge } from '../../components/ui';
import BypassRequestModal from '../../components/mahasiswa/BypassRequestModal';
import KprsPermissionModal from '../../components/mahasiswa/KprsPermissionModal';
import {
  CheckCircleIcon,
  PrinterIcon,
  QrCodeIcon,
  ClockIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
  LockIcon,
  EditIcon,
} from '../../assets/icon/IconSvg';
import logoImg from '../../assets/logo/logo.png';
import { krsApi } from '../../service/krsApi';
import { mapDraftToStudentView, mapPeriodFromApi } from '../../utils/academicHelpers';

const STATUS_LABEL_MAP = {
  DRAFT: 'Draft Pengisian KRS',
  MENUNGGU_DPA: 'Menunggu Validasi Dosen Wali',
  REVISI_DPA: 'Perlu Perbaikan Revisi DPA',
  ESKALASI_KAPRODI: 'Menunggu Pengesahan Kaprodi',
  KRS_SAH: 'KRS Sah',
};

export default function DokumenKrsSahPage() {
  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState(null);
  const [periode, setPeriode] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [isBypassModalOpen, setIsBypassModalOpen] = useState(false);
  const [bypassReason, setBypassReason] = useState('');
  const [bypassError, setBypassError] = useState('');
  const [isKprsPermModalOpen, setIsKprsPermModalOpen] = useState(false);
  const [kprsPermReason, setKprsPermReason] = useState('');
  const [kprsPermError, setKprsPermError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const draft = await krsApi.getDraft();
      setStudent(mapDraftToStudentView(draft));
      setPeriode(mapPeriodFromApi(draft?.periode));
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
    return <div className="h-72 rounded-2xl bg-slate-200/70 animate-pulse max-w-5xl mx-auto" />;
  }

  const isSah = student.statusKrs === 'KRS_SAH';
  const isPeriodeBelumDibuka = periode.status === 'BELUM_DIBUKA';
  const isPeriodeClosed = periode.status === 'DITUTUP';
  const canRevisiKprs = isSah && periode.status === 'AKTIF' && periode.fase === 'KPRS';
  const isKprsPermGranted = canRevisiKprs && student.kprsIzinStatus === 'DIIZINKAN';
  const isKprsPermPending = canRevisiKprs && student.kprsIzinStatus === 'MENUNGGU_IZIN';
  const selected = student.selectedClasses || [];
  const totalSks = selected.reduce((s, m) => s + m.sks, 0);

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
    setSubmitting(true);
    setKprsPermError('');
    try {
      await krsApi.requestKprsPermission(kprsPermReason.trim());
      setIsKprsPermModalOpen(false);
      await loadData();
    } catch (err) {
      setKprsPermError(err.message || 'Gagal mengajukan izin KPRS');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenBypassModal = () => {
    setBypassError('');
    setBypassReason('Belum sempat disahkan DPA sebelum masa KRS & KPRS berakhir serentak.');
    setIsBypassModalOpen(true);
  };

  const handleRequestBypass = async (e) => {
    if (e) e.preventDefault();
    setSubmitting(true);
    setBypassError('');
    try {
      await krsApi.requestKaprodiBypass(bypassReason.trim());
      setIsBypassModalOpen(false);
      await loadData();
    } catch (err) {
      setBypassError(err.message || 'Gagal mengajukan permohonan ke Kaprodi');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 w-full max-w-5xl mx-auto pb-12">
      <div className="print:hidden bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-heading font-extrabold text-[#23364A]">
              Dokumen Kartu Rencana Studi (KRS) Sah
            </h1>
            <Badge variant={isSah ? 'success' : 'danger'} size="xs">
              {isSah ? (
                <>
                  <CheckCircleIcon className="w-3 h-3" /> KRS Sah
                </>
              ) : (
                <>
                  <ClockIcon className="w-3 h-3" /> Belum Sah
                </>
              )}
            </Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {isSah ? (
              <>
                Status Perkuliahan:{' '}
                <strong className="text-[#178b7b]">Diizinkan Absensi &amp; Masuk Kelas</strong>
                <span className="mx-1.5 text-slate-300">&middot;</span>
                Disahkan via {student.jalurPengesahan}
              </>
            ) : (
              <>
                Status Perkuliahan:{' '}
                <strong className="text-rose-600">Belum Diizinkan Absensi &amp; Masuk Kelas</strong>{' '}
                hingga dokumen KRS disahkan.
              </>
            )}
          </p>
        </div>

        {isSah && (
          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
            <Button
              variant="primary"
              size="sm"
              onClick={() => window.print()}
            >
              <PrinterIcon className="w-4 h-4 mr-1.5" />
              <span>Cetak / Unduh PDF</span>
            </Button>

            {canRevisiKprs && (
              isKprsPermGranted ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate('/mahasiswa/krs')}
                  className="font-bold text-[#0878C9] border-[#0878C9]/40 hover:bg-blue-50"
                  title="Izin KPRS telah disetujui DPA; ubah pilihan mata kuliah Anda"
                >
                  <EditIcon className="w-4 h-4 mr-1.5" />
                  <span>Lakukan Revisi KPRS</span>
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isKprsPermPending}
                  onClick={handleOpenKprsPermModal}
                  className="font-bold text-[#0878C9] border-[#0878C9]/40 hover:bg-blue-50"
                  title="Sebelum mengubah MK di masa KPRS, wajib meminta izin terlebih dahulu kepada Dosen Pembimbing"
                >
                  <EditIcon className="w-4 h-4 mr-1.5" />
                  <span>
                    {isKprsPermPending
                      ? 'Menunggu Izin KPRS DPA'
                      : student.kprsIzinStatus === 'DITOLAK'
                      ? 'Ajukan Ulang Izin KPRS'
                      : 'Ajukan Izin KPRS'}
                  </span>
                </Button>
              )
            )}
          </div>
        )}
      </div>

      {canRevisiKprs && (
        <div
          className={`print:hidden border rounded-2xl px-4 py-3 text-xs text-[#23364A] flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
            student.kprsIzinStatus === 'DITOLAK'
              ? 'bg-rose-50/80 border-rose-200'
              : isKprsPermGranted
              ? 'bg-[#DDF7F0]/60 border-[#20B5A0]/40'
              : 'bg-blue-50/70 border-blue-200/80'
          }`}
        >
          <span>
            {isKprsPermGranted ? (
              <>
                <strong>Izin KPRS Disetujui ({student.dpa}):</strong>{' '}
                {student.kprsIzinCatatan || 'Silakan klik '}
                <strong className="text-[#0878C9]">Lakukan Revisi KPRS</strong> untuk mengubah MK lalu ajukan validasi ulang ke DPA.
              </>
            ) : isKprsPermPending ? (
              <>
                <strong>Menunggu Persetujuan Izin KPRS:</strong> Permohonan izin Anda telah dikirim ke{' '}
                <strong>{student.dpa}</strong> dengan alasan &ldquo;{student.kprsIzinAlasan}&rdquo;.
              </>
            ) : student.kprsIzinStatus === 'DITOLAK' ? (
              <>
                <strong className="text-rose-700">Izin KPRS Ditolak ({student.dpa}):</strong>{' '}
                {student.kprsIzinCatatan || 'Perubahan belum diizinkan.'} KRS Anda tetap sah.
              </>
            ) : (
              <>
                <strong>Masa KPRS Aktif:</strong> Anda dapat langsung mencetak KRS Sah, atau klik{' '}
                <strong className="text-[#0878C9]">Ajukan Izin KPRS</strong> terlebih dahulu kepada{' '}
                <strong>{student.dpa}</strong> sebelum diizinkan menambah/menukar/menghapus MK.
              </>
            )}
          </span>
        </div>
      )}

      {!isSah ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 mx-auto flex items-center justify-center">
            {isPeriodeClosed ? <LockIcon className="w-6 h-6" /> : <ClockIcon className="w-6 h-6" />}
          </div>
          <h2 className="font-heading font-bold text-base text-[#23364A]">
            {student.statusKrs === 'ESKALASI_KAPRODI'
              ? 'Menunggu Validasi Kaprodi (Belum Bisa Absensi Kelas)'
              : 'Dokumen KRS Belum Sah — Belum Dapat Melakukan Absensi & Masuk Kelas'}
          </h2>
          <p className="text-xs text-slate-600 max-w-lg mx-auto leading-relaxed">
            {student.statusKrs === 'ESKALASI_KAPRODI' ? (
              'Permohonan pengesahan Anda sedang berada di antrean Kaprodi. Setelah disahkan oleh Kaprodi, dokumen KRS Sah otomatis terbit dan Anda diizinkan melakukan absensi kelas.'
            ) : isPeriodeBelumDibuka ? (
              <>
                Masa pengisian KRS belum dibuka (dimulai{' '}
                <strong className="text-[#0878C9]">{periode.tanggalMulai}</strong>). Dokumen KRS
                Sah akan diterbitkan setelah pengajuan KRS disahkan.
              </>
            ) : isPeriodeClosed ? (
              'Masa KRS & KPRS telah berakhir sehingga Dosen Wali tidak lagi berwenang memvalidasi. Agar bisa melakukan absensi dan masuk kelas, ajukan validasi langsung ke Kaprodi.'
            ) : (
              <>
                Status saat ini:{' '}
                <strong className="text-[#23364A]">
                  {STATUS_LABEL_MAP[student.statusKrs] || student.statusKrs}
                </strong>
                . Selesaikan pengisian dan lakukan perwalian agar divalidasi oleh Dosen Wali sebelum
                masa KRS &amp; KPRS berakhir ({periode.tanggalSelesai}).
              </>
            )}
          </p>

          <div className="pt-2 flex justify-center gap-2.5 flex-wrap">
            {isPeriodeClosed && student.statusKrs !== 'ESKALASI_KAPRODI' && selected.length > 0 ? (
              <button
                type="button"
                disabled={submitting}
                onClick={handleOpenBypassModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer"
              >
                <span>{submitting ? 'Mengirim...' : 'Minta Validasi ke Kaprodi'}</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </button>
            ) : !isPeriodeClosed ? (
              <Button variant="primary" size="sm" onClick={() => navigate('/mahasiswa/krs')}>
                <span>{isPeriodeBelumDibuka ? 'Tinjau Daftar Matkul' : 'Buka Pengisian KRS'}</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-6 sm:p-10 space-y-6 print:border-none print:shadow-none print:p-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b-2 border-[#23364A]">
            <div className="flex items-center gap-4">
              <img src={logoImg} alt="UTM" className="w-14 h-14 object-contain" />
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-slate-500">
                  Kementerian Pendidikan Tinggi, Sains, dan Teknologi
                </div>
                <h2 className="font-heading font-extrabold text-lg text-[#23364A]">
                  UNIVERSITAS TRUNOJOYO MADURA
                </h2>
                <div className="text-xs font-semibold text-[#0878C9]">
                  Kartu Rencana Studi (KRS) Resmi &bull; {periode.semester}
                </div>
              </div>
            </div>

            <div className="text-left sm:text-right text-xs">
              <div className="font-mono font-bold text-[#23364A]">{student.krsNumber}</div>
              <div className="text-[11px] text-[#178b7b] font-bold flex sm:justify-end items-center gap-1 mt-0.5">
                <ShieldCheckIcon className="w-3.5 h-3.5 shrink-0" /> Dokumen Sah Terverifikasi
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#F8FAFC] p-4 rounded-xl border border-slate-200/80">
            <div className="space-y-1.5">
              <div>
                <span className="text-slate-500 inline-block w-28">Nama Mahasiswa:</span>{' '}
                <strong className="text-[#23364A]">{student.nama}</strong>
              </div>
              <div>
                <span className="text-slate-500 inline-block w-28">NIM:</span>{' '}
                <strong className="font-mono text-[#0878C9]">{student.nim}</strong>
              </div>
              <div>
                <span className="text-slate-500 inline-block w-28">Program Studi:</span>{' '}
                <strong className="text-[#23364A]">{student.prodi}</strong>
              </div>
            </div>
            <div className="space-y-1.5">
              <div>
                <span className="text-slate-500 inline-block w-28">Dosen Wali (DPA):</span>{' '}
                <strong className="text-[#23364A]">{student.dpa}</strong>
              </div>
              <div>
                <span className="text-slate-500 inline-block w-28">IPK / Batas SKS:</span>{' '}
                <strong className="text-[#23364A]">
                  {student.ipk.toFixed(2)} ({student.sksMaks} SKS)
                </strong>
              </div>
              <div>
                <span className="text-slate-500 inline-block w-28">Jalur Pengesahan:</span>{' '}
                <strong className="text-[#178b7b]">{student.jalurPengesahan}</strong>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200/90 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-3 text-center">No</th>
                  <th className="py-3 px-3">Kode</th>
                  <th className="py-3 px-3">Nama Mata Kuliah</th>
                  <th className="py-3 px-3 text-center">SKS</th>
                  <th className="py-3 px-3 text-center">Kelas</th>
                  <th className="py-3 px-3">Jadwal &amp; Ruangan</th>
                  <th className="py-3 px-3">Dosen Pengampu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {selected.map((mk, idx) => (
                  <tr key={mk.id || mk.kode}>
                    <td className="py-2.5 px-3 text-center font-mono text-slate-500">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-[#0878C9]">{mk.kode}</td>
                    <td className="py-2.5 px-3 font-semibold text-[#23364A]">{mk.nama}</td>
                    <td className="py-2.5 px-3 text-center font-bold text-[#23364A]">{mk.sks}</td>
                    <td className="py-2.5 px-3 text-center font-bold text-[#23364A]">{mk.kelas}</td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {mk.hari}, {mk.jam} &bull; {mk.ruang}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{mk.pjmk}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[#F8FAFC] font-bold text-xs border-t border-slate-200">
                <tr>
                  <td colSpan={3} className="py-3 px-3 text-right text-slate-600">
                    Total SKS Diprogram:
                  </td>
                  <td className="py-3 px-3 text-center text-[#0878C9]">{totalSks} SKS</td>
                  <td colSpan={3} className="py-3 px-3 text-slate-500 font-normal">
                    Terdiri dari {selected.length} Mata Kuliah aktif
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-t border-slate-200 text-xs">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80">
              <QrCodeIcon className="w-12 h-12 text-[#23364A] shrink-0" />
              <div>
                <div className="font-bold text-[#23364A]">Validasi Digital SIAKAD</div>
                <div className="text-[11px] text-slate-500">Waktu Sah: {student.waktuSah}</div>
                <div className="text-[10px] font-mono text-[#178b7b] font-bold mt-0.5">
                  STATUS: SAH &amp; DIIZINKAN ABSENSI
                </div>
              </div>
            </div>

            <div className="text-left sm:text-right space-y-1">
              <div className="text-slate-500">Disahkan secara elektronik melalui:</div>
              <div className="font-heading font-extrabold text-sm text-[#0878C9]">
                {student.jalurPengesahan}
              </div>
              <div className="text-[11px] text-slate-500">
                {student.jalurPengesahan?.includes('Kaprodi')
                  ? `${student.kaprodiNama} (Kaprodi)`
                  : student.jalurPengesahan?.includes('Dosen Wali')
                  ? `${student.dpa} (Dosen Wali)`
                  : 'Engine Otomasi SIAKAD UTM'}
              </div>
            </div>
          </div>
        </div>
      )}

      <BypassRequestModal
        isOpen={isBypassModalOpen}
        onClose={() => setIsBypassModalOpen(false)}
        reason={bypassReason}
        onReasonChange={setBypassReason}
        onSubmit={handleRequestBypass}
        isSubmitting={submitting}
        error={bypassError}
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
        isSubmitting={submitting}
        error={kprsPermError}
      />
    </div>
  );
}
