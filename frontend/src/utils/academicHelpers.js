export function formatDateTimeID(dateStr) {
  if (!dateStr) return '';
  const dt = new Date(dateStr);
  if (Number.isNaN(dt.getTime())) return String(dateStr);
  return (
    dt.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
    }) + ' WIB'
  );
}

/**
 * Format persentase agar nilai non-nol kecil (< 1%) tetap terlihat informatif (mis. 0,5%)
 * alih-alih dibulatkan menjadi 0%.
 */
export function formatPersenDisplay(count, total) {
  if (!total || !count) return '0%';
  const pct = (count / total) * 100;
  if (pct > 0 && pct < 1) {
    return `${pct.toFixed(1).replace('.', ',')}%`;
  }
  return `${Math.round(pct)}%`;
}

export function mapPeriodFromApi(p) {
  if (!p) {
    return {
      status: 'AKTIF',
      fase: 'KRS',
      semester: 'Ganjil 2024/2025',
      tahunAkademik: '2024/2025',
      tanggalMulai: '2024-09-01',
      tanggalSelesaiKrs: '2024-09-14',
      tanggalMulaiKprs: '2024-09-15',
      tanggalSelesai: '2024-09-22',
      catatan: '',
      sisaHari: 7,
    };
  }
  const displaySem = `${p.semester || ''} ${p.tahun_akademik || ''}`.trim();
  return {
    id: p.id,
    status: p.status,
    fase: p.fase,
    semesterName: p.semester,
    tahunAkademik: p.tahun_akademik,
    semester: displaySem,
    tanggalMulai: p.tanggal_mulai,
    tanggalSelesaiKrs: p.tanggal_selesai_krs,
    tanggalMulaiKprs: p.tanggal_mulai_kprs,
    tanggalSelesai: p.tanggal_selesai,
    catatan: p.catatan || '',
    sisaHari: p.sisa_hari ?? 0,
  };
}

export function mapCourseFromApi(c) {
  return {
    id: c.id,
    kode: c.kode,
    nama: c.nama,
    sks: c.sks,
    sksTeori: c.sks_teori ?? c.sks,
    sksPraktikum: c.sks_praktikum ?? 0,
    semester: c.semester,
    sifat: c.sifat || 'Wajib',
    kurikulum: c.kurikulum || 'Kurikulum 2022 (OBE)',
    prasyarat: c.prasyarat || '-',
    deskripsi: c.deskripsi || '',
    minAntreanBaru: c.min_antrean_baru || 20,
    statusPenawaran: c.status_penawaran || 'DITAWARKAN',
    totalAntrean: c.total_antrean || 0,
    kelasList: (c.classes || []).map((cls) => ({
      id: cls.id,
      courseId: cls.course_id,
      nama: cls.nama_kelas,
      kuota: cls.kuota,
      terisi: cls.terisi,
      sisaKuota: cls.sisa_kuota,
      antrean: cls.antrean || 0,
      hari: cls.hari,
      jamMulai: cls.jam_mulai,
      jamSelesai: cls.jam_selesai,
      jam: cls.jam || `${cls.jam_mulai} - ${cls.jam_selesai}`,
      ruangId: cls.ruang_id || null,
      ruang: cls.nama_ruang || 'Belum Ditetapkan',
      pjmkId: cls.pjmk_id || null,
      pjmk: cls.nama_pjmk || 'Belum Ditetapkan',
      enrolledStudents: cls.enrolled_students || [],
    })),
  };
}

export function mapKRSItemFromApi(it) {
  return {
    id: it.id,
    courseId: it.course_id,
    kode: it.kode_mk,
    nama: it.nama_mk,
    sks: it.sks,
    semester: it.semester,
    prasyarat: it.prasyarat || '-',
    classId: it.class_id,
    kelas: it.nama_kelas,
    hari: it.hari,
    jamMulai: it.jam_mulai,
    jamSelesai: it.jam_selesai,
    jam: it.jam || `${it.jam_mulai} - ${it.jam_selesai}`,
    ruang: it.nama_ruang || '-',
    pjmk: it.nama_dosen || '-',
    status: it.status,
  };
}

export function mapWaitingListFromApi(wl) {
  return {
    id: wl.id,
    courseId: wl.course_id,
    kode: wl.kode_mk,
    nama: wl.nama_mk,
    sks: wl.sks,
    kelasDiminta: wl.kelas_diminta,
    nomorAntrean: wl.nomor_antrean,
    status: wl.status,
    assignedClass: wl.assigned_class || '',
    conflictNote: wl.conflict_note || '',
    waktuDaftar: wl.waktu_daftar || '',
  };
}

