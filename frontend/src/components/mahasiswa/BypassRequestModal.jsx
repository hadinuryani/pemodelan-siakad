import React from 'react';
import {
  Alert,
  Button,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from '../ui';

/** Modal pengajuan validasi susulan Kaprodi saat masa KRS & KPRS berakhir. */
export default function BypassRequestModal({
  isOpen,
  onClose,
  reason,
  onReasonChange,
  onSubmit,
  isSubmitting = false,
  error = '',
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidth="max-w-md">
      <ModalHeader
        title="Permohonan Validasi Susulan Kaprodi"
        subtitle="Pengajuan pengesahan langsung pasca berakhirnya masa KRS & KPRS"
        onClose={onClose}
      />
      <form onSubmit={onSubmit}>
        <ModalBody className="space-y-4 text-xs">
          {error && (
            <Alert variant="danger" title="Gagal Mengajukan">
              {error}
            </Alert>
          )}
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 leading-relaxed">
            Karena berkas Anda masih berstatus draf / revisi saat masa KRS &amp; KPRS berakhir serentak, sertakan alasan permohonan agar Kaprodi dapat meninjau dan menerbitkan Dokumen KRS Sah Anda.
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Alasan Keterlambatan / Validasi Susulan
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => onReasonChange(e.target.value)}
              placeholder="Contoh: Kendala perbaikan revisi sebelum batas waktu KPRS berakhir."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-rose-500/20"
            />
          </div>
        </ModalBody>
        <ModalFooter className="gap-2 bg-[#F8FAFC] border-t border-slate-200">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" variant="danger" size="sm" isLoading={isSubmitting}>
            Kirim Permohonan ke Kaprodi
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
