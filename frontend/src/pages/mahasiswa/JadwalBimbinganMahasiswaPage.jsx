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
  CalendarIcon,
  ClockIcon,
  CheckCircleIcon,
  CheckIcon,
  MapPinIcon,
  VideoCameraIcon,
  CloseIcon,
  LockIcon,
  ShieldCheckIcon,
  DocumentTextIcon,
  EditIcon,
} from '../../assets/icon/IconSvg';
import { krsApi } from '../../service/krsApi';
import {
  mapDraftToStudentView,
  mapPeriodFromApi,
  mapBimbinganFromApi,
} from '../../utils/academicHelpers';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatTanggalDisplay(isoDateStr) {
  if (!isoDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoDateStr)) return isoDateStr;
  const [y, m, d] = isoDateStr.split('-').map(Number);
  return `${d} ${MONTH_NAMES[m - 1]} ${y}`;
}

function isWebUrl(str) {
  return typeof str === 'string' && /^https?:\/\//i.test(str.trim());
}

export default function JadwalBimbinganMahasiswaPage() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [schedules, setSchedules] = useState([]);
  const [student, setStudent] = useState(null);
  const [periode, setPeriode] = useState(null);
  const [modeFilter, setModeFilter] = useState('ALL');
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [topik, setTopik] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [draft, rawSchedules] = await Promise.all([
        krsApi.getDraft(),
        krsApi.getBimbinganSchedules(),
      ]);
      setStudent(mapDraftToStudentView(draft));
      setPeriode(mapPeriodFromApi(draft?.periode));
      setSchedules((rawSchedules || []).map(mapBimbinganFromApi));
    } catch (err) {
      setToastMsg({ message: err.message, type: 'danger' });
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

  const showToast = (message, type = 'success') => {
    setToastMsg({ message, type });
    setTimeout(() => setToastMsg((prev) => (prev?.message === message ? null : prev)), 4000);
  };

  const myDpaSchedules = useMemo(() => {
    return [...schedules].sort(
      (a, b) =>
        (a.tanggal || '').localeCompare(b.tanggal || '') ||
        (a.jamMulai || '').localeCompare(b.jamMulai || '')
    );
  }, [schedules]);

  const filteredSchedules = useMemo(() => {
    return myDpaSchedules.filter((s) => {
      const isOnline = s.mode.toLowerCase().includes('online');
      if (modeFilter === 'ONLINE') return isOnline;
      if (modeFilter === 'OFFLINE') return !isOnline;
      return true;
    });
  }, [myDpaSchedules, modeFilter]);

  if (loading || !student || !periode) {
    return <div className="h-72 rounded-2xl bg-slate-200/70 animate-pulse max-w-7xl mx-auto" />;
  }

  const navigate = (path) => {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const isKrsSah = student.statusKrs === 'KRS_SAH';
  const isPeriodeBelumDibuka = periode.status === 'BELUM_DIBUKA' || periode.fase === 'PRA_KRS';
  const isPeriodeClosed = periode.status === 'DITUTUP';
  const isEscalated = student.statusKrs === 'ESKALASI_KAPRODI';
  const isKprsPermActive = isKrsSah && (student.kprsIzinStatus === 'MENUNGGU_IZIN' || student.kprsIzinStatus === 'DIIZINKAN');
  const isRevisiKprs = Boolean(student.krsNumber) && periode.fase === 'KPRS' && (!isKrsSah || isKprsPermActive) && !isPeriodeClosed;
  const canManageBimbingan = (!isKrsSah || isKprsPermActive) && !isPeriodeBelumDibuka && !isPeriodeClosed && !isEscalated;
  const myBookingsCount = myDpaSchedules.filter((s) =>
    (s.terdaftar || []).some((m) => m.nim === student.nim)
  ).length;
  const availableSlotsCount = myDpaSchedules.filter(
    (s) => (s.terdaftar?.length || 0) < s.kuota
  ).length;

  const handleOpenBook = (slot) => {
    setSelectedSlot(slot);
    setTopik(
      student.statusKrs === 'REVISI_DPA'
        ? 'Konsultasi perbaikan & catatan revisi KRS'
        : 'Bimbingan rencana studi & validasi KRS semester berjalan'
    );
  };

  const handleConfirmBook = async (e) => {
    e.preventDefault();
    if (!selectedSlot) return;
    setBusy(true);
    try {
      await krsApi.bookBimbingan(selectedSlot.id, topik);
      const bookedSlot = selectedSlot;
      setSelectedSlot(null);
      showToast(
        `Reservasi bimbingan pada ${bookedSlot.hari}, ${formatTanggalDisplay(bookedSlot.tanggal)} (${bookedSlot.jamMulai}) berhasil dicatat.`
      );
      await loadData();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelBook = async (slot) => {
    setBusy(true);
    try {
      await krsApi.cancelBimbingan(slot.id);
      showToast(
        `Reservasi jadwal bimbingan ${slot.hari}, ${formatTanggalDisplay(slot.tanggal)} dibatalkan.`,
        'info'
      );
      await loadData();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyLink = async (slotId, linkText) => {
    try {
      await navigator.clipboard.writeText(linkText);
      setCopiedId(slotId);
      setTimeout(() => setCopiedId((prev) => (prev === slotId ? null : prev)), 2000);
    } catch {
      showToast('Gagal menyalin tautan otomatis. Silakan salin manual.', 'warning');
    }
  };

  return (
    <div className="space-y-5 w-full max-w-7xl mx-auto pb-12">
      {toastMsg && (
        <div className="fixed top-20 right-6 z-50 animate-fade-in max-w-md shadow-lg rounded-2xl overflow-hidden">
          <Alert variant={toastMsg.type} title="Jadwal Bimbingan DPA">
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

      <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-heading font-extrabold text-[#23364A]">
              Jadwal Bimbingan Akademik DPA
            </h1>
            <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded-full font-bold bg-[#DDF7F0] text-[#178b7b] border border-[#20B5A0]/30">
              <span className="w-2 h-2 rounded-full bg-[#20B5A0] animate-pulse" />
              Jadwal Siap &bull; Sinkron SIAKAD
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Dosen Wali: <strong className="text-[#23364A]">{student.dpa}</strong>
            <span className="mx-1.5 text-slate-300">&middot;</span>
            <strong className="text-[#0878C9]">{availableSlotsCount}</strong> dari {myDpaSchedules.length} sesi tersedia
            {myBookingsCount > 0 && (
              <>
                <span className="mx-1.5 text-slate-300">&middot;</span>
                <strong className="text-[#178b7b]">{myBookingsCount} Reservasi Aktif Anda</strong>
              </>
            )}
          </p>
        </div>

        <div className="shrink-0">
          <select
            aria-label="Filter Metode Bimbingan"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="px-3 py-2 text-xs font-semibold text-[#23364A] rounded-xl border border-slate-200 bg-[#F8FAFC] focus:outline-hidden focus:ring-2 focus:ring-[#0878C9]/25 cursor-pointer"
          >
            <option value="ALL">Semua Metode ({myDpaSchedules.length})</option>
            <option value="OFFLINE">Tatap Muka</option>
            <option value="ONLINE">Online (Meet / Zoom)</option>
          </select>
        </div>
      </div>

      {isKrsSah ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 border-l-4 border-l-[#20B5A0] p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#DDF7F0] text-[#178b7b] flex items-center justify-center shrink-0">
              <ShieldCheckIcon className="w-4 h-4" />
            </div>
            <div className="text-xs">
              <h2 className="font-heading font-bold text-[#23364A] text-sm">
                KRS Sudah Sah &mdash; Tidak Perlu Bimbingan PA Lagi
              </h2>
              <p className="text-slate-600 mt-0.5 leading-relaxed">
                KRS Anda sudah resmi disahkan. Anda dapat langsung mengunduh atau mencetak dokumen KRS Sah.
                {periode.status === 'AKTIF' && periode.fase === 'KPRS'
                  ? ' Bila ingin mengubah mata kuliah pada masa KPRS, klik Revisi KPRS (otomatis validasi ulang DPA tanpa perlu perwalian ulang).'
                  : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button variant="primary" size="sm" onClick={() => navigate('/mahasiswa/dokumen-krs')}>
              <DocumentTextIcon className="w-3.5 h-3.5 mr-1.5" />
              <span>Cetak KRS Sah</span>
            </Button>
            {periode.status === 'AKTIF' && periode.fase === 'KPRS' && (
              <Button variant="outline" size="sm" onClick={() => navigate('/mahasiswa/krs')}>
                <EditIcon className="w-3.5 h-3.5 mr-1.5" />
                <span>Revisi KPRS</span>
              </Button>
            )}
          </div>
        </div>
      ) : isPeriodeBelumDibuka ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 border-l-4 border-l-[#0878C9] p-4 shadow-2xs flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0878C9] flex items-center justify-center shrink-0">
            <ClockIcon className="w-4 h-4" />
          </div>
          <div className="text-xs">
            <h2 className="font-heading font-bold text-[#23364A] text-sm">
              Masa Pra-KRS &mdash; Jadwal Tersinkron, Pemesanan Dibuka Saat KRS Dimulai
            </h2>
            <p className="text-slate-600 mt-0.5 leading-relaxed">
              Anda sudah dapat meninjau jadwal bimbingan dari Dosen Wali. Pemesanan slot dibuka mulai{' '}
              <strong className="text-[#0878C9]">{periode.tanggalMulai}</strong>.
            </p>
          </div>
        </div>
      ) : isPeriodeClosed ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 border-l-4 border-l-rose-600 p-4 shadow-2xs flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <LockIcon className="w-4 h-4" />
          </div>
          <div className="text-xs">
            <h2 className="font-heading font-bold text-[#23364A] text-sm">
              Masa KRS &amp; KPRS Berakhir &mdash; Reservasi Bimbingan PA Ditutup
            </h2>
            <p className="text-slate-600 mt-0.5 leading-relaxed">
              Periode pengisian telah ditutup dan hak validasi dialihkan kepada <strong>Kaprodi</strong>. Pemesanan maupun pembatalan slot bimbingan tidak lagi tersedia.
            </p>
          </div>
        </div>
      ) : isEscalated ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 border-l-4 border-l-amber-500 p-4 shadow-2xs flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <LockIcon className="w-4 h-4" />
          </div>
          <div className="text-xs">
            <h2 className="font-heading font-bold text-[#23364A] text-sm">
              Berkas Sedang Diproses Kaprodi &mdash; Reservasi Bimbingan Dinonaktifkan
            </h2>
            <p className="text-slate-600 mt-0.5 leading-relaxed">
              Pengesahan KRS Anda berada di antrean Kaprodi sehingga pengisian maupun bimbingan DPA tidak aktif.
            </p>
          </div>
        </div>
      ) : isRevisiKprs ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 border-l-4 border-l-[#0878C9] p-4 shadow-2xs flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0878C9] flex items-center justify-center shrink-0">
            <CheckCircleIcon className="w-4 h-4" />
          </div>
          <div className="text-xs">
            <h2 className="font-heading font-bold text-[#23364A] text-sm">
              Mode KPRS &mdash; Perizinan &amp; Validasi Dosen Wali
            </h2>
            <p className="text-slate-600 mt-0.5 leading-relaxed">
              Perubahan mata kuliah saat KPRS wajib memperoleh izin dari Dosen Pembimbing terlebih dahulu (melalui portal KRS atau konsultasi pada slot di bawah bila diperlukan) sebelum divalidasi ulang.
            </p>
          </div>
        </div>
      ) : null}

      {filteredSchedules.length === 0 ? (
        <div className="py-14 text-center bg-white rounded-2xl border border-dashed border-slate-300 p-8 space-y-2">
          <CalendarIcon className="w-10 h-10 text-slate-300 mx-auto" />
          <div className="font-bold text-[#23364A] text-sm">
            {myDpaSchedules.length === 0
              ? 'Belum Ada Slot Jadwal dari DPA'
              : 'Tidak Ada Jadwal untuk Metode Ini'}
          </div>
          <p className="text-xs text-slate-500">
            {myDpaSchedules.length === 0
              ? 'Menunggu Dosen Pembimbing Akademik mengatur jadwal bimbingan di SIAKAD.'
              : 'Pilih metode lain pada dropdown filter di atas.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSchedules.map((slot) => {
            const terdaftar = slot.terdaftar || [];
            const myBooking = terdaftar.find((m) => m.nim === student.nim);
            const isBookedByMe = Boolean(myBooking);
            const isFull = terdaftar.length >= slot.kuota;
            const remaining = Math.max(0, slot.kuota - terdaftar.length);
            const isOnline = slot.mode.toLowerCase().includes('online');
            const locDisplay = slot.linkMeet || slot.lokasi;
            const hasUrl = isWebUrl(locDisplay);
            const quotaPct = slot.kuota > 0 ? Math.min(100, Math.round((terdaftar.length / slot.kuota) * 100)) : 0;

            return (
              <div
                key={slot.id}
                className={`bg-white rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-4 transition-all ${
                  isBookedByMe
                    ? 'border-[#20B5A0]/70 ring-1 ring-[#20B5A0]/20'
                    : 'border-slate-200/90 hover:border-slate-300'
                }`}
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                        isOnline ? 'bg-blue-50 text-[#0878C9]' : 'bg-slate-100 text-[#23364A]'
                      }`}
                    >
                      {isOnline ? (
                        <VideoCameraIcon className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <MapPinIcon className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{slot.mode}</span>
                    </span>

                    {isBookedByMe ? (
                      <Badge variant="success" size="xs">
                        <CheckCircleIcon className="w-3 h-3" /> Terdaftar
                      </Badge>
                    ) : isFull ? (
                      <Badge variant="danger" size="xs">Kuota Penuh</Badge>
                    ) : (
                      <Badge variant="primary" size="xs">Sisa {remaining} Kursi</Badge>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="font-heading font-extrabold text-base text-[#23364A]">
                      {slot.hari}, {formatTanggalDisplay(slot.tanggal)}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#0878C9]">
                      <ClockIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {slot.jamMulai} &ndash; {slot.jamSelesai} WIB
                      </span>
                    </div>

                    {hasUrl ? (
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <a
                          href={locDisplay}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-medium text-[#0878C9] hover:underline truncate"
                          title={locDisplay}
                        >
                          {locDisplay}
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(slot.id, locDisplay)}
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-md border border-slate-200 bg-[#F8FAFC] hover:bg-blue-50 hover:text-[#0878C9] text-slate-600 shrink-0 cursor-pointer transition-colors"
                        >
                          {copiedId === slot.id ? (
                            <span className="inline-flex items-center gap-1 text-[#178b7b]">
                              <CheckIcon className="w-3 h-3" /> Tersalin
                            </span>
                          ) : (
                            'Salin Link'
                          )}
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-600 pt-0.5">{locDisplay}</p>
                    )}
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500">Terisi:</span>
                      <span className="font-mono font-bold text-[#23364A]">
                        {terdaftar.length} / {slot.kuota} Mahasiswa
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isBookedByMe ? 'bg-[#20B5A0]' : isFull ? 'bg-rose-600' : 'bg-[#0878C9]'
                        }`}
                        style={{ width: `${quotaPct}%` }}
                      />
                    </div>
                  </div>

                  {isBookedByMe && (
                    <div className="p-3 rounded-xl bg-[#DDF7F0]/45 border border-[#20B5A0]/30 text-[11px] space-y-1">
                      <div className="flex items-center justify-between text-[#178b7b] font-bold">
                        <span>Topik Konsultasi Anda</span>
                        <span className="font-mono font-medium text-[10px]">
                          {myBooking.waktuDaftar}
                        </span>
                      </div>
                      <p className="text-[#23364A] leading-relaxed">{myBooking.topik}</p>
                    </div>
                  )}
                </div>

                <div className="pt-1">
                  {isBookedByMe ? (
                    <Button
                      variant="danger"
                      size="sm"
                      fullWidth
                      disabled={busy || !canManageBimbingan}
                      onClick={() => handleCancelBook(slot)}
                    >
                      {!canManageBimbingan ? 'Terkunci (Selesai / Tutup)' : 'Batalkan Reservasi'}
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      fullWidth
                      disabled={isFull || busy || !canManageBimbingan}
                      onClick={() => handleOpenBook(slot)}
                    >
                      {isKrsSah
                        ? 'KRS Sudah Sah'
                        : !canManageBimbingan
                        ? 'Reservasi Ditutup'
                        : isFull
                        ? 'Kuota Sesi Penuh'
                        : 'Daftar Sesi Bimbingan'}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal isOpen={Boolean(selectedSlot)} onClose={() => setSelectedSlot(null)} maxWidth="max-w-md">
        {selectedSlot && (
          <form onSubmit={handleConfirmBook} className="flex flex-col flex-1 min-h-0">
            <ModalHeader
              title="Reservasi Sesi Bimbingan DPA"
              subtitle={`${selectedSlot.hari}, ${formatTanggalDisplay(selectedSlot.tanggal)} • ${selectedSlot.jamMulai}–${selectedSlot.jamSelesai} WIB`}
              onClose={() => setSelectedSlot(null)}
            />
            <ModalBody className="p-6 space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80 space-y-1">
                <div className="text-[11px] font-bold text-[#0878C9] uppercase tracking-wider">
                  {selectedSlot.mode}
                </div>
                <div className="text-slate-700 font-medium break-all">
                  {selectedSlot.linkMeet || selectedSlot.lokasi}
                </div>
              </div>
              <div>
                <label className="block font-bold text-[#23364A] mb-1">
                  Pokok / Topik Konsultasi Bimbingan *
                </label>
                <textarea
                  rows={3}
                  required
                  value={topik}
                  onChange={(e) => setTopik(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0878C9]/20"
                  placeholder="Tuliskan hal yang ingin dikonsultasikan dengan Dosen Wali..."
                />
              </div>
            </ModalBody>
            <ModalFooter className="gap-2 bg-[#F8FAFC] border-t border-slate-200">
              <Button type="button" variant="outline" size="sm" onClick={() => setSelectedSlot(null)}>
                Batal
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={busy}>
                Konfirmasi Reservasi
              </Button>
            </ModalFooter>
          </form>
        )}
      </Modal>
    </div>
  );
}