export function mapIPSHistoryFromApi(list = []) {
  return list.map((h) => ({
    semester: h.semester,
    tahunAkademik: h.tahun_akademik,
    ips: h.ips ?? null,
    sksTempuh: h.sks_tempuh || 0,
    status: h.status,
    mataKuliah: (h.mata_kuliah || []).map((mk) => ({
      kode: mk.kode,
      nama: mk.nama,
      sks: mk.sks,
      nilaiHuruf: mk.nilai_huruf ?? null,
      bobot: mk.bobot ?? null,
    })),
  }));
}

export function mapDraftToStudentView(draft) {
  if (!draft || !draft.student) return null;
  const s = draft.student;
  const items = (draft.items || []).map(mapKRSItemFromApi);
  return {
    id: s.id,
    userId: s.user_id,
    nim: s.nim,
    nama: s.nama,
    angkatan: s.angkatan,
    semester: s.semester,
    prodi: s.prodi,
    dpaId: s.dpa_id,
    dpa: s.dpa_nama || '-',
    dpaNip: s.dpa_nip || '',
    ipk: Number(s.ipk || 0),
    ipsLalu: Number(s.ips_lalu || 0),
    sksMaks: s.sks_maks || 20,
    statusKrs: s.status_krs || 'DRAFT',
    jalurPengesahan: s.jalur_pengesahan || null,
    waktuPengajuan: formatDateTimeID(s.waktu_pengajuan),
    waktuSah: formatDateTimeID(s.waktu_sah),
    catatanRevisi: s.catatan_revisi || '',
    revisiCourses: s.revisi_courses || [],
    alasanBimbingan: s.alasan_bimbingan || '',
    alasanEscalation: s.alasan_escalation || '',
    krsNumber: s.krs_number || '',
    kprsIzinStatus: s.kprs_izin_status || 'NONE',
    kprsIzinAlasan: s.kprs_izin_alasan || '',
    kprsIzinCatatan: s.kprs_izin_catatan || '',
    kprsIzinWaktu: formatDateTimeID(s.kprs_izin_waktu),
    selectedClasses: items,
    committedClasses: items.filter((i) => i.status === 'COMMITTED'),
    waitingList: (draft.waiting_lists || []).map(mapWaitingListFromApi),
    passedCourses: draft.passed_courses || [],
    ipsHistory: mapIPSHistoryFromApi(draft.ips_history || []),
    evalNotes: draft.eval_notes || [],
    kaprodiNama: draft.kaprodi_nama || 'Dr. Fika Hastarita Rachman, S.T., M.Eng.',
    kaprodiNip: draft.kaprodi_nip || '',
  };
}

export function mapDosenStudentFromApi(rec) {
  const items = (rec.items || []).map(mapKRSItemFromApi);
  return {
    id: rec.id,
    userId: rec.user_id,
    nim: rec.nim,
    nama: rec.nama,
    angkatan: rec.angkatan,
    semester: rec.semester,
    prodi: rec.prodi,
    dpaId: rec.dpa_id,
    dpa: rec.dpa_nama || '-',
    dpaNip: rec.dpa_nip || '',
    ipk: Number(rec.ipk || 0),
    ipsLalu: Number(rec.ips_lalu || 0),
    sksMaks: rec.sks_maks || 20,
    statusKrs: rec.status_krs || 'DRAFT',
    jalurPengesahan: rec.jalur_pengesahan || null,
    waktuPengajuan: formatDateTimeID(rec.waktu_pengajuan),
    waktuSah: formatDateTimeID(rec.waktu_sah),
    catatanRevisi: rec.catatan_revisi || '',
    revisiCourses: rec.revisi_courses || [],
    alasanBimbingan: rec.alasan_bimbingan || '',
    alasanEscalation: rec.alasan_escalation || '',
    krsNumber: rec.krs_number || '',
    kprsIzinStatus: rec.kprs_izin_status || 'NONE',
    kprsIzinAlasan: rec.kprs_izin_alasan || '',
    kprsIzinCatatan: rec.kprs_izin_catatan || '',
    kprsIzinWaktu: formatDateTimeID(rec.kprs_izin_waktu),
    selectedClasses: items,
    waitingList: (rec.waiting_lists || []).map(mapWaitingListFromApi),
    ipsHistory: mapIPSHistoryFromApi(rec.ips_history || []),
    totalSks: rec.total_sks ?? items.reduce((s, m) => s + m.sks, 0),
    evalNotes: rec.eval_notes || [],
    bookedSlot: rec.booked_slot || null,
  };
}

