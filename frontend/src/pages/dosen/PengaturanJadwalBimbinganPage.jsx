import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Button,
  Badge,
  Drawer,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Alert,
} from '../../components/ui';
import {
  CalendarIcon,
  PlusIcon,
  ClockIcon,
  CheckCircleIcon,
  MapPinIcon,
  UsersIcon,
  TrashIcon,
  CloseIcon,
  VideoCameraIcon,
  AlertTriangleIcon,
  EditIcon,
  ChevronRightIcon,
  CheckIcon,
} from '../../assets/icon/IconSvg';
import { dosenApi } from '../../service/dosenApi';
import { mapBimbinganFromApi } from '../../utils/academicHelpers';

const DEFAULT_OFFLINE_LOC = 'Ruang Dosen TI Lt. 2';
const DEFAULT_ONLINE_LINK = 'https://meet.trunojoyo.ac.id/dpa-utm';
const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function parseLocalDate(isoDateStr) {
  if (!isoDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoDateStr)) return null;
  const [y, m, d] = isoDateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatTanggalDisplay(isoDateStr) {
  const dt = parseLocalDate(isoDateStr);
  if (!dt) return isoDateStr;
  return `${dt.getDate()} ${MONTH_NAMES[dt.getMonth()]} ${dt.getFullYear()}`;
}

function isWebUrl(str) {
  return typeof str === 'string' && /^https?:\/\//i.test(str.trim());
}

const EMPTY_FORM = {
  hari: 'Kamis',
  tanggal: '2024-09-12',
  jamMulai: '09:00',
  jamSelesai: '11:00',
  mode: 'Tatap Muka',
  lokasi: DEFAULT_OFFLINE_LOC,
  kuota: 5,
};

