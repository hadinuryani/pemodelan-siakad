import React from 'react';
import {
  Alert,
  Button,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from '../ui';

/** Modal pengajuan perizinan kepada Dosen Pembimbing sebelum perubahan KPRS. */
export default function KprsPermissionModal({
  isOpen,
  onClose,
  reason,
  onReasonChange,
  onSubmit,
  dpaName = 'Dosen Pembimbing Akademik',
  isSubmitting = false,
  error = '',
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidth="max-w-md">
      <ModalHeader
        title="Ajukan Izin Perubahan KPRS ke DPA"
        subtitle={`Perizinan wajib kepada ${dpaName} sebelum membuka akses perubahan mata kuliah`}
        onClose={onClose}
      />
      <form onSubmit={onSubmit}>
        <ModalBody className="space-y-4 text-xs">
          {error && (
            <Alert variant="danger" title="Gagal Mengajukan Izin KPRS">
              {error}
            </Alert>
          )}
          <div className="p-3.5 rounded-xl bg-blue-50/80 border border-blue-200 text-[#23364A] leading-relaxed">
            Selama berstatus <strong>KRS Sah</strong>, Anda wajib memperoleh persetujuan izin dari{' '}
            <strong>{dpaName}</strong> terlebih dahulu sebelum dapat menambah, menukar kelas, atau membatalkan mata kuliah pada masa KPRS.
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Alasan Permohonan Perubahan KPRS *
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => onReasonChange(e.target.value)}
              placeholder="Contoh: Mohon izin menukar kelas atau menambah mata kuliah pilihan karena jadwal praktikum bentrok."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0878C9]/20"
            />
          </div>
        </ModalBody>
        <ModalFooter className="gap-2 bg-[#F8FAFC] border-t border-slate-200">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" variant="primary" size="sm" isLoading={isSubmitting}>
            Kirim Permohonan Izin ke DPA
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