export function mapBimbinganFromApi(s) {
  return {
    id: s.id,
    dpaId: s.dpa_id,
    dosenNama: s.dosen_nama,
    dosenNip: s.dosen_nip,
    hari: s.hari,
    tanggal: s.tanggal,
    jamMulai: s.jam_mulai,
    jamSelesai: s.jam_selesai,
    mode: s.mode,
    lokasi: s.lokasi,
    linkMeet: s.link_meet || '',
    kuota: s.kuota,
    terdaftar: (s.terdaftar || []).map((b) => ({
      id: b.id,
      studentId: b.student_id,
      nim: b.nim,
      nama: b.nama,
      topik: b.topik,
      status: b.status,
      waktuDaftar: b.waktu_daftar,
    })),
    isSynced: Boolean(s.is_synced),
    syncedAt: s.synced_at || '',
  };
}

export function parseJamInterval(jamStr) {
  if (!jamStr || typeof jamStr !== 'string') return null;
  const match = jamStr.match(/(\d{1,2})[:.](\d{2})\s*[-–]\s*(\d{1,2})[:.](\d{2})/);
  if (!match) return null;
  return {
    start: parseInt(match[1], 10) * 60 + parseInt(match[2], 10),
    end: parseInt(match[3], 10) * 60 + parseInt(match[4], 10),
  };
}

export function isScheduleOverlap(itemA, itemB) {
  if (!itemA?.hari || !itemB?.hari) return false;
  if (itemA.hari.trim().toLowerCase() !== itemB.hari.trim().toLowerCase()) return false;
  const rangeA = parseJamInterval(itemA.jam);
  const rangeB = parseJamInterval(itemB.jam);
  if (rangeA && rangeB) {
    return rangeA.start < rangeB.end && rangeB.start < rangeA.end;
  }
  return (itemA.jam || '').trim() === (itemB.jam || '').trim();
}

export function canStudentModifyKrs(student, periode) {
  if (!periode) return { allowed: false, reasonType: 'SYSTEM', message: 'Memuat periode akademik...' };
  if (periode.status === 'BELUM_DIBUKA' || periode.fase === 'PRA_KRS') {
    return {
      allowed: false,
      reasonType: 'BELUM_MASA_KRS',
      message: `Masa KRS & KPRS belum dibuka. Pengisian baru dapat dilakukan mulai ${periode.tanggalMulai}.`,
    };
  }
  if (periode.status === 'DITUTUP') {
    return {
      allowed: false,
      reasonType: 'PERIODE_DITUTUP',
      message: 'Masa pengisian KRS & KPRS telah berakhir serentak.',
    };
  }
  if (student?.statusKrs === 'ESKALASI_KAPRODI') {
    return {
      allowed: false,
      reasonType: 'ESKALASI_KAPRODI',
      message: 'Berkas KRS sedang diproses Kaprodi.',
    };
  }
  if (student?.statusKrs === 'KRS_SAH' && periode.fase === 'KRS') {
    return {
      allowed: false,
      reasonType: 'SUDAH_DISAHKAN',
      message: `KRS Anda sudah divalidasi & sah. Perubahan tambah/batal MK baru dibuka pada masa KPRS (${periode.tanggalMulaiKprs}).`,
    };
  }
  if (student?.statusKrs === 'KRS_SAH' && periode.fase === 'KPRS' && student?.kprsIzinStatus !== 'DIIZINKAN') {
    if (student?.kprsIzinStatus === 'MENUNGGU_IZIN') {
      return {
        allowed: false,
        reasonType: 'MENUNGGU_IZIN_KPRS',
        message: 'Permohonan izin perubahan KPRS Anda sedang menunggu persetujuan Dosen Pembimbing Akademik (DPA).',
      };
    }
    if (student?.kprsIzinStatus === 'DITOLAK') {
      return {
        allowed: false,
        reasonType: 'DITOLAK_IZIN_KPRS',
        message: `Permohonan izin KPRS ditolak DPA (${student.kprsIzinCatatan || 'hubungi Dosen Pembimbing'}). Ajukan ulang izin jika diperlukan.`,
      };
    }
    return {
      allowed: false,
      reasonType: 'BUTUH_IZIN_KPRS',
      message: 'Sebelum melakukan KPRS, ajukan perizinan terlebih dahulu kepada Dosen Pembimbing Akademik (DPA).',
    };
  }
  return { allowed: true };
}