export default function PengaturanJadwalBimbinganPage() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [schedules, setSchedules] = useState([]);
  const [modeFilter, setModeFilter] = useState('ALL');
  const [detailSlotId, setDetailSlotId] = useState(null);
  const [isFormDrawerOpen, setIsFormDrawerOpen] = useState(false);
  const [editingSlotId, setEditingSlotId] = useState(null);
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState(null);
  const [formSlot, setFormSlot] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const list = await dosenApi.getBimbinganSchedules();
      setSchedules((list || []).map(mapBimbinganFromApi));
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

  const detailSlot = useMemo(
    () => schedules.find((s) => s.id === detailSlotId) || null,
    [schedules, detailSlotId]
  );

  const editingSlot = useMemo(
    () => schedules.find((s) => s.id === editingSlotId) || null,
    [schedules, editingSlotId]
  );

  const offlineCount = useMemo(
    () => schedules.filter((s) => !s.mode.toLowerCase().includes('online')).length,
    [schedules]
  );
  const onlineCount = useMemo(
    () => schedules.filter((s) => s.mode.toLowerCase().includes('online')).length,
    [schedules]
  );

  const filteredSchedules = useMemo(() => {
    return schedules.filter((s) => {
      const isOnline = s.mode.toLowerCase().includes('online');
      if (modeFilter === 'OFFLINE') return !isOnline;
      if (modeFilter === 'ONLINE') return isOnline;
      return true;
    });
  }, [schedules, modeFilter]);

  if (loading) {
    return <div className="h-72 rounded-2xl bg-slate-200/70 animate-pulse max-w-7xl mx-auto" />;
  }

  const totalKuota = schedules.reduce((s, item) => s + (item.kuota || 0), 0);
  const totalTerdaftar = schedules.reduce((s, item) => s + (item.terdaftar?.length || 0), 0);
  const availableSlotsCount = schedules.filter((s) => (s.terdaftar?.length || 0) < s.kuota).length;

  const handleOpenCreate = () => {
    setEditingSlotId(null);
    setFormSlot(EMPTY_FORM);
    setFormError('');
    setIsFormDrawerOpen(true);
  };

  const handleOpenEdit = (slot) => {
    setEditingSlotId(slot.id);
    setFormSlot({
      hari: slot.hari,
      tanggal: slot.tanggal,
      jamMulai: slot.jamMulai,
      jamSelesai: slot.jamSelesai,
      mode: slot.mode,
      lokasi: slot.linkMeet || slot.lokasi,
      kuota: slot.kuota,
    });
    setFormError('');
    setDetailSlotId(null);
    setIsFormDrawerOpen(true);
  };

  const handleTanggalChange = (val) => {
    const parsed = parseLocalDate(val);
    const hari = parsed ? DAY_NAMES[parsed.getDay()] : formSlot.hari;
    setFormSlot((prev) => ({ ...prev, tanggal: val, hari }));
  };

  const handleModeChange = (nextMode) => {
    setFormSlot((prev) => {
      const isNextOnline = nextMode.toLowerCase().includes('online');
      const isCurrEmptyOrDefault =
        !prev.lokasi.trim() ||
        prev.lokasi === DEFAULT_OFFLINE_LOC ||
        prev.lokasi === DEFAULT_ONLINE_LINK;

      return {
        ...prev,
        mode: nextMode,
        lokasi: isCurrEmptyOrDefault
          ? isNextOnline
            ? DEFAULT_ONLINE_LINK
            : DEFAULT_OFFLINE_LOC
          : prev.lokasi,
      };
    });
  };

  const handleSaveSlot = async (e) => {
    e.preventDefault();
    setFormError('');

    if (formSlot.jamSelesai <= formSlot.jamMulai) {
      setFormError('Jam selesai harus lebih akhir daripada jam mulai.');
      return;
    }

    const trimmedLokasi = formSlot.lokasi.trim();
    if (!trimmedLokasi) {
      setFormError('Lokasi ruangan atau tautan meeting wajib diisi.');
      return;
    }

    const minQuota = editingSlot ? (editingSlot.terdaftar || []).length : 1;
    const numericQuota = parseInt(formSlot.kuota, 10);
    if (isNaN(numericQuota) || numericQuota < minQuota) {
      setFormError(
        editingSlot && minQuota > 0
          ? `Kuota tidak boleh kurang dari jumlah mahasiswa yang sudah terdaftar (${minQuota} Mhs).`
          : 'Kuota minimal adalah 1 mahasiswa.'
      );
      return;
    }

    setBusy(true);
    try {
      const payload = {
        hari: formSlot.hari,
        tanggal: formSlot.tanggal,
        jam_mulai: formSlot.jamMulai,
        jam_selesai: formSlot.jamSelesai,
        mode: formSlot.mode,
        lokasi: trimmedLokasi,
        link_meet: formSlot.mode.toLowerCase().includes('online') ? trimmedLokasi : '',
        kuota: numericQuota,
      };

      if (editingSlotId) {
        await dosenApi.updateBimbingan(editingSlotId, payload);
        showToast(
          `Perubahan jadwal ${formSlot.hari}, ${formatTanggalDisplay(formSlot.tanggal)} (${formSlot.jamMulai}–${formSlot.jamSelesai}) tersinkron ke SIAKAD Mahasiswa.`
        );
      } else {
        await dosenApi.createBimbingan(payload);
        showToast(
          `Slot bimbingan ${formSlot.hari}, ${formatTanggalDisplay(formSlot.tanggal)} (${formSlot.jamMulai}–${formSlot.jamSelesai}) disimpan dan tersinkron ke SIAKAD Mahasiswa.`
        );
      }
      setIsFormDrawerOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSlot = async (slot) => {
    if ((slot.terdaftar || []).length > 0) {
      setConfirmDeleteSlot(slot);
      return;
    }
    setBusy(true);
    try {
      await dosenApi.deleteBimbingan(slot.id);
      if (detailSlotId === slot.id) setDetailSlotId(null);
      showToast(`Slot bimbingan ${slot.hari}, ${formatTanggalDisplay(slot.tanggal)} telah dihapus.`, 'info');
      await loadData();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeleteSlot = async () => {
    if (!confirmDeleteSlot) return;
    setBusy(true);
    try {
      await dosenApi.deleteBimbingan(confirmDeleteSlot.id);
      if (detailSlotId === confirmDeleteSlot.id) setDetailSlotId(null);
      showToast(
        `Slot bimbingan ${confirmDeleteSlot.hari}, ${formatTanggalDisplay(confirmDeleteSlot.tanggal)} berhasil dibatalkan.`,
        'info'
      );
      setConfirmDeleteSlot(null);
      await loadData();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyLink = (id, text) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  const minEditQuota = editingSlot ? Math.max(1, (editingSlot.terdaftar || []).length) : 1;

  return (
    <div className="space-y-6 w-full max-w-7xl mx-auto pb-12">
      {toastMsg && (
        <div className="fixed top-20 right-6 z-50 animate-fade-in max-w-md shadow-lg rounded-2xl overflow-hidden">
          <Alert variant={toastMsg.type} title="Sinkronisasi Jadwal SIAKAD">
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2.5 mb-1 flex-wrap">
              <h1 className="text-xl font-heading font-extrabold text-[#23364A] tracking-tight">
                Pengaturan Jadwal Bimbingan PA
              </h1>
              <Badge variant="success" size="xs">
                <CheckCircleIcon className="w-3 h-3 shrink-0" />
                <span>Tersinkronisasi SIAKAD</span>
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>
                <strong className="text-[#23364A]">{schedules.length}</strong> Sesi Terjadwal
              </span>
              <span className="text-slate-300">&bull;</span>
              <span>
                <strong className="text-[#0878C9]">{totalTerdaftar} / {totalKuota}</strong> Kuota Terisi
              </span>
              <span className="text-slate-300">&bull;</span>
              <span>Klik kartu sesi untuk melihat daftar mahasiswa terdaftar</span>
            </div>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenCreate}
            className="shrink-0 self-start sm:self-auto"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Buat Jadwal Baru</span>
          </Button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl self-start">
            {[
              { id: 'ALL', label: `Semua Sesi (${schedules.length})` },
              { id: 'OFFLINE', label: `Tatap Muka (${offlineCount})` },
              { id: 'ONLINE', label: `Online (${onlineCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setModeFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  modeFilter === tab.id
                    ? 'bg-white text-[#0878C9] shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-[#23364A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="text-xs text-slate-500">
            <strong className="text-[#178b7b]">{availableSlotsCount}</strong> sesi masih memiliki kuota tersedia
          </div>
        </div>
      </div>

      {schedules.length === 0 ? (
        <div className="py-16 text-center bg-white rounded-2xl border border-dashed border-slate-300 p-8 space-y-3">
          <CalendarIcon className="w-10 h-10 text-slate-300 mx-auto" />
          <div className="font-bold text-[#23364A] text-sm">Belum Ada Slot Jadwal Bimbingan</div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Tambahkan jadwal konsultasi agar mahasiswa bimbingan dapat melihat jadwal siap dan mendaftar bimbingan rencana studi.
          </p>
          <Button variant="primary" size="sm" onClick={handleOpenCreate}>
            <PlusIcon className="w-4 h-4" />
            <span>Buat Slot Pertama</span>
          </Button>
        </div>
      ) : filteredSchedules.length === 0 ? (
        <div className="py-12 text-center bg-white rounded-2xl border border-slate-200/90 p-6 space-y-2">
          <CalendarIcon className="w-8 h-8 text-slate-300 mx-auto" />
          <div className="font-bold text-[#23364A] text-sm">Tidak Ada Sesi pada Kategori Ini</div>
          <p className="text-xs text-slate-500">
            Coba pilih filter metode lain atau buat jadwal bimbingan baru.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSchedules.map((slot) => {
            const bookedCount = (slot.terdaftar || []).length;
            const quotaPercent = slot.kuota > 0 ? Math.min(100, Math.round((bookedCount / slot.kuota) * 100)) : 0;
            const isFull = bookedCount >= slot.kuota;
            const isOnline = slot.mode.toLowerCase().includes('online');

            return (
              <div
                key={slot.id}
                role="button"
                tabIndex={0}
                onClick={() => setDetailSlotId(slot.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setDetailSlotId(slot.id);
                  }
                }}
                className="group bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:border-[#0878C9]/45 hover:shadow-xs transition-all overflow-hidden flex flex-col justify-between cursor-pointer text-left"
              >
                <div className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge variant={isOnline ? 'success' : 'primary'} size="xs">
                        {isOnline ? <VideoCameraIcon className="w-3 h-3 shrink-0" /> : <MapPinIcon className="w-3 h-3 shrink-0" />}
                        <span>{isOnline ? 'Online' : 'Tatap Muka'}</span>
                      </Badge>
                      <Badge variant={isFull ? 'danger' : 'neutral'} size="xs">
                        {isFull ? 'Kuota Penuh' : `Sisa ${slot.kuota - bookedCount} Kursi`}
                      </Badge>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenEdit(slot);
                        }}
                        title="Edit Jadwal & Tempat / Link Meet"
                        aria-label={`Edit jadwal ${slot.hari}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#0878C9] hover:bg-blue-50 transition-colors cursor-pointer"
                      >
                        <EditIcon className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteSlot(slot);
                        }}
                        title="Hapus Sesi Bimbingan"
                        aria-label={`Hapus jadwal ${slot.hari}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="font-heading font-extrabold text-[#23364A] text-base group-hover:text-[#0878C9] transition-colors">
                      {slot.hari}, {formatTanggalDisplay(slot.tanggal)}
                    </h2>
                    <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#0878C9]">
                      <ClockIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{slot.jamMulai} &ndash; {slot.jamSelesai} WIB</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 pt-0.5">
                      {isOnline ? (
                        <VideoCameraIcon className="w-3.5 h-3.5 text-[#178b7b] shrink-0" />
                      ) : (
                        <MapPinIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <span className="truncate" title={slot.linkMeet || slot.lokasi}>
                        {slot.linkMeet || slot.lokasi}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 flex items-center gap-1.5">
                        <UsersIcon className="w-3.5 h-3.5 text-slate-400" />
                        <span>Peserta Terdaftar</span>
                      </span>
                      <span className="font-mono font-bold text-[#23364A]">
                        {bookedCount} / {slot.kuota} Mhs
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isFull ? 'bg-rose-500' : 'bg-[#0878C9]'
                        }`}
                        style={{ width: `${quotaPercent}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3 bg-[#F8FAFC] border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-[11px] text-slate-400 truncate pr-2">
                    Sinkron: {slot.syncedAt}
                  </span>
                  <span className="font-bold text-[#0878C9] inline-flex items-center gap-1 shrink-0 group-hover:translate-x-0.5 transition-transform">
                    <span>Detail &amp; Peserta ({bookedCount})</span>
                    <ChevronRightIcon className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Drawer isOpen={Boolean(detailSlot)} onClose={() => setDetailSlotId(null)} maxWidth="max-w-lg">
        {detailSlot && (
          <div className="flex flex-col flex-1 min-h-0">
            <DrawerHeader
              title="Detail Sesi & Peserta Bimbingan"
              subtitle={`${detailSlot.hari}, ${formatTanggalDisplay(detailSlot.tanggal)} • ${detailSlot.jamMulai}–${detailSlot.jamSelesai} WIB`}
              icon={<CalendarIcon className="w-5 h-5 text-[#0878C9]" />}
              onClose={() => setDetailSlotId(null)}
            />

            <DrawerBody className="p-6 space-y-5">
              <div className="bg-[#F8FAFC] border border-slate-200/80 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <Badge
                      variant={detailSlot.mode.toLowerCase().includes('online') ? 'success' : 'primary'}
                      size="xs"
                    >
                      {detailSlot.mode}
                    </Badge>
                    <Badge
                      variant={(detailSlot.terdaftar || []).length >= detailSlot.kuota ? 'danger' : 'neutral'}
                      size="xs"
                    >
                      {(detailSlot.terdaftar || []).length} / {detailSlot.kuota} Mahasiswa
                    </Badge>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenEdit(detailSlot)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0878C9] hover:text-[#076bb3] cursor-pointer"
                  >
                    <EditIcon className="w-3.5 h-3.5" />
                    <span>Edit Jadwal</span>
                  </button>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-xl p-3 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                    {detailSlot.mode.toLowerCase().includes('online')
                      ? 'Tautan Meeting Bimbingan'
                      : 'Lokasi Ruangan Bimbingan'}
                  </span>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {detailSlot.mode.toLowerCase().includes('online') ? (
                        <VideoCameraIcon className="w-4 h-4 text-[#178b7b] shrink-0" />
                      ) : (
                        <MapPinIcon className="w-4 h-4 text-[#0878C9] shrink-0" />
                      )}
                      {isWebUrl(detailSlot.linkMeet || detailSlot.lokasi) ? (
                        <a
                          href={detailSlot.linkMeet || detailSlot.lokasi}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold text-[#0878C9] hover:underline truncate"
                        >
                          {detailSlot.linkMeet || detailSlot.lokasi}
                        </a>
                      ) : (
                        <span className="text-xs font-semibold text-[#23364A] truncate">
                          {detailSlot.lokasi}
                        </span>
                      )}
                    </div>

                    {isWebUrl(detailSlot.linkMeet || detailSlot.lokasi) && (
                      <button
                        type="button"
                        onClick={() => handleCopyLink(detailSlot.id, detailSlot.linkMeet || detailSlot.lokasi)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold shrink-0 cursor-pointer transition-colors"
                      >
                        {copiedId === detailSlot.id ? 'Tersalin' : 'Salin Link'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="text-[11px] text-slate-400 flex items-center justify-between">
                  <span>Terakhir sinkron SIAKAD</span>
                  <span className="font-mono">{detailSlot.syncedAt}</span>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-heading font-bold text-[#23364A] flex items-center gap-2">
                    <UsersIcon className="w-4 h-4 text-[#0878C9]" />
                    <span>Daftar Mahasiswa Terdaftar ({(detailSlot.terdaftar || []).length})</span>
                  </h3>
                  <span className="text-xs text-slate-500">
                    Sisa kuota: <strong className="text-[#23364A]">{Math.max(0, detailSlot.kuota - (detailSlot.terdaftar || []).length)}</strong>
                  </span>
                </div>

                {(detailSlot.terdaftar || []).length === 0 ? (
                  <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-1">
                    <UsersIcon className="w-7 h-7 text-slate-300 mx-auto" />
                    <p className="text-xs font-semibold text-slate-600">
                      Belum ada mahasiswa yang mendaftar di sesi ini.
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Mahasiswa bimbingan dapat langsung melakukan reservasi melalui portal mereka.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {detailSlot.terdaftar.map((mhs, idx) => (
                      <div
                        key={mhs.nim}
                        className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-2xs space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="w-6 h-6 rounded-full bg-blue-50 text-[#0878C9] font-bold text-[11px] flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <div>
                              <div className="font-bold text-[#23364A] text-xs sm:text-sm">
                                {mhs.nama}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500">
                                NIM {mhs.nim}
                              </div>
                            </div>
                          </div>
                          {mhs.waktuDaftar && (
                            <span className="text-[10px] font-mono text-slate-400 shrink-0">
                              {mhs.waktuDaftar}
                            </span>
                          )}
                        </div>

                        <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-slate-200/60 text-xs text-slate-600 leading-relaxed">
                          <span className="font-semibold text-[#23364A]">Topik: </span>
                          {mhs.topik}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </DrawerBody>

            <DrawerFooter className="justify-between gap-2.5 bg-[#F8FAFC] border-t border-slate-200">
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={busy}
                onClick={() => handleDeleteSlot(detailSlot)}
              >
                <TrashIcon className="w-3.5 h-3.5" />
                <span>Hapus Sesi</span>
              </Button>

              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setDetailSlotId(null)}>
                  Tutup
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => handleOpenEdit(detailSlot)}
                >
                  <EditIcon className="w-3.5 h-3.5" />
                  <span>Edit Jadwal &amp; Tempat</span>
                </Button>
              </div>
            </DrawerFooter>
          </div>
        )}
      </Drawer>

      <Drawer isOpen={isFormDrawerOpen} onClose={() => setIsFormDrawerOpen(false)} maxWidth="max-w-md">
        <form onSubmit={handleSaveSlot} className="flex flex-col flex-1 min-h-0">
          <DrawerHeader
            title={editingSlotId ? 'Edit Jadwal & Lokasi Bimbingan' : 'Buat Jadwal Bimbingan Baru'}
            subtitle={
              editingSlotId
                ? 'Perubahan jadwal atau link meet langsung tersinkron ke mahasiswa'
                : 'Otomatis Tersinkronisasi ke SIAKAD Mahasiswa'
            }
            icon={editingSlotId ? <EditIcon className="w-5 h-5 text-[#0878C9]" /> : <CalendarIcon className="w-5 h-5 text-[#0878C9]" />}
            onClose={() => setIsFormDrawerOpen(false)}
          />

          <DrawerBody className="p-6 space-y-4">
            {formError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tanggal Bimbingan *
                </label>
                <input
                  type="date"
                  required
                  value={formSlot.tanggal}
                  onChange={(e) => handleTanggalChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-mono font-semibold focus:outline-none focus:border-[#0878C9]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Hari</label>
                <input
                  type="text"
                  required
                  value={formSlot.hari}
                  onChange={(e) => setFormSlot({ ...formSlot, hari: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 font-semibold text-[#23364A] focus:outline-none focus:border-[#0878C9]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Jam Mulai *</label>
                <input
                  type="time"
                  required
                  value={formSlot.jamMulai}
                  onChange={(e) => setFormSlot({ ...formSlot, jamMulai: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-mono focus:outline-none focus:border-[#0878C9]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Jam Selesai *</label>
                <input
                  type="time"
                  required
                  value={formSlot.jamSelesai}
                  onChange={(e) => setFormSlot({ ...formSlot, jamSelesai: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-mono focus:outline-none focus:border-[#0878C9]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Metode Pelaksanaan *
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                {['Tatap Muka', 'Online (Meet / Zoom)'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleModeChange(m)}
                    className={`py-2 px-3 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                      formSlot.mode === m
                        ? 'bg-white text-[#0878C9] shadow-2xs'
                        : 'text-slate-600 hover:text-[#23364A]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {formSlot.mode.includes('Online')
                  ? 'Tautan Video Conference (Meet / Zoom) *'
                  : 'Lokasi Ruangan Bimbingan *'}
              </label>
              <input
                type="text"
                required
                value={formSlot.lokasi}
                placeholder={
                  formSlot.mode.includes('Online')
                    ? 'https://meet.google.com/xxx-yyyy-zzz'
                    : 'Contoh: Ruang Dosen TI Lt. 2'
                }
                onChange={(e) => setFormSlot({ ...formSlot, lokasi: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#0878C9]"
              />
              {formSlot.mode.includes('Online') && (
                <p className="text-[11px] text-slate-400 mt-1">
                  Gunakan URL lengkap (diawali <code className="font-mono text-slate-500">https://</code>) agar mahasiswa dapat langsung membuka tautan.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Kuota Mahasiswa per Sesi *
              </label>
              <input
                type="number"
                min={minEditQuota}
                max={30}
                required
                value={formSlot.kuota}
                onChange={(e) => setFormSlot({ ...formSlot, kuota: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-bold focus:outline-none focus:border-[#0878C9]"
              />
              {editingSlot && (editingSlot.terdaftar || []).length > 0 && (
                <p className="text-[11px] text-slate-500 mt-1">
                  Minimal {editingSlot.terdaftar.length} kursi sesuai jumlah mahasiswa yang sudah terdaftar.
                </p>
              )}
            </div>
          </DrawerBody>

          <DrawerFooter className="gap-2.5 bg-[#F8FAFC] border-t border-slate-200">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsFormDrawerOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={busy}>
              <CheckIcon className="w-3.5 h-3.5" />
              <span>{editingSlotId ? 'Simpan Perubahan' : 'Simpan & Sinkronkan'}</span>
            </Button>
          </DrawerFooter>
        </form>
      </Drawer>

      <Modal
        isOpen={Boolean(confirmDeleteSlot)}
        onClose={() => setConfirmDeleteSlot(null)}
        maxWidth="max-w-md"
      >
        {confirmDeleteSlot && (
          <>
            <ModalHeader
              title="Batalkan Jadwal Bimbingan?"
              subtitle={`${confirmDeleteSlot.hari}, ${formatTanggalDisplay(confirmDeleteSlot.tanggal)} • ${confirmDeleteSlot.jamMulai}–${confirmDeleteSlot.jamSelesai}`}
              icon={<AlertTriangleIcon className="w-5 h-5 text-rose-600" />}
              onClose={() => setConfirmDeleteSlot(null)}
            />
            <ModalBody className="p-6 space-y-3 text-xs text-slate-600">
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 leading-relaxed">
                Sudah terdapat <strong>{(confirmDeleteSlot.terdaftar || []).length} mahasiswa bimbingan</strong> yang terdaftar pada sesi ini. Pembatalan akan menghapus slot dari sinkronisasi SIAKAD mahasiswa.
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {(confirmDeleteSlot.terdaftar || []).map((m) => (
                  <div key={m.nim} className="text-[11px] bg-[#F8FAFC] px-3 py-2 rounded-lg border border-slate-200 flex items-center justify-between">
                    <span className="font-semibold text-[#23364A]">{m.nama}</span>
                    <span className="font-mono text-slate-500">{m.nim}</span>
                  </div>
                ))}
              </div>
            </ModalBody>
            <ModalFooter className="gap-2 bg-[#F8FAFC] border-t border-slate-200">
              <Button variant="outline" size="sm" onClick={() => setConfirmDeleteSlot(null)}>
                Pertahankan Jadwal
              </Button>
              <Button variant="danger" size="sm" isLoading={busy} onClick={handleConfirmDeleteSlot}>
                Ya, Batalkan Sesi
              </Button>
            </ModalFooter>
          </>
        )}
      </Modal>
    </div>
  );
}