export function validateQuotaAgainstClassroom(quota, ruangId, classrooms = [], fallbackMax = 50) {
  const num = parseInt(quota, 10);
  const selectedRoom = classrooms.find((rm) => Number(rm.id) === Number(ruangId));
  const maxQuota = selectedRoom?.kapasitas > 0 ? Number(selectedRoom.kapasitas) : fallbackMax;
  if (Number.isNaN(num) || num < 1) {
    return {
      valid: false,
      maxQuota,
      roomName: selectedRoom?.nama || '',
      message: 'Pembatasan kuota kelas baru: kapasitas minimal harus 1 kursi.',
    };
  }
  if (num > maxQuota) {
    return {
      valid: false,
      maxQuota,
      roomName: selectedRoom?.nama || '',
      message: selectedRoom
        ? `Pembatasan kuota kelas: kapasitas ${num} kursi melebihi batas daya tampung ruang ${selectedRoom.nama} (${maxQuota} kursi).`
        : `Pembatasan kuota kelas: kapasitas maksimal adalah ${maxQuota} kursi.`,
    };
  }
  return {
    valid: true,
    maxQuota,
    roomName: selectedRoom?.nama || '',
    message: '',
  };
}

export function calcStudentPassedSks(student) {
  const seen = new Set();
  let total = 0;
  for (const entry of student?.ipsHistory || []) {
    if (String(entry?.status || '').toUpperCase() === 'BERJALAN') continue;
    for (const mk of entry?.mataKuliah || []) {
      const grade = String(mk?.nilaiHuruf || '').trim().toUpperCase();
      if (grade && grade !== 'D' && grade !== 'E') {
        const key = String(mk?.kode || '').trim().toUpperCase();
        if (!seen.has(key)) {
          seen.add(key);
          total += Number(mk?.sks || 0);
        }
      }
    }
  }
  return total;
}

export function checkCoursePrerequisite(student, course) {
  const req = (course?.prasyarat || '').trim();
  if (!req || req === '-') {
    return { met: true, requiredText: null };
  }
  const passedUpper = new Set((student?.passedCourses || []).map((p) => p.toUpperCase()));
  const totalPassedSks = calcStudentPassedSks(student);
  const parts = req.split(/[,;]/).map((s) => s.replace(/\s*\(.*\)$/, '').trim()).filter(Boolean);
  const missing = parts.filter((part) => {
    const sksMatch = part.match(/^(\d+)\s*SKS$/i);
    if (sksMatch) {
      return totalPassedSks < parseInt(sksMatch[1], 10);
    }
    return !passedUpper.has(part.toUpperCase());
  });
  return {
    met: missing.length === 0,
    requiredText: req,
  };
}

export function validateCourseSelection(student, course, classObj, options = {}) {
  if (!student) return { valid: false, reasonType: 'SYSTEM', message: 'Data mahasiswa tidak ditemukan.' };
  const { allowSameCourseSwap = false } = options;
  const selected = student.selectedClasses || [];
  const pool = allowSameCourseSwap
    ? selected.filter((item) => item.courseId !== course.id && item.kode !== course.kode)
    : selected;
  const currentSks = pool.reduce((sum, item) => sum + item.sks, 0);

  if (!allowSameCourseSwap && selected.some((item) => item.courseId === course.id || item.kode === course.kode)) {
    return {
      valid: false,
      reasonType: 'DUPLIKAT',
      message: `Mata kuliah ${course.kode} - ${course.nama} sudah berada di daftar rencana studi Anda.`,
    };
  }

  const prereqCheck = checkCoursePrerequisite(student, course);
  if (!prereqCheck.met) {
    return {
      valid: false,
      reasonType: 'PRASYARAT',
      message: `Prasyarat tidak terpenuhi: Anda belum lulus mata kuliah "${prereqCheck.requiredText}".`,
    };
  }

  if (currentSks + course.sks > student.sksMaks) {
    return {
      valid: false,
      reasonType: 'SKS',
      message: `Batas SKS terlampaui: Total menjadi ${currentSks + course.sks} SKS (Batas maksimal Anda: ${student.sksMaks} SKS).`,
    };
  }

  const clash = pool.find((item) => isScheduleOverlap(item, classObj));
  if (clash) {
    return {
      valid: false,
      reasonType: 'BENTROK',
      message: `Bentrok jadwal ${classObj.hari} (${classObj.jam}) dengan ${clash.kode} - ${clash.nama} Kelas ${clash.kelas} (${clash.jam}).`,
    };
  }

  return { valid: true, message: 'Validasi Prasyarat, SKS & Jadwal Lolos.' };
}

export function evaluateDpaReviewNotes(student) {
  if (!student) return { requiresDpa: true, reasons: [], totalSks: 0 };
  const items = student.selectedClasses || [];
  const totalSks = items.reduce((sum, item) => sum + item.sks, 0);
  const reasons = Array.isArray(student.evalNotes) && student.evalNotes.length > 0
    ? student.evalNotes
    : (() => {
        const list = [];
        if (student.semester > 1 && student.ipk > 0 && student.ipk < 3.0) {
          list.push(`IPK (${student.ipk.toFixed(2)}) di bawah 3.00 — perlu pendampingan rencana studi`);
        }
        if (totalSks > 21) {
          list.push(`Pengambilan beban tinggi (${totalSks} SKS > 21 SKS)`);
        }
        if (items.some((m) => m.semester && m.semester !== student.semester)) {
          list.push(`Mengambil mata kuliah lintas semester (di luar Semester ${student.semester})`);
        }
        if (student.catatanRevisi && student.revisiCourses?.length > 0) {
          list.push('Perlu konfirmasi perbaikan catatan revisi oleh DPA');
        }
        return list;
      })();

  return { requiresDpa: true, reasons, totalSks };
}

export function findClassScheduleConflict(rosters, target, { classrooms = [], lecturers = [] } = {}) {
  const hari = String(target?.hari || '').trim();
  const jam = String(target?.jam || '').trim();
  if (!hari || hari === 'Belum Ditentukan' || !jam || jam === '-') {
    return null;
  }

  const parsed = parseJamInterval(jam);
  if (parsed && parsed.end <= parsed.start) {
    return {
      type: 'WAKTU',
      message: `Jam selesai perkuliahan harus lebih akhir dari jam mulai (${jam}).`,
    };
  }

  const selectedRoomId = Number(target?.ruangId || 0);
  const selectedLecturerId = Number(target?.pjmkId || 0);
  const roomName =
    target?.ruangNama ||
    classrooms.find((rm) => Number(rm.id) === selectedRoomId)?.nama ||
    'Ruangan Terpilih';
  const lecturerName =
    target?.pjmkNama ||
    lecturers.find((l) => Number(l.id) === selectedLecturerId)?.nama ||
    'Dosen PJMK Terpilih';

  for (const r of rosters || []) {
    if (r.statusPenawaran && r.statusPenawaran !== 'DITAWARKAN') continue;
    const isSameClass =
      (target?.excludeClassId && r.classId && Number(r.classId) === Number(target.excludeClassId)) ||
      (target?.excludeCourseId != null &&
        target?.excludeClassName != null &&
        Number(r.courseId) === Number(target.excludeCourseId) &&
        r.className === target.excludeClassName);
    if (isSameClass) continue;
    if (!r.hari || r.hari === 'Belum Ditentukan' || !r.jam || r.jam === '-') continue;
    if (!isScheduleOverlap({ hari, jam }, { hari: r.hari, jam: r.jam })) continue;

    if (selectedRoomId > 0 && Number(r.ruangId) === selectedRoomId) {
      return {
        type: 'RUANG',
        message: `Bentrok Jadwal Ruangan: ${roomName} sudah dialokasikan untuk ${r.kodeMK} (${r.namaMK} - Kelas ${r.className}) pada hari ${r.hari} (${r.jam}).`,
      };
    }

    if (selectedLecturerId > 0 && Number(r.pjmkId) === selectedLecturerId) {
      return {
        type: 'DOSEN',
        message: `Bentrok Jadwal Dosen (PJMK): ${lecturerName} sudah dijadwalkan mengajar ${r.kodeMK} (${r.namaMK} - Kelas ${r.className}) pada hari ${r.hari} (${r.jam}).`,
      };
    }
  }

  return null;
}

export function findFirstAvailableScheduleSlot(
  rosters,
  { ruangId, pjmkId, preferredHari = 'Jumat', preferredJam = '13:00 - 15:30', excludeCourseId, excludeClassName, excludeClassId } = {}
) {
  const days = [preferredHari, 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'].filter(
    (v, i, arr) => v && arr.indexOf(v) === i
  );
  const hours = [preferredJam, '08:00 - 10:30', '10:30 - 13:00', '13:00 - 15:30', '15:30 - 18:00'].filter(
    (v, i, arr) => v && arr.indexOf(v) === i
  );

  for (const hari of days) {
    for (const jam of hours) {
      if (
        !findClassScheduleConflict(rosters, {
          hari,
          jam,
          ruangId,
          pjmkId,
          excludeCourseId,
          excludeClassName,
          excludeClassId,
        })
      ) {
        return { hari, jam };
      }
    }
  }
  return { hari: preferredHari, jam: preferredJam };
}
