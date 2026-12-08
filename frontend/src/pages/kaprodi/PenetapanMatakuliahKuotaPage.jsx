/**
 * ========================================================================================
 * MODUL FITUR: Penetapan Mata Kuliah, Dosen Pengampu & Jadwal Perkuliahan (Unified Hub)
 * ROLE BPMN   : Kaprodi (Koordinator Program Studi)
 * DIAGRAM     : Universitas Trunojoyo Madura (To-Be Redesign)
 * AKTIVITAS BPMN TERKAIT (TERINTEGRASI):
 *   1. [StartEvent] Periode KRS & KPRS Dibuka (ID: 62beddab-4de6-458e-a4bb-fea113e9bcf2)
 *   2. [Task] Penetapan Mata Kuliah & Kuota Kelas (ID: 55f8992b-43a4-4f40-80ed-268bd68ecacc)
 *   3. [Task] Penetapan Dosen Pengampu & Ruang Kelas (ID: a66e68ac-c6ea-4637-9cd7-964ea7482124)
 * ========================================================================================
 * DESKRIPSI PENGGABUNGAN (UNIFIED WORKSPACE):
 * ----------------------------------------------------------------------------------------
 * Mengintegrasikan seluruh siklus perencanaan penawaran perkuliahan prodi:
 * 1. Manajemen Kurikulum & Kuota (Katalog MK, Rombel, Kapasitas Kelas, dan Prasyarat)
 * 2. Plotting Dosen Pengampu & Alokasi Ruang (PJMK, Tim Teaching, Validasi Anti-Bentrok Jadwal)
 * 3. Pemantauan Beban Kinerja Dosen (BKD) & Kuota Mengajar
 * ========================================================================================
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Card,
  CardBody,
  Button,
  Badge,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Drawer,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
  Alert,
} from '../../components/ui';
import {
  BookOpenIcon,
  PlusIcon,
  SearchIcon,
  EditIcon,
  CalendarIcon,
  ClockIcon,
  AlertTriangleIcon,
  UsersIcon,
  CloseIcon,
  RefreshIcon,
  CheckCircleIcon,
  CheckIcon,
  TrashIcon,
} from '../../assets/icon/IconSvg';
import { kaprodiApi } from '../../service/kaprodiApi';
import { krsApi } from '../../service/krsApi';
import {
  formatPersenDisplay,
  mapCourseFromApi,
  mapPeriodFromApi,
  findClassScheduleConflict,
  findFirstAvailableScheduleSlot,
  validateQuotaAgainstClassroom,
} from '../../utils/academicHelpers';

export default function PenetapanMatakuliahKuotaPage({ initialTab = 'KATALOG' }) {
  // 1. Live State dari REST API Kaprodi
  const [periodeKRS, setPeriodeKRS] = useState(() => mapPeriodFromApi(null));
  const [courses, setCourses] = useState([]);
  const [lecturers, setLecturers] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // 2. Tab Tampilan Utama: 'KATALOG' | 'ROSTER' | 'DOSEN'
  const [mainTab, setMainTab] = useState(initialTab);

  // 3. UI Control State (Katalog View)
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'table'
  const [selectedSemester, setSelectedSemester] = useState('ALL');
  const [selectedOfferingStatus, setSelectedOfferingStatus] = useState('ALL'); // 'ALL' | 'DITAWARKAN' | 'TIDAK_DITAWARKAN'
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMsg, setToastMsg] = useState(null);

  // 4. UI Control State (Roster & Plotting View)
  const [selectedHari, setSelectedHari] = useState('ALL');
  const [selectedPlottingStatus, setSelectedPlottingStatus] = useState('ALL'); // 'ALL' | 'ASSIGNED' | 'UNASSIGNED'
  const [autoPlotting, setAutoPlotting] = useState(false);

  // 5. Modal & Drawer States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isConfirmPeriodeOpen, setIsConfirmPeriodeOpen] = useState(false);
  const [selectedCourseDetail, setSelectedCourseDetail] = useState(null);
  const [activeClassTab, setActiveClassTab] = useState('A');
  const [confirmDeactivateCourse, setConfirmDeactivateCourse] = useState(null);
  const [addCourseError, setAddCourseError] = useState('');
  const [studioError, setStudioError] = useState('');
  const [plottingError, setPlottingError] = useState('');

  // Form Pengaturan Masa KRS & KPRS Serentak
  const [formPeriode, setFormPeriode] = useState({
    status: 'AKTIF',
    fase: 'KRS',
    semesterName: 'Ganjil',
    tahunAkademik: '2024/2025',
    tanggalMulai: '2024-09-01',
    tanggalSelesaiKrs: '2024-09-14',
    tanggalMulaiKprs: '2024-09-15',
    tanggalSelesai: '2024-09-22',
    catatan: '',
  });

  // Form State untuk Tambah Mata Kuliah Baru
  const [formData, setFormData] = useState({
    kode: '',
    nama: '',
    sks: 3,
    sksTeori: 3,
    sksPraktikum: 0,
    semester: 2,
    sifat: 'Wajib',
    kurikulum: 'Kurikulum 2024 (OBE)',
    prasyaratCourse: '',
    prasyaratMinGrade: 'C',
    prasyarat: '-',
    deskripsi: '',
    pjmkId: '',
    ruangId: '',
    hari: 'Senin',
    jam: '08:00 - 10:30',
    jumlahKelas: 2,
    kuotaPerKelas: 40,
    minAntreanBaru: 20,
    rombelConfigs: [],
  });

  // Plotting Modal State (Ubah Dosen & Ruang Spesifik)
  const [isPlottingModalOpen, setIsPlottingModalOpen] = useState(false);
  const [formPlotting, setFormPlotting] = useState({
    classId: null,
    courseId: '',
    className: '',
    courseName: '',
    kodeMK: '',
    pjmkId: '',
    hari: 'Senin',
    jam: '08:00 - 10:30',
    ruangId: '',
  });

  // Direct Drawer Class Management State (Studio Terpadu Tanpa Nested Modal)
  const [classEditForm, setClassEditForm] = useState({
    classId: null,
    kuota: 40,
    pjmkId: '',
    ruangId: '',
    hari: 'Senin',
    jam: '08:00 - 10:30',
  });

  // Modal Konfirmasi Hapus Rombel (Kurang Peminat)
  const [deleteClassModal, setDeleteClassModal] = useState({
    isOpen: false,
    classId: null,
    courseId: null,
    courseName: '',
    kodeMK: '',
    className: '',
    enrolledCount: 0,
    reallocateTo: '',
    reallocateTargetName: '',
    availableTargets: [],
  });

  // Floating Toast Helper
  const showToast = useCallback((message, type = 'success') => {
    setToastMsg({ message, type });
    setTimeout(() => {
      setToastMsg((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  }, []);

  // Load Data Live dari Server
  const loadData = useCallback(async () => {
    try {
      const [periodRaw, coursesRaw, masterRaw] = await Promise.all([
        krsApi.getPeriod(),
        kaprodiApi.getCourses(),
        kaprodiApi.getMasterData(),
      ]);
      const mappedPeriod = mapPeriodFromApi(periodRaw);
      const mappedCourses = (coursesRaw || []).map(mapCourseFromApi);
      setPeriodeKRS(mappedPeriod);
      setCourses(mappedCourses);
      setLecturers(masterRaw?.lecturers || []);
      setClassrooms(masterRaw?.classrooms || []);
      return mappedCourses;
    } catch (err) {
      showToast(err.message || 'Gagal memuat katalog mata kuliah dan jadwal.', 'danger');
      return [];
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
    const handleSync = () => loadData();
    window.addEventListener('siakad_data_updated', handleSync);
    return () => window.removeEventListener('siakad_data_updated', handleSync);
  }, [loadData]);

  // Sinkronisasi selectedCourseDetail setiap kali daftar courses diperbarui
  useEffect(() => {
    setSelectedCourseDetail((prev) => {
      if (!prev) return null;
      return courses.find((c) => c.id === prev.id) || null;
    });
  }, [courses]);

  // Metrik Agregat Kaprodi
  const metrics = useMemo(() => {
    const totalMK = courses.length;
    let totalRombel = 0;
    let totalKapasitas = 0;
    let totalTerisi = 0;
    courses.forEach((c) => {
      if ((c.statusPenawaran || 'DITAWARKAN') !== 'DITAWARKAN') return;
      (c.kelasList || []).forEach((k) => {
        totalRombel += 1;
        totalKapasitas += k.kuota || 0;
        totalTerisi += k.terisi || 0;
      });
    });
    const keterisianPersen =
      totalKapasitas > 0 ? Math.round((totalTerisi / totalKapasitas) * 100) : 0;
    return { totalMK, totalRombel, totalKapasitas, totalTerisi, keterisianPersen };
  }, [courses]);

  // Flatten Daftar Seluruh Rombel Kelas Aktif (selaras dengan metrik & Auto-Plot)
  const allClassRosters = useMemo(() => {
    const list = [];
    courses.forEach((c) => {
      if ((c.statusPenawaran || 'DITAWARKAN') !== 'DITAWARKAN') return;
      c.kelasList.forEach((k) => {
        list.push({
          classId: k.id,
          courseId: c.id,
          statusPenawaran: c.statusPenawaran || 'DITAWARKAN',
          kodeMK: c.kode,
          namaMK: c.nama,
          sks: c.sks,
          semester: c.semester,
          className: k.nama,
          pjmkId: k.pjmkId || null,
          pjmk: k.pjmk,
          tim: k.tim || [],
          hari: k.hari,
          jam: k.jam,
          ruangId: k.ruangId || null,
          ruang: k.ruang,
          terisi: k.terisi,
          kuota: k.kuota,
          isAssigned:
            k.pjmk &&
            k.pjmk !== 'Belum Ditetapkan' &&
            k.ruang &&
            k.ruang !== 'Belum Ditetapkan' &&
            k.hari &&
            k.hari !== 'Belum Ditentukan',
        });
      });
    });
    return list;
  }, [courses]);

  // Metrik Plotting Khusus
  const plottingMetrics = useMemo(() => {
    const totalRombel = allClassRosters.length;
    const sudahTerplotting = allClassRosters.filter((r) => r.isAssigned).length;
    const belumLengkap = totalRombel - sudahTerplotting;
    return { totalRombel, sudahTerplotting, belumLengkap };
  }, [allClassRosters]);

  // Metrik Penawaran Mata Kuliah (Ditawarkan vs Tidak Ditawarkan)
  const offeringCounts = useMemo(() => {
    const ditawarkan = courses.filter((c) => (c.statusPenawaran || 'DITAWARKAN') === 'DITAWARKAN').length;
    const tidakDitawarkan = courses.length - ditawarkan;
    return { ditawarkan, tidakDitawarkan, total: courses.length };
  }, [courses]);

  // Filter Mata Kuliah (Tab Katalog)
  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      const matchSearch =
        c.kode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.kelasList || []).some(
          (k) =>
            k.pjmk.toLowerCase().includes(searchQuery.toLowerCase()) ||
            k.ruang.toLowerCase().includes(searchQuery.toLowerCase())
        );
      const matchSem =
        selectedSemester === 'ALL'
          ? true
          : selectedSemester === 'PILIHAN'
          ? c.sifat === 'Pilihan'
          : c.semester === parseInt(selectedSemester, 10);
      const isOffered = (c.statusPenawaran || 'DITAWARKAN') === 'DITAWARKAN';
      const matchOffering =
        selectedOfferingStatus === 'ALL'
          ? true
          : selectedOfferingStatus === 'DITAWARKAN'
          ? isOffered
          : !isOffered;
      return matchSearch && matchSem && matchOffering;
    });
  }, [courses, searchQuery, selectedSemester, selectedOfferingStatus]);

  // Filter Roster Kelas (Tab Roster)
  const filteredRosters = useMemo(() => {
    return allClassRosters.filter((r) => {
      const matchSearch =
        r.namaMK.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.kodeMK.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.pjmk.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.ruang.toLowerCase().includes(searchQuery.toLowerCase());
      const matchHari = selectedHari === 'ALL' ? true : r.hari === selectedHari;
      const matchStatus =
        selectedPlottingStatus === 'ALL'
          ? true
          : selectedPlottingStatus === 'UNASSIGNED'
          ? !r.isAssigned
          : r.isAssigned;
      return matchSearch && matchHari && matchStatus;
    });
  }, [allClassRosters, searchQuery, selectedHari, selectedPlottingStatus]);

  // Daftar Master Mata Kuliah Acuan untuk Pilihan Dropdown Prasyarat
  const prereqCourseOptions = useMemo(() => {
    const defaultBasicCourses = [
      { kode: 'IF1101', nama: 'Algoritma & Pemrograman 1', semester: 1 },
      { kode: 'IF1102', nama: 'Matematika Diskrit', semester: 1 },
      { kode: 'IF1103', nama: 'Pengantar Teknologi Informasi', semester: 1 },
      { kode: 'IF1104', nama: 'Kalkulus Informatika', semester: 1 },
      { kode: 'IF2101', nama: 'Algoritma & Pemrograman 2', semester: 2 },
      { kode: 'IF2102', nama: 'Struktur Data & Kompleksitas', semester: 2 },
      { kode: 'IF3101', nama: 'Sistem Basis Data', semester: 3 },
      { kode: 'IF3102', nama: 'Pemrograman Berorientasi Objek', semester: 3 },
      { kode: 'IF3103', nama: 'Sistem Operasi', semester: 3 },
      { kode: 'IF4101', nama: 'Basis Data Terdistribusi', semester: 4 },
      { kode: 'IF4102', nama: 'Rekayasa Perangkat Lunak', semester: 4 },
      { kode: 'IF4103', nama: 'Statistika Komputasi', semester: 4 },
      { kode: 'IF4104', nama: 'Jaringan Komputer', semester: 4 },
      { kode: 'IF5101', nama: 'Pemrograman Web & Mobile', semester: 5 },
      { kode: 'IF6101', nama: 'Machine Learning & Kecerdasan Buatan', semester: 6 },
      { kode: 'IF6102', nama: 'Keamanan Siber & Kriptografi', semester: 6 },
    ];

    const map = new Map();
    defaultBasicCourses.forEach((c) => map.set(c.nama, c));
    courses.forEach((c) => {
      if (!map.has(c.nama)) {
        map.set(c.nama, { kode: c.kode, nama: c.nama, semester: c.semester });
      }
    });

    return Array.from(map.values()).sort((a, b) => (a.semester || 0) - (b.semester || 0));
  }, [courses]);

  // Buka Modal Pengaturan Jadwal KRS, KPRS & Penutupan
  const handleOpenPeriodeModal = () => {
    setFormPeriode({
      status: periodeKRS.status || 'AKTIF',
      fase: periodeKRS.fase || 'KRS',
      semesterName: periodeKRS.semesterName || 'Ganjil',
      tahunAkademik: periodeKRS.tahunAkademik || '2024/2025',
      tanggalMulai: periodeKRS.tanggalMulai || '2024-09-01',
      tanggalSelesaiKrs: periodeKRS.tanggalSelesaiKrs || '2024-09-14',
      tanggalMulaiKprs: periodeKRS.tanggalMulaiKprs || '2024-09-15',
      tanggalSelesai: periodeKRS.tanggalSelesai || '2024-09-22',
      catatan: periodeKRS.catatan || '',
    });
    setIsConfirmPeriodeOpen(true);
  };

  // Simpan Pengaturan Jadwal KRS & KPRS Serentak
  const handleSavePeriode = async (e) => {
    if (e) e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const updatedRaw = await kaprodiApi.updatePeriod({
        tahun_akademik: formPeriode.tahunAkademik,
        semester: formPeriode.semesterName || 'Ganjil',
        status: formPeriode.status,
        fase:
          formPeriode.status === 'DITUTUP'
            ? 'DITUTUP'
            : formPeriode.status === 'BELUM_DIBUKA'
            ? 'PRA_KRS'
            : formPeriode.fase || 'KRS',
        tanggal_mulai: formPeriode.tanggalMulai,
        tanggal_selesai_krs: formPeriode.tanggalSelesaiKrs,
        tanggal_mulai_kprs: formPeriode.tanggalMulaiKprs,
        tanggal_selesai: formPeriode.tanggalSelesai,
        catatan: formPeriode.catatan || '',
      });
      const updated = mapPeriodFromApi(updatedRaw);
      setPeriodeKRS(updated);
      setIsConfirmPeriodeOpen(false);
      const statusLabel =
        updated.status === 'BELUM_DIBUKA'
          ? 'Pra-KRS (Matkul Ditampilkan, Belum Masa Pengisian)'
          : updated.status === 'AKTIF'
          ? 'Aktif Dibuka'
          : 'Ditutup Serentak';
      showToast(
        `Jadwal KRS (${updated.tanggalMulai} s/d ${updated.tanggalSelesaiKrs}) & KPRS (${updated.tanggalMulaiKprs} s/d ${updated.tanggalSelesai}) berlaku serentak (${statusLabel}).`,
        updated.status === 'DITUTUP' ? 'warning' : 'success'
      );
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan periode KRS.', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  // Jalankan Algoritma Auto-Plotting Cerdas Anti-Bentrok & Pemerataan Beban SKS
  const handleAutoPlot = async (mode = 'CONFLICTS_AND_UNASSIGNED') => {
    if (autoPlotting || submitting) return;
    setAutoPlotting(true);
    try {
      const res = await kaprodiApi.autoPlot(mode);
      await loadData();
      const hasRemaining = (res?.conflict_remaining || 0) > 0;
      showToast(
        res?.message || 'Auto-plotting jadwal dan dosen pengampu berhasil dijalankan.',
        hasRemaining ? 'warning' : 'success'
      );
    } catch (err) {
      showToast(err.message || 'Gagal menjalankan auto-plotting jadwal.', 'danger');
    } finally {
      setAutoPlotting(false);
    }
  };

  // Toggle Status Penawaran Mata Kuliah (Ditawarkan vs Tidak Ditawarkan Semester Ini)
  const executeToggleOffering = async (course) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const isCurrentlyOffered = (course.statusPenawaran || 'DITAWARKAN') === 'DITAWARKAN';
      const nextStatus = isCurrentlyOffered ? 'TIDAK_DITAWARKAN' : 'DITAWARKAN';
      await kaprodiApi.updateCourse(course.id, { status_penawaran: nextStatus });
      showToast(
        nextStatus === 'DITAWARKAN'
          ? `Mata kuliah ${course.kode} - ${course.nama} resmi DITAWARKAN pada semester ini dan tampil di portal KRS mahasiswa.`
          : `Mata kuliah ${course.kode} - ${course.nama} DINONAKTIFKAN dari penawaran semester ini.`,
        nextStatus === 'DITAWARKAN' ? 'success' : 'info'
      );
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui status penawaran mata kuliah.', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleOffering = (course) => {
    const isCurrentlyOffered = (course.statusPenawaran || 'DITAWARKAN') === 'DITAWARKAN';
    // Konfirmasi modal jika menonaktifkan mata kuliah yang sudah ada mahasiswa terisi
    const totalEnrolled = (course.kelasList || []).reduce((sum, k) => sum + k.terisi, 0);
    if (isCurrentlyOffered && totalEnrolled > 0) {
      setConfirmDeactivateCourse({ course, totalEnrolled });
      return;
    }
    executeToggleOffering(course);
  };

  // Sinkronisasi ulang data langsung dari server MySQL
  const handleRefreshData = async () => {
    setLoading(true);
    await loadData();
    showToast('Data katalog mata kuliah, kuota, dan plotting disinkronkan dari database.', 'info');
  };

  // Helper Pembuat Konfigurasi Rombel Otomatis
  const buildRombelConfigs = (count, existing = []) => {
    const alphabet = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    const defaultDays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
    const defaultHours = ['08:00 - 10:30', '10:30 - 13:00', '13:00 - 15:30', '15:30 - 18:00'];
    const configs = [];

    for (let i = 0; i < count; i++) {
      const className = alphabet[i] || `K-${i + 1}`;
      const prev = existing[i] || {};
      configs.push({
        nama: className,
        pjmkId: prev.pjmkId || lecturers[i % Math.max(1, lecturers.length)]?.id || '',
        ruangId: prev.ruangId || classrooms[i % Math.max(1, classrooms.length)]?.id || '',
        hari: prev.hari || defaultDays[i % defaultDays.length],
        jam: prev.jam || defaultHours[i % defaultHours.length],
      });
    }
    return configs;
  };

  // Buka Modal Tambah MK Baru
  const handleOpenAddModal = () => {
    const defaultPjmkId = lecturers[0]?.id || '';
    const defaultRuangId = classrooms[0]?.id || '';
    const initialConfigs = buildRombelConfigs(2);

    setFormData({
      kode: '',
      nama: '',
      sks: 3,
      sksTeori: 3,
      sksPraktikum: 0,
      semester: 2,
      sifat: 'Wajib',
      kurikulum: 'Kurikulum 2024 (OBE)',
      prasyaratCourse: '',
      prasyaratMinGrade: 'C',
      prasyarat: '-',
      deskripsi: '',
      jumlahKelas: 2,
      kuotaPerKelas: 40,
      minAntreanBaru: 20,
      pjmkId: defaultPjmkId,
      ruangId: defaultRuangId,
      hari: 'Senin',
      jam: '08:00 - 10:30',
      rombelConfigs: initialConfigs,
    });
    setAddCourseError('');
    setIsAddModalOpen(true);
  };

  // Handler Perubahan Jumlah Kelas
  const handleJumlahKelasChange = (val) => {
    const count = Math.max(1, Math.min(6, parseInt(val, 10) || 1));
    const nextConfigs = buildRombelConfigs(count, formData.rombelConfigs);
    setFormData((prev) => ({
      ...prev,
      jumlahKelas: count,
      rombelConfigs: nextConfigs,
    }));
  };

  // Handler Perubahan Detail Rombel
  const handleUpdateRombel = (idx, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.rombelConfigs];
      if (updated[idx]) {
        updated[idx] = { ...updated[idx], [field]: value };
      }
      return { ...prev, rombelConfigs: updated };
    });
  };

  // Salin Dosen & Ruang ke Semua Rombel
  const handleApplyToAllRombel = (sourceIdx = 0) => {
    setFormData((prev) => {
      const source = prev.rombelConfigs[sourceIdx];
      if (!source) return prev;
      const updated = prev.rombelConfigs.map((cfg) => ({
        ...cfg,
        pjmkId: source.pjmkId,
        ruangId: source.ruangId,
      }));
      return { ...prev, rombelConfigs: updated };
    });
    showToast('Dosen PJMK dan Ruang Perkuliahan berhasil disalin ke seluruh rombel kelas.', 'info');
  };

  // Submit Simpan Mata Kuliah Baru
  const handleSubmitAddCourse = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setAddCourseError('');
    if (!formData.kode.trim() || !formData.nama.trim()) {
      setAddCourseError('Kode dan Nama Mata Kuliah wajib diisi.');
      return;
    }

    const unassignedRombel = formData.rombelConfigs.find((r) => !r.pjmkId || !r.ruangId);
    if (unassignedRombel) {
      setAddCourseError(
        `Kelas ${unassignedRombel.nama} belum ditentukan Dosen Pengampu atau Ruang Kelasnya. Harap lengkapi semua rombel.`
      );
      return;
    }

    const simulatedRosters = [...allClassRosters];
    for (const r of formData.rombelConfigs) {
      const quotaCheck = validateQuotaAgainstClassroom(formData.kuotaPerKelas, r.ruangId, classrooms);
      if (!quotaCheck.valid) {
        setAddCourseError(`Kelas ${r.nama}: ${quotaCheck.message}`);
        return;
      }
      const clash = findClassScheduleConflict(
        simulatedRosters,
        {
          hari: r.hari,
          jam: r.jam,
          ruangId: r.ruangId,
          pjmkId: r.pjmkId,
        },
        { classrooms, lecturers }
      );
      if (clash) {
        setAddCourseError(`Kelas ${r.nama}: ${clash.message}`);
        return;
      }
      simulatedRosters.push({
        courseId: -1,
        statusPenawaran: 'DITAWARKAN',
        kodeMK: formData.kode.trim().toUpperCase(),
        namaMK: formData.nama.trim(),
        className: r.nama,
        hari: r.hari,
        jam: r.jam,
        ruangId: Number(r.ruangId),
        pjmkId: Number(r.pjmkId),
      });
    }

    setSubmitting(true);
    try {
      const firstRombel = formData.rombelConfigs[0] || {};
      const [defMulai = '08:00', defSelesai = '10:30'] = String(firstRombel.jam || '08:00 - 10:30')
        .split('-')
        .map((s) => s.trim());

      const payload = {
        kode: formData.kode.trim().toUpperCase(),
        nama: formData.nama.trim(),
        sks: Number(formData.sks) || 3,
        sks_teori: Number(formData.sksTeori) || Number(formData.sks) || 3,
        sks_praktikum: Number(formData.sksPraktikum) || 0,
        semester: Number(formData.semester) || 1,
        sifat: formData.sifat || 'Wajib',
        kurikulum: formData.kurikulum || 'Kurikulum 2024 (OBE)',
        prasyarat: formData.prasyarat || '-',
        deskripsi: formData.deskripsi || '',
        min_antrean_baru: Number(formData.minAntreanBaru) || 20,
        status_penawaran: 'DITAWARKAN',
        jumlah_kelas: Number(formData.jumlahKelas) || 1,
        kuota_per_kelas: Number(formData.kuotaPerKelas) || 40,
        hari: firstRombel.hari || 'Senin',
        jam_mulai: defMulai,
        jam_selesai: defSelesai,
        ruang_id: firstRombel.ruangId ? Number(firstRombel.ruangId) : null,
        pjmk_id: firstRombel.pjmkId ? Number(firstRombel.pjmkId) : null,
        rombel_configs: formData.rombelConfigs.map((r) => {
          const [jamMulai = '08:00', jamSelesai = '10:30'] = String(r.jam || '08:00 - 10:30')
            .split('-')
            .map((s) => s.trim());
          return {
            nama_kelas: r.nama,
            kuota: Number(formData.kuotaPerKelas) || 40,
            hari: r.hari,
            jam_mulai: jamMulai,
            jam_selesai: jamSelesai,
            ruang_id: r.ruangId ? Number(r.ruangId) : null,
            pjmk_id: r.pjmkId ? Number(r.pjmkId) : null,
          };
        }),
      };

      const created = await kaprodiApi.createCourse(payload);
      setIsAddModalOpen(false);
      showToast(
        `Mata kuliah ${created?.kode || payload.kode} - ${created?.nama || payload.nama} beserta Dosen Pengampu & Ruang Kelas berhasil ditetapkan dan dibuka!`
      );
    } catch (err) {
      setAddCourseError(err.message || 'Gagal menambahkan mata kuliah baru.');
    } finally {
      setSubmitting(false);
    }
  };

  // Tambah Rombel Kelas Cepat (+ Rombel)
  const handleQuickAddClass = async (course, switchTabInDrawer = false) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const firstClass = course.kelasList?.[0];
      const targetRuangId = firstClass?.ruangId || classrooms[0]?.id || null;
      const targetPjmkId = firstClass?.pjmkId || lecturers[0]?.id || null;
      const freeSlot = findFirstAvailableScheduleSlot(allClassRosters, {
        ruangId: targetRuangId,
        pjmkId: targetPjmkId,
        preferredHari: 'Jumat',
        preferredJam: firstClass?.jam && firstClass.jam !== '-' ? firstClass.jam : '13:00 - 15:30',
      });
      const [jamMulai = '13:00', jamSelesai = '15:30'] = String(freeSlot.jam || '13:00 - 15:30')
        .split('-')
        .map((s) => s.trim());
      await kaprodiApi.addClass(course.id, {
        nama_kelas: '',
        kuota: 40,
        hari: freeSlot.hari,
        jam_mulai: jamMulai,
        jam_selesai: jamSelesai,
        ruang_id: targetRuangId,
        pjmk_id: targetPjmkId,
      });
      const updatedList = await loadData();
      if (switchTabInDrawer) {
        const refreshedCourse = updatedList.find((c) => c.id === course.id);
        const lastClass = refreshedCourse?.kelasList?.[refreshedCourse.kelasList.length - 1];
        if (lastClass) {
          handleSwitchClassTab(lastClass.nama, refreshedCourse);
        }
      }
      showToast(`Kelas paralel baru untuk ${course.kode} berhasil dibuka dengan kapasitas 40 kursi.`);
    } catch (err) {
      setStudioError(err.message || 'Gagal membuka rombel baru.');
      showToast(err.message || 'Gagal membuka rombel baru.', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  // Buka Drawer Detail Mata Kuliah & Rombel (Studio Terpadu Langsung Edit)
  const handleOpenDetailDrawer = (course, classLetter = 'A') => {
    setStudioError('');
    setSelectedCourseDetail(course);
    setActiveClassTab(classLetter);
    const targetClass = course.kelasList.find((k) => k.nama === classLetter) || course.kelasList[0];
    if (targetClass) {
      setClassEditForm({
        classId: targetClass.id,
        kuota: targetClass.kuota,
        pjmkId: targetClass.pjmkId || lecturers[0]?.id || '',
        ruangId: targetClass.ruangId || classrooms[0]?.id || '',
        hari: targetClass.hari === 'Belum Ditentukan' ? 'Senin' : targetClass.hari,
        jam: targetClass.jam === '-' ? '08:00 - 10:30' : targetClass.jam,
      });
    }
  };

  const handleSwitchClassTab = (newClassLetter, overrideCourse = null) => {
    setStudioError('');
    setActiveClassTab(newClassLetter);
    const sourceCourse = overrideCourse || selectedCourseDetail;
    if (!sourceCourse) return;
    const targetClass = sourceCourse.kelasList.find((k) => k.nama === newClassLetter);
    if (targetClass) {
      setClassEditForm({
        classId: targetClass.id,
        kuota: targetClass.kuota,
        pjmkId: targetClass.pjmkId || lecturers[0]?.id || '',
        ruangId: targetClass.ruangId || classrooms[0]?.id || '',
        hari: targetClass.hari === 'Belum Ditentukan' ? 'Senin' : targetClass.hari,
        jam: targetClass.jam === '-' ? '08:00 - 10:30' : targetClass.jam,
      });
    }
  };

  const handleSaveClassDirect = async (e) => {
    if (e) e.preventDefault();
    if (!selectedCourseDetail || submitting) return;
    setStudioError('');

    const currentKelas =
      selectedCourseDetail.kelasList.find((k) => k.nama === activeClassTab) ||
      selectedCourseDetail.kelasList[0];
    if (!currentKelas) return;

    const enrolled = currentKelas.terisi || 0;
    const newQuota = parseInt(classEditForm.kuota, 10);

    if (isNaN(newQuota) || newQuota < enrolled) {
      setStudioError(
        `Kapasitas kuota tidak boleh disetel di bawah jumlah mahasiswa yang sudah terdaftar (${enrolled} mahasiswa).`
      );
      return;
    }

    const selectedRoomId = Number(classEditForm.ruangId);

    const quotaCheck = validateQuotaAgainstClassroom(newQuota, selectedRoomId, classrooms);
    if (!quotaCheck.valid) {
      setStudioError(quotaCheck.message);
      return;
    }

    const clash = findClassScheduleConflict(
      allClassRosters,
      {
        excludeClassId: currentKelas.id,
        excludeCourseId: selectedCourseDetail.id,
        excludeClassName: activeClassTab,
        hari: classEditForm.hari,
        jam: classEditForm.jam,
        ruangId: selectedRoomId,
        pjmkId: classEditForm.pjmkId ? Number(classEditForm.pjmkId) : null,
      },
      { classrooms, lecturers }
    );

    if (clash) {
      setStudioError(clash.message);
      return;
    }

    setSubmitting(true);
    try {
      const [jamMulai = '08:00', jamSelesai = '10:30'] = String(classEditForm.jam || '08:00 - 10:30')
        .split('-')
        .map((s) => s.trim());

      await kaprodiApi.updateClassPlotting(currentKelas.id, {
        kuota: newQuota,
        hari: classEditForm.hari,
        jam_mulai: jamMulai,
        jam_selesai: jamSelesai,
        ruang_id: selectedRoomId || null,
        pjmk_id: classEditForm.pjmkId ? Number(classEditForm.pjmkId) : null,
      });
      const savedKode = selectedCourseDetail.kode;
      const savedClass = activeClassTab;
      setSelectedCourseDetail(null);
      showToast(`Pengaturan Kelas ${savedClass} (${savedKode}) berhasil disimpan.`);
    } catch (err) {
      setStudioError(err.message || 'Gagal menyimpan pengaturan kelas.');
    } finally {
      setSubmitting(false);
    }
  };

  // Request Hapus / Tutup Rombel Kelas (Kurang Peminat)
  const handleRequestDeleteClass = (currentKelas) => {
    if (!selectedCourseDetail) return;
    setStudioError('');
    if (selectedCourseDetail.kelasList.length <= 1) {
      setStudioError(
        'Mata kuliah harus memiliki minimal 1 rombel kelas aktif. Rombel terakhir tidak dapat ditutup.'
      );
      return;
    }

    const otherClasses = selectedCourseDetail.kelasList.filter((k) => k.id !== currentKelas.id);
    const defaultTarget =
      otherClasses.find((k) => k.kuota - k.terisi >= currentKelas.terisi) || otherClasses[0];

    setDeleteClassModal({
      isOpen: true,
      classId: currentKelas.id,
      courseId: selectedCourseDetail.id,
      courseName: selectedCourseDetail.nama,
      kodeMK: selectedCourseDetail.kode,
      className: currentKelas.nama,
      enrolledCount: currentKelas.terisi || 0,
      reallocateTo: defaultTarget ? String(defaultTarget.id) : '',
      reallocateTargetName: defaultTarget ? defaultTarget.nama : '',
      availableTargets: otherClasses,
    });
  };

  // Konfirmasi Eksekusi Hapus Rombel
  const handleConfirmDeleteClass = async () => {
    if (!deleteClassModal.classId || submitting) return;
    setSubmitting(true);
    try {
      const reallocateId =
        deleteClassModal.enrolledCount > 0 ? Number(deleteClassModal.reallocateTo) : null;
      await kaprodiApi.deleteClass(deleteClassModal.classId, reallocateId);

      const updatedList = await loadData();
      const updatedCourse = updatedList.find((c) => c.id === deleteClassModal.courseId);
      if (updatedCourse) {
        setSelectedCourseDetail(updatedCourse);
        const nextActive = updatedCourse.kelasList[0]?.nama || 'A';
        handleSwitchClassTab(nextActive, updatedCourse);
      }

      const targetName =
        deleteClassModal.availableTargets.find(
          (t) => String(t.id) === String(deleteClassModal.reallocateTo)
        )?.nama || deleteClassModal.reallocateTargetName;

      setDeleteClassModal((prev) => ({ ...prev, isOpen: false }));
      showToast(
        deleteClassModal.enrolledCount > 0
          ? `Kelas ${deleteClassModal.className} berhasil ditutup karena kurang peminat. ${deleteClassModal.enrolledCount} mahasiswa dialihkan ke Kelas ${targetName}.`
          : `Kelas ${deleteClassModal.className} (${deleteClassModal.kodeMK}) berhasil dihapus karena belum ada peminat.`
      );
    } catch (err) {
      setStudioError(err.message);
      setDeleteClassModal((prev) => ({ ...prev, isOpen: false }));
      showToast(err.message, 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  // Buka Modal Plotting Dosen & Ruang
  const handleOpenPlotting = (courseId, className) => {
    const targetCourse = courses.find((c) => c.id === courseId);
    const targetClass = targetCourse?.kelasList.find((k) => k.nama === className);
    if (!targetCourse || !targetClass) return;

    setPlottingError('');
    setFormPlotting({
      classId: targetClass.id,
      courseId: targetCourse.id,
      className: targetClass.nama,
      courseName: targetCourse.nama,
      kodeMK: targetCourse.kode,
      pjmkId: targetClass.pjmkId || lecturers[0]?.id || '',
      hari: targetClass.hari === 'Belum Ditentukan' ? 'Senin' : targetClass.hari,
      jam: targetClass.jam === '-' ? '08:00 - 10:30' : targetClass.jam,
      ruangId: targetClass.ruangId || classrooms[0]?.id || '',
    });
    setIsPlottingModalOpen(true);
  };

  // Simpan Plotting Dosen & Ruang dengan Deteksi Bentrok
  const handleSavePlotting = async (e) => {
    e.preventDefault();
    if (submitting || !formPlotting.classId) return;
    setPlottingError('');

    const selectedRoomId = Number(formPlotting.ruangId);
    const selectedLecturerId = Number(formPlotting.pjmkId);
    const selectedRoomName =
      classrooms.find((rm) => rm.id === selectedRoomId)?.nama || 'Ruangan Terpilih';
    const selectedLecturerName =
      lecturers.find((l) => l.id === selectedLecturerId)?.nama || 'Dosen PJMK';

    const clash = findClassScheduleConflict(
      allClassRosters,
      {
        excludeClassId: formPlotting.classId,
        excludeCourseId: formPlotting.courseId,
        excludeClassName: formPlotting.className,
        hari: formPlotting.hari,
        jam: formPlotting.jam,
        ruangId: selectedRoomId,
        pjmkId: selectedLecturerId,
      },
      { classrooms, lecturers }
    );

    if (clash) {
      setPlottingError(clash.message);
      return;
    }

    setSubmitting(true);
    try {
      const [jamMulai = '08:00', jamSelesai = '10:30'] = String(formPlotting.jam || '08:00 - 10:30')
        .split('-')
        .map((s) => s.trim());
      await kaprodiApi.updateClassPlotting(formPlotting.classId, {
        hari: formPlotting.hari,
        jam_mulai: jamMulai,
        jam_selesai: jamSelesai,
        ruang_id: selectedRoomId || null,
        pjmk_id: selectedLecturerId || null,
      });
      setIsPlottingModalOpen(false);
      showToast(
        `Plotting ${formPlotting.kodeMK} Kelas ${formPlotting.className} berhasil disimpan (${selectedLecturerName} • ${selectedRoomName}).`
      );
    } catch (err) {
      setPlottingError(err.message || 'Gagal menyimpan plotting jadwal & ruang.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 w-full max-w-7xl mx-auto pb-12">
      {/* 1. FLOATING TOAST NOTIFICATION */}
      {toastMsg && (
        <div className="fixed top-20 right-6 z-50 animate-fade-in max-w-md shadow-lg rounded-2xl overflow-hidden">
          <Alert variant={toastMsg.type} title="Notifikasi Sistem SIAKAD">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span>{toastMsg.message}</span>
              <button
                type="button"
                onClick={() => setToastMsg(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <CloseIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </Alert>
        </div>
      )}

      {/* 2. COMPACT OPERATIONAL HEADER & ACTION BAR */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
        {/* Top Row: Title, Quick Summary, & Primary Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <h1 className="text-xl font-heading font-extrabold text-[#23364A] tracking-tight">
                Penetapan Mata Kuliah & Jadwal Perkuliahan
              </h1>
              <span
                onClick={handleOpenPeriodeModal}
                className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-blue-50 text-[#0878C9] border border-blue-200/70 cursor-pointer hover:opacity-85 transition-opacity"
                title="Klik untuk atur semester & masa KRS"
              >
                {periodeKRS.semester}
              </span>
              <span
                onClick={handleOpenPeriodeModal}
                className={`text-xs px-2.5 py-0.5 rounded-full font-bold border cursor-pointer hover:opacity-85 transition-opacity ${
                  periodeKRS.status === 'AKTIF'
                    ? 'bg-[#DDF7F0] text-[#178b7b] border-[#20B5A0]/30'
                    : periodeKRS.status === 'BELUM_DIBUKA'
                    ? 'bg-blue-50 text-[#0878C9] border-blue-200/70'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
                title="Klik untuk atur jadwal KRS, KPRS & penutupan serentak"
              >
                {periodeKRS.status === 'AKTIF'
                  ? `Masa ${periodeKRS.fase === 'KRS' ? 'KRS' : 'KPRS'} Aktif (s/d ${periodeKRS.tanggalSelesai})`
                  : periodeKRS.status === 'BELUM_DIBUKA'
                  ? `Pra-KRS (Dibuka ${periodeKRS.tanggalMulai})`
                  : 'Masa KPRS Ditutup (Serentak)'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span><strong>{metrics.totalMK}</strong> Mata Kuliah</span>
              <span>&bull;</span>
              <span><strong>{metrics.totalRombel}</strong> Rombel Kelas</span>
              <span>&bull;</span>
              <span>Keterisian <strong>{metrics.totalTerisi}/{metrics.totalKapasitas}</strong> ({formatPersenDisplay(metrics.totalTerisi, metrics.totalKapasitas)})</span>
              <span>&bull;</span>
              <span><strong>{lecturers.length}</strong> Dosen Prodi</span>
              {plottingMetrics.belumLengkap > 0 && (
                <>
                  <span>&bull;</span>
                  <span className="font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200/80">
                    {plottingMetrics.belumLengkap} Rombel Butuh Plotting
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefreshData}
              disabled={loading}
              className="text-slate-600 hover:text-slate-900"
              title="Muat ulang data terbaru dari server"
            >
              <RefreshIcon className="w-4 h-4 mr-1.5" />
              Sinkronisasi Data
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={handleOpenPeriodeModal}
              className="font-bold text-slate-700 border-slate-200 hover:border-[#0878C9] hover:text-[#0878C9] transition-all"
              title="Tentukan jadwal KRS, KPRS & waktu penutupan serentak untuk seluruh mahasiswa"
            >
              <span
                className={`w-2 h-2 rounded-full mr-1.5 shrink-0 ${
                  periodeKRS.status === 'AKTIF'
                    ? 'bg-[#20B5A0]'
                    : periodeKRS.status === 'BELUM_DIBUKA'
                    ? 'bg-[#0878C9]'
                    : 'bg-rose-500'
                }`}
              />
              Atur Jadwal KRS &amp; KPRS (
              {periodeKRS.status === 'AKTIF'
                ? 'Aktif'
                : periodeKRS.status === 'BELUM_DIBUKA'
                ? 'Pra-KRS'
                : 'Tutup'}
              )
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={handleOpenAddModal}
            >
              <PlusIcon className="w-4 h-4 shrink-0" />
              <span>Tambah Mata Kuliah</span>
            </Button>
          </div>
        </div>

        {/* Bottom Row: Primary Underline Tabs (Khusus Pergantian Konteks Panel Utama) + Search */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
          <div className="flex items-center gap-6 border-b border-slate-200 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setMainTab('KATALOG')}
              className={`pb-2.5 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                mainTab === 'KATALOG'
                  ? 'border-[#0878C9] text-[#0878C9]'
                  : 'border-transparent text-slate-500 hover:text-[#23364A]'
              }`}
            >
              <BookOpenIcon className="w-3.5 h-3.5" />
              <span>Penetapan MK & Kuota</span>
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${
                  mainTab === 'KATALOG'
                    ? 'bg-blue-50 text-[#0878C9]'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {courses.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMainTab('ROSTER')}
              className={`pb-2.5 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                mainTab === 'ROSTER'
                  ? 'border-[#0878C9] text-[#0878C9]'
                  : 'border-transparent text-slate-500 hover:text-[#23364A]'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Dosen Pengampu & Ruang</span>
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${
                  plottingMetrics.belumLengkap > 0
                    ? 'bg-rose-50 text-rose-700 font-bold border border-rose-200/70'
                    : mainTab === 'ROSTER'
                    ? 'bg-blue-50 text-[#0878C9]'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {allClassRosters.length} Rombel
              </span>
            </button>
          </div>

          {/* Quick Search */}
          <div className="relative w-full sm:w-72 pb-0.5">
            <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari kode, nama MK, dosen, ruang..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0878C9]/30 focus:border-[#0878C9]"
            />
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* VIEW TAB 1: KATALOG MATA KULIAH & KUOTA */}
      {/* ========================================================================= */}
      {mainTab === 'KATALOG' && (
        <div className="space-y-4">
          {/* Sub-toolbar: Dropdown Filter (Multi-Opsi) + Segmented Status (3 Opsi) + View Switcher */}
          <div className="flex items-center justify-between gap-3 flex-wrap bg-white p-3.5 rounded-2xl border border-slate-200/90 shadow-2xs">
            <div className="flex items-center gap-3 flex-wrap">
              {/* Dropdown Semester & Sifat (Lebih ringkas untuk 5+ opsi filter) */}
              <div className="flex items-center gap-2">
                <label htmlFor="filter-semester" className="text-xs font-semibold text-slate-500">
                  Semester:
                </label>
                <select
                  id="filter-semester"
                  value={selectedSemester}
                  onChange={(e) => setSelectedSemester(e.target.value)}
                  className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50/70 text-[#23364A] hover:border-slate-300 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0878C9]/20 cursor-pointer"
                >
                  <option value="ALL">Semua Semester & Sifat</option>
                  <option value="2">Semester 2</option>
                  <option value="4">Semester 4</option>
                  <option value="6">Semester 6</option>
                  <option value="PILIHAN">Mata Kuliah Pilihan</option>
                </select>
              </div>

              {/* Segmented Control Status Penawaran (3 opsi cepat yang sering dibandingkan) */}
              <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/70">
                {[
                  { id: 'ALL', label: `Semua (${offeringCounts.total})` },
                  { id: 'DITAWARKAN', label: `Ditawarkan (${offeringCounts.ditawarkan})` },
                  { id: 'TIDAK_DITAWARKAN', label: `Belum Dibuka (${offeringCounts.tidakDitawarkan})` },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedOfferingStatus(opt.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      selectedOfferingStatus === opt.id
                        ? 'bg-white text-[#0878C9] shadow-2xs'
                        : 'text-slate-600 hover:text-[#23364A]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Segmented View Toggle (2 opsi: Kartu vs Tabel) */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/70">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white text-[#0878C9] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kartu
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white text-[#0878C9] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tabel
              </button>
            </div>
          </div>

          {/* Grid View Mode — Clean Card Anatomy (Hanya Data Terpenting, Detail di Drawer) */}
          {viewMode === 'grid' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCourses.length === 0 ? (
                <div className="col-span-full py-16 text-center bg-white rounded-2xl border border-dashed border-slate-300 p-8 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
                    <SearchIcon className="w-6 h-6" />
                  </div>
                  <div className="font-bold text-[#23364A] text-sm">Tidak Ada Mata Kuliah Ditemukan</div>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Coba sesuaikan kata kunci pencarian atau ubah filter untuk melihat mata kuliah lainnya.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedSemester('ALL');
                      setSelectedOfferingStatus('ALL');
                    }}
                  >
                    Reset Filter Pencarian
                  </Button>
                </div>
              ) : (
                filteredCourses.map((mk) => {
                  const isOffered = (mk.statusPenawaran || 'DITAWARKAN') === 'DITAWARKAN';
                  const totalKapasitas = mk.kelasList.reduce((sum, k) => sum + k.kuota, 0);
                  const totalTerisi = mk.kelasList.reduce((sum, k) => sum + k.terisi, 0);
                  const totalAntrean = mk.kelasList.reduce((sum, k) => sum + k.antrean, 0);
                  const persentase = totalKapasitas > 0 ? Math.round((totalTerisi / totalKapasitas) * 100) : 0;
                  const isPenuhSemua = totalTerisi >= totalKapasitas;

                  return (
                    <div
                      key={mk.id}
                      className="bg-white rounded-2xl border border-slate-200/90 p-5 flex flex-col justify-between transition-all hover:shadow-md hover:border-[#0878C9]/40 group h-full"
                    >
                      {/* 1. Header Eyebrow (Tipografi Ringkas + 1 Badge Status) & Content Title */}
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs min-w-0 truncate">
                            <span className="font-mono font-bold text-[#0878C9] shrink-0">
                              {mk.kode}
                            </span>
                            <span className="text-slate-300">&middot;</span>
                            <span className="text-slate-500 font-medium truncate">
                              {mk.sks} SKS &middot; Sem {mk.semester} &middot; {mk.sifat}
                            </span>
                          </div>

                          <Badge
                            variant={isOffered ? 'success' : 'neutral'}
                            size="xs"
                            className="shrink-0"
                          >
                            {isOffered ? 'Ditawarkan' : 'Belum Dibuka'}
                          </Badge>
                        </div>

                        <h3
                          onClick={() => handleOpenDetailDrawer(mk, 'A')}
                          className="font-heading font-bold text-[15px] text-[#23364A] group-hover:text-[#0878C9] transition-colors cursor-pointer line-clamp-2 mt-2.5 leading-snug"
                          title={mk.nama}
                        >
                          {mk.nama}
                        </h3>

                        <p
                          className="text-xs text-slate-500 mt-1 truncate"
                          title={`Dosen PJMK: ${mk.kelasList[0]?.pjmk || 'Belum Ditetapkan'}`}
                        >
                          PJMK:{' '}
                          <span className="font-medium text-slate-700">
                            {mk.kelasList[0]?.pjmk || 'Belum Ditetapkan'}
                          </span>
                        </p>
                      </div>

                      {/* 2. Metric Region (Ringkasan Kuota & Antrean jika ada) + 3. Footer Action */}
                      <div className="mt-5 pt-3.5 border-t border-slate-100 space-y-4">
                        {isOffered ? (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500 font-medium">
                                Kuota ({mk.kelasList.length} Rombel)
                              </span>
                              <span className="font-mono font-bold text-[#23364A]">
                                {totalTerisi}/{totalKapasitas}{' '}
                                <span
                                  className={`font-sans font-bold ml-0.5 ${
                                    isPenuhSemua ? 'text-rose-600' : 'text-[#178b7b]'
                                  }`}
                                >
                                  ({persentase}%)
                                </span>
                              </span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  isPenuhSemua ? 'bg-rose-500' : 'bg-[#20B5A0]'
                                }`}
                                style={{ width: `${Math.min(100, persentase)}%` }}
                              />
                            </div>

                            {totalAntrean > 0 && (
                              <div className="pt-1 flex items-center gap-1.5 text-xs font-semibold text-rose-600">
                                <AlertTriangleIcon className="w-3.5 h-3.5 shrink-0" />
                                <span>Waiting List: {totalAntrean} mahasiswa menunggu</span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400 leading-relaxed">
                            Arsip kurikulum &mdash; tidak ditampilkan di portal KRS mahasiswa semester ini.
                          </p>
                        )}

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-slate-400 truncate">
                            {isOffered
                              ? mk.prasyarat && mk.prasyarat !== '-'
                                ? 'Ada Prasyarat'
                                : 'Tanpa Prasyarat'
                              : 'Arsip Semester Ini'}
                          </span>

                          {isOffered ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenDetailDrawer(mk, 'A')}
                              className="!px-3 !py-1.5 text-xs font-bold gap-1.5 hover:bg-[#0878C9] hover:text-white hover:border-[#0878C9] transition-colors shrink-0"
                            >
                              <EditIcon className="w-3.5 h-3.5" />
                              Kelola Detail
                            </Button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleToggleOffering(mk)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#178b7b] bg-[#DDF7F0] hover:bg-[#20B5A0] hover:text-white rounded-xl border border-[#20B5A0]/30 transition-colors cursor-pointer shrink-0"
                            >
                              <PlusIcon className="w-3.5 h-3.5" />
                              Buka Penawaran
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Table View Mode — Desain Bersih, Ringkas, & Bebas Redundansi */}
          {viewMode === 'table' && (
            <Card>
              <CardBody className="p-0 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] text-slate-600 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200/90">
                    <tr>
                      <th className="py-3.5 px-5">Mata Kuliah & Kurikulum</th>
                      <th className="py-3.5 px-4">Dosen PJMK & Ruangan</th>
                      <th className="py-3.5 px-4">Kapasitas & Kuota Rombel</th>
                      <th className="py-3.5 px-3 text-center">Waiting List</th>
                      <th className="py-3.5 px-5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCourses.map((mk) => {
                      const isOffered = (mk.statusPenawaran || 'DITAWARKAN') === 'DITAWARKAN';
                      const totalCap = mk.kelasList.reduce((sum, k) => sum + k.kuota, 0);
                      const totalTer = mk.kelasList.reduce((sum, k) => sum + k.terisi, 0);
                      const totalAnt = mk.kelasList.reduce((sum, k) => sum + k.antrean, 0);
                      const pers = totalCap > 0 ? Math.round((totalTer / totalCap) * 100) : 0;

                      return (
                        <tr
                          key={mk.id}
                          className="hover:bg-blue-50/30 transition-colors group"
                        >
                          {/* 1. Mata Kuliah & Kurikulum */}
                          <td className="py-4 px-5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                onClick={() => handleOpenDetailDrawer(mk, 'A')}
                                className="font-bold text-[#23364A] text-sm group-hover:text-[#0878C9] cursor-pointer transition-colors"
                                title="Klik untuk kelola detail mata kuliah"
                              >
                                {mk.nama}
                              </span>
                              <Badge variant={isOffered ? 'success' : 'neutral'} size="xs">
                                {isOffered ? 'Ditawarkan' : 'Belum Dibuka'}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-1.5 mt-1 text-[11px] text-slate-500">
                              <span className="font-mono font-bold text-[#0878C9]">{mk.kode}</span>
                              <span className="text-slate-300">&middot;</span>
                              <span>{mk.sks} SKS</span>
                              <span className="text-slate-300">&middot;</span>
                              <span>Sem {mk.semester}</span>
                              <span className="text-slate-300">&middot;</span>
                              <span>{mk.sifat}</span>
                            </div>
                          </td>

                          {/* 2. Dosen PJMK & Ruangan */}
                          <td className="py-4 px-4">
                            <div className="font-semibold text-[#23364A] text-xs truncate max-w-[220px]" title={mk.kelasList[0]?.pjmk}>
                              {mk.kelasList[0]?.pjmk || 'Belum Ditetapkan'}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate max-w-[220px] mt-0.5" title={mk.kelasList[0]?.ruang}>
                              {mk.kelasList[0]?.ruang || 'Belum Ditentukan'}
                            </div>
                          </td>

                          {/* 3. Kapasitas & Kuota Rombel (Disatukan: Angka Terisi + Bar + Chips) */}
                          <td className="py-4 px-4 min-w-[220px]">
                            {isOffered ? (
                              <>
                                <div className="space-y-1.5 mb-2">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="font-bold text-[#23364A] font-mono text-[11px]">
                                      {totalTer} / {totalCap} Kursi
                                    </span>
                                    <span
                                      className={`text-[11px] font-bold ${
                                        pers >= 100 ? 'text-rose-600' : 'text-[#178b7b]'
                                      }`}
                                    >
                                      {pers}%
                                    </span>
                                  </div>
                                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all duration-300 ${
                                        pers >= 100 ? 'bg-rose-500' : 'bg-[#20B5A0]'
                                      }`}
                                      style={{ width: `${Math.min(100, pers)}%` }}
                                    />
                                  </div>
                                </div>

                                {/* Chips Rombel Ringkas */}
                                <div className="flex flex-wrap items-center gap-1">
                                  {mk.kelasList.map((k) => (
                                    <span
                                      key={k.nama}
                                      onClick={() => handleOpenDetailDrawer(mk, k.nama)}
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer transition-colors ${
                                        k.terisi >= k.kuota
                                          ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                                          : 'bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-[#0878C9]'
                                      }`}
                                      title={`Kelas ${k.nama}: ${k.terisi}/${k.kuota} kursi. Klik untuk detail.`}
                                    >
                                      {k.nama}: {k.terisi}/{k.kuota}
                                    </span>
                                  ))}
                                </div>
                              </>
                            ) : (
                              <div className="text-[11px] text-slate-400 italic">
                                Belum ditawarkan semester ini (0 Rombel)
                              </div>
                            )}
                          </td>

                          {/* 4. Antrean (Waiting List) */}
                          <td className="py-4 px-3 text-center">
                            {isOffered && totalAnt > 0 ? (
                              <span
                                onClick={() => handleOpenDetailDrawer(mk, 'A')}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-rose-50 text-rose-700 border border-rose-200 cursor-pointer shadow-2xs hover:bg-rose-100 transition-colors"
                                title={`${totalAnt} mahasiswa mengantre untuk kelas ini. Klik untuk kelola.`}
                              >
                                <AlertTriangleIcon className="w-3 h-3 text-rose-600" />
                                {totalAnt} Mhs
                              </span>
                            ) : (
                              <span className="text-slate-300 font-mono text-xs">-</span>
                            )}
                          </td>

                          {/* 5. Aksi: 1 Tombol "Kelola MK" Tunggal yang Jelas atau Buka Penawaran */}
                          <td className="py-4 px-5 text-right">
                            {isOffered ? (
                              <button
                                type="button"
                                onClick={() => handleOpenDetailDrawer(mk, 'A')}
                                title={`Kelola Kuota, Rombel & Plotting: ${mk.nama}`}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#0878C9] bg-blue-50 hover:bg-[#0878C9] hover:text-white rounded-xl border border-blue-200/80 transition-all cursor-pointer shadow-2xs group/btn"
                              >
                                <EditIcon className="w-3.5 h-3.5 text-[#0878C9] group-hover/btn:text-white transition-colors" />
                                <span>Kelola MK</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleToggleOffering(mk)}
                                title={`Buka Penawaran Semester Ini: ${mk.nama}`}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#178b7b] bg-[#DDF7F0] hover:bg-[#20B5A0] hover:text-white rounded-xl border border-[#20B5A0]/40 transition-all cursor-pointer shadow-2xs group/btn"
                              >
                                <CheckCircleIcon className="w-3.5 h-3.5 text-[#178b7b] group-hover/btn:text-white transition-colors" />
                                <span>Buka Penawaran</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </CardBody>
            </Card>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW TAB 2: PLOTTING JADWAL & RUANG ROMBEL */}
      {/* ========================================================================= */}
      {mainTab === 'ROSTER' && (
        <div className="space-y-4">
          {/* Sub-toolbar Roster Filters: Segmented Status (3 Opsi) + Dropdown Hari (6 Opsi) */}
          <div className="flex items-center justify-between gap-3 flex-wrap bg-white p-3.5 rounded-2xl border border-slate-200/90 shadow-2xs">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/70">
                {[
                  { id: 'ALL', label: 'Semua Rombel' },
                  { id: 'UNASSIGNED', label: 'Butuh Plotting' },
                  { id: 'ASSIGNED', label: 'Terjadwal Lengkap' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelectedPlottingStatus(tab.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      selectedPlottingStatus === tab.id
                        ? 'bg-white text-[#0878C9] shadow-2xs'
                        : 'text-slate-600 hover:text-[#23364A]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Dropdown Hari Kuliah (Lebih tepat untuk 6 opsi hari daripada 6 tombol berjajar) */}
              <div className="flex items-center gap-2">
                <label htmlFor="filter-hari-roster" className="text-xs font-semibold text-slate-500">
                  Hari:
                </label>
                <select
                  id="filter-hari-roster"
                  value={selectedHari}
                  onChange={(e) => setSelectedHari(e.target.value)}
                  className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50/70 text-[#23364A] hover:border-slate-300 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#0878C9]/20 cursor-pointer"
                >
                  <option value="ALL">Semua Hari (Senin - Jumat)</option>
                  {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'].map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="text-xs text-slate-500 font-medium mr-1">
                Menampilkan <strong>{filteredRosters.length}</strong> rombel kelas
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={autoPlotting || submitting}
                onClick={() => handleAutoPlot('REBALANCE_ALL')}
                title="Susun ulang seluruh kelas ditawarkan untuk menyeimbangkan beban SKS dosen & slot ruang tanpa bentrok"
              >
                <RefreshIcon className={`w-3.5 h-3.5 ${autoPlotting ? 'animate-spin' : ''}`} />
                <span>Seimbangkan Semua</span>
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={autoPlotting || submitting}
                onClick={() => handleAutoPlot('CONFLICTS_AND_UNASSIGNED')}
                title="Otomatis lengkapi jadwal kosong & selesaikan bentrok ruang/dosen tanpa mengubah jadwal aman"
              >
                <CheckCircleIcon className="w-3.5 h-3.5" />
                <span>{autoPlotting ? 'Memproses...' : 'Auto-Plot Atasi Bentrok'}</span>
              </Button>
            </div>
          </div>

          {/* Roster Table — Clean 5 Columns dengan Visual Grouping per Mata Kuliah */}
          <Card>
            <CardBody className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] text-slate-500 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200/90">
                  <tr>
                    <th className="py-3.5 px-5">Mata Kuliah &amp; Kelas</th>
                    <th className="py-3.5 px-4">Dosen PJMK</th>
                    <th className="py-3.5 px-4">Jadwal &amp; Ruang</th>
                    <th className="py-3.5 px-4">Kuota &amp; Status</th>
                    <th className="py-3.5 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRosters.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-14 text-center space-y-2.5 text-slate-500">
                        <div className="font-bold text-[#23364A] text-sm">
                          Tidak Ada Rombel Sesuai Filter
                        </div>
                        <p className="text-xs text-slate-400">
                          Coba ubah filter status plotting, hari kuliah, atau kata kunci pencarian.
                        </p>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSearchQuery('');
                            setSelectedPlottingStatus('ALL');
                            setSelectedHari('ALL');
                          }}
                        >
                          Reset Filter
                        </Button>
                      </td>
                    </tr>
                  ) : (
                    filteredRosters.map((roster, idx) => {
                      const prevRoster = idx > 0 ? filteredRosters[idx - 1] : null;
                      const isSameCourseAsPrev = prevRoster?.courseId === roster.courseId;
                      const isFull = roster.terisi >= roster.kuota;
                      const hasSchedule = roster.hari && roster.hari !== 'Belum Ditentukan';
                      const hasRoom = roster.ruang && roster.ruang !== 'Belum Ditetapkan';
                      const hasPjmk = roster.pjmk && roster.pjmk !== 'Belum Ditetapkan';

                      return (
                        <tr
                          key={`${roster.courseId}-${roster.className}`}
                          className={`hover:bg-slate-50/80 transition-colors ${
                            idx === 0
                              ? ''
                              : isSameCourseAsPrev
                              ? 'border-t border-slate-100'
                              : 'border-t border-slate-200/90'
                          }`}
                        >
                          {/* 1. Mata Kuliah & Kelas (De-duplikasi visual saat rombel MK sama berurutan) */}
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`font-mono font-bold text-[11px] px-2 py-0.5 rounded-md shrink-0 ${
                                  isSameCourseAsPrev
                                    ? 'bg-slate-100 text-slate-700'
                                    : 'bg-blue-50 text-[#0878C9]'
                                }`}
                              >
                                Kelas {roster.className}
                              </span>

                              {isSameCourseAsPrev ? (
                                <span className="text-xs text-slate-400 font-medium truncate">
                                  {roster.namaMK} &middot; {roster.kodeMK}
                                </span>
                              ) : (
                                <div className="min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenPlotting(roster.courseId, roster.className)}
                                    className="font-bold text-[#23364A] hover:text-[#0878C9] text-xs text-left transition-colors cursor-pointer block truncate"
                                  >
                                    {roster.namaMK}
                                  </button>
                                  <div className="text-[11px] text-slate-500 mt-0.5">
                                    <span className="font-mono font-semibold text-[#0878C9]">
                                      {roster.kodeMK}
                                    </span>{' '}
                                    &middot; {roster.sks} SKS &middot; Sem {roster.semester}
                                  </div>
                                </div>
                              )}
                            </div>
                          </td>

                          {/* 2. Dosen PJMK */}
                          <td className="py-3.5 px-4">
                            <span
                              className={`font-semibold text-xs ${
                                hasPjmk ? 'text-[#23364A]' : 'text-rose-600'
                              }`}
                            >
                              {roster.pjmk}
                            </span>
                          </td>

                          {/* 3. Jadwal & Ruang (Disatukan agar mudah dipindai tanpa kotak-kotak) */}
                          <td className="py-3.5 px-4">
                            {hasSchedule ? (
                              <div>
                                <div className="font-semibold text-[#23364A] text-xs">
                                  {roster.hari}, <span className="font-mono">{roster.jam}</span>
                                </div>
                                <div
                                  className={`text-[11px] mt-0.5 ${
                                    hasRoom ? 'text-slate-500' : 'text-rose-600 font-medium'
                                  }`}
                                >
                                  {roster.ruang}
                                </div>
                              </div>
                            ) : (
                              <span className="text-rose-600 font-medium text-xs">
                                Belum dijadwalkan
                              </span>
                            )}
                          </td>

                          {/* 4. Kuota & Status (Angka tabular bersih + 1 Badge status) */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <span
                                className={`font-mono font-bold text-xs tabular-nums ${
                                  isFull ? 'text-rose-600' : 'text-[#23364A]'
                                }`}
                              >
                                {roster.terisi}/{roster.kuota}
                              </span>
                              <Badge variant={roster.isAssigned ? 'success' : 'danger'} size="xs">
                                {roster.isAssigned ? 'Terjadwal' : 'Butuh Plotting'}
                              </Badge>
                            </div>
                          </td>

                          {/* 5. Aksi Jelas (Teks + Ikon) */}
                          <td className="py-3.5 px-5 text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenPlotting(roster.courseId, roster.className)}
                              className="!px-3 !py-1.5 text-xs font-bold gap-1.5 hover:bg-[#0878C9] hover:text-white hover:border-[#0878C9] transition-colors"
                            >
                              <EditIcon className="w-3.5 h-3.5" />
                              Atur
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </CardBody>
          </Card>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7. SLIDE-OVER DETAIL & MANAGEMENT STUDIO (Langsung Edit, Bebas Nested Modal) */}
      {/* ========================================================================= */}
      <Drawer
        isOpen={Boolean(selectedCourseDetail)}
        onClose={() => setSelectedCourseDetail(null)}
        maxWidth="max-w-xl"
      >
        {selectedCourseDetail && (
          <div className="flex flex-col flex-1 min-h-0 bg-slate-50/50">
            {/* Drawer Header */}
            <DrawerHeader
              title={selectedCourseDetail.nama}
              subtitle={`${selectedCourseDetail.kode} • ${selectedCourseDetail.sks} SKS (${selectedCourseDetail.sifat}) • Semester ${selectedCourseDetail.semester}`}
              icon={<BookOpenIcon className="w-5 h-5 text-[#0878C9]" />}
              onClose={() => setSelectedCourseDetail(null)}
            />

            {/* Status Penawaran Semester Ini Banner */}
            {(() => {
              const isOffered = (selectedCourseDetail.statusPenawaran || 'DITAWARKAN') === 'DITAWARKAN';
              return (
                <div
                  className={`px-5 py-3 border-b flex items-center justify-between gap-3 flex-wrap ${
                    isOffered ? 'bg-[#DDF7F0]/50 border-[#20B5A0]/30' : 'bg-slate-100/90 border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        isOffered ? 'bg-[#20B5A0]' : 'bg-slate-400'
                      }`}
                    />
                    <div>
                      <div className="text-xs font-bold text-[#23364A] flex items-center gap-2">
                        <span>Penawaran Semester Ini:</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-extrabold border ${
                            isOffered
                              ? 'bg-[#DDF7F0] text-[#178b7b] border-[#20B5A0]/40'
                              : 'bg-slate-200 text-slate-700 border-slate-300'
                          }`}
                        >
                          {isOffered ? 'DITAWARKAN (Muncul di KRS Mhs)' : 'TIDAK DITAWARKAN (Arsip)'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {isOffered
                          ? 'Mata kuliah ini aktif dijadwalkan dan dapat diprogram mahasiswa saat masa KRS.'
                          : 'Mata kuliah ini disembunyikan dari portal KRS mahasiswa semester ini.'}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant={isOffered ? 'outline' : 'primary'}
                    size="sm"
                    isLoading={submitting}
                    onClick={() => handleToggleOffering(selectedCourseDetail)}
                    className={
                      isOffered
                        ? '!border-rose-300 !text-rose-700 hover:!bg-rose-50 cursor-pointer'
                        : '!bg-[#20B5A0] hover:!bg-[#178b7b] !text-white cursor-pointer'
                    }
                  >
                    {isOffered ? 'Nonaktifkan Penawaran' : 'Aktifkan & Buka Penawaran'}
                  </Button>
                </div>
              );
            })()}

            {/* Prasyarat Selector Bar (Dropdown Pengaturan Prasyarat Kurikulum) */}
            <div className="px-5 py-2.5 bg-white border-b border-slate-200/80 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                  <BookOpenIcon className="w-3.5 h-3.5 text-[#0878C9]" />
                  Prasyarat MK:
                </span>
                <select
                  value={
                    selectedCourseDetail.prasyarat && selectedCourseDetail.prasyarat !== '-'
                      ? selectedCourseDetail.prasyarat
                      : ''
                  }
                  onChange={async (e) => {
                    const newPrereq = e.target.value || '-';
                    try {
                      await kaprodiApi.updateCourse(selectedCourseDetail.id, { prasyarat: newPrereq });
                      showToast(
                        `Prasyarat kelulusan ${selectedCourseDetail.kode} berhasil diubah: ${
                          newPrereq === '-' ? 'Tanpa Prasyarat' : newPrereq
                        }`
                      );
                    } catch (err) {
                      showToast(err.message || 'Gagal memperbarui prasyarat mata kuliah.', 'danger');
                    }
                  }}
                  className="min-w-0 flex-1 px-2.5 py-1 text-xs rounded-lg border border-slate-300 bg-slate-50 font-semibold text-slate-800 focus:bg-white focus:ring-2 focus:ring-[#0878C9]/20"
                >
                  <option value="">-- Tanpa Prasyarat (Bebas Diambil) --</option>
                  {prereqCourseOptions
                    .filter((c) => c.nama !== selectedCourseDetail.nama)
                    .map((c) => (
                      <option key={`${c.kode}-${c.nama}`} value={`${c.nama} (min. C)`}>
                        {c.kode} - {c.nama}
                      </option>
                    ))}
                </select>
              </div>

              <div className="text-[11px] font-semibold shrink-0 whitespace-nowrap">
                {selectedCourseDetail.prasyarat && selectedCourseDetail.prasyarat !== '-' ? (
                  <span className="text-[#0878C9] bg-blue-50 px-2 py-0.5 rounded border border-blue-200/60">
                    Wajib Lulus
                  </span>
                ) : (
                  <span className="text-[#178b7b] bg-[#DDF7F0] px-2 py-0.5 rounded border border-[#20B5A0]/30">
                    Bebas Diambil
                  </span>
                )}
              </div>
            </div>

            {/* Sub-header Tab Rombel (Switch antar kelas langsung) */}
            <div className="px-5 py-3 bg-[#F4FAFD] border-b border-slate-200/80 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                <span className="text-xs font-bold text-slate-500 shrink-0 mr-1">Rombel:</span>
                {selectedCourseDetail.kelasList.map((k) => (
                  <button
                    key={k.nama}
                    type="button"
                    onClick={() => handleSwitchClassTab(k.nama)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex flex-col items-center justify-center gap-0.5 ${
                      activeClassTab === k.nama
                        ? 'bg-[#0878C9] text-white shadow-xs'
                        : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <span className="whitespace-nowrap leading-tight">Kelas {k.nama}</span>
                    <span
                      className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-md leading-none ${
                        activeClassTab === k.nama
                          ? 'bg-white/20 text-white'
                          : k.terisi >= k.kuota
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {k.terisi}/{k.kuota}
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={() => handleQuickAddClass(selectedCourseDetail, true)}
                className="px-2.5 py-1.5 text-xs font-bold rounded-xl bg-[#DDF7F0] text-[#178b7b] border border-[#20B5A0]/30 hover:bg-[#20B5A0] hover:text-white transition-colors shrink-0 cursor-pointer flex items-center gap-1 disabled:opacity-50"
                title="Buka rombel kelas baru"
              >
                <PlusIcon className="w-3.5 h-3.5" />
                <span>Rombel</span>
              </button>
            </div>

            {/* Drawer Body (Form Edit Langsung — Tanpa Nested Modal!) */}
            <DrawerBody className="p-5 space-y-4">
              {(() => {
                const currentKelas =
                  selectedCourseDetail.kelasList.find((k) => k.nama === activeClassTab) ||
                  selectedCourseDetail.kelasList[0];

                if (!currentKelas) return null;

                // Live collision check for current form input
                const selectedRoomId = Number(classEditForm.ruangId);

    const quotaCheck = validateQuotaAgainstClassroom(newQuota, selectedRoomId, classrooms);
    if (!quotaCheck.valid) {
      setStudioError(quotaCheck.message);
      return;
    }
                const selectedRoomName =
                  classrooms.find((rm) => rm.id === selectedRoomId)?.nama || 'Ruangan Terpilih';
                const currentBentrok = allClassRosters.find(
                  (r) =>
                    (r.courseId !== selectedCourseDetail.id || r.className !== activeClassTab) &&
                    r.hari === classEditForm.hari &&
                    selectedRoomId > 0 &&
                    Number(r.ruangId) === selectedRoomId &&
                    r.jam === classEditForm.jam
                );

                return (
                  <div className="space-y-4">
                    {studioError && (
                      <Alert variant="danger" title="Validasi Rombel & Jadwal">
                        {studioError}
                      </Alert>
                    )}
                    {/* CARD 1: KUOTA & KAPASITAS KELAS */}
                    <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <div>
                          <span className="text-[11px] font-bold text-[#0878C9] uppercase tracking-wider block">
                            Kapasitas Kuota: Kelas {currentKelas.nama}
                          </span>
                          <span className="text-xs text-slate-500">
                            Terisi <strong>{currentKelas.terisi}</strong> dari {classEditForm.kuota} kursi
                            {currentKelas.terisi === 0 && (
                              <span className="ml-1.5 text-slate-400 font-semibold">(0 Peminat)</span>
                            )}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-heading font-extrabold text-[#23364A] mr-1">
                            {Math.round((currentKelas.terisi / Math.max(1, classEditForm.kuota)) * 100)}%
                          </span>
                          {selectedCourseDetail.kelasList.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRequestDeleteClass(currentKelas)}
                              className="px-2.5 py-1 text-xs font-bold text-rose-600 hover:text-white bg-rose-50 hover:bg-rose-600 border border-rose-200/80 rounded-xl transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                              title={`Tutup / Hapus Kelas ${currentKelas.nama} jika peminatnya kurang`}
                            >
                              <TrashIcon className="w-3.5 h-3.5" />
                              <span>Hapus Rombel</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Progress Bar Visual */}
                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            currentKelas.terisi >= classEditForm.kuota ? 'bg-rose-500' : 'bg-[#20B5A0]'
                          }`}
                          style={{
                            width: `${Math.min(100, (currentKelas.terisi / Math.max(1, classEditForm.kuota)) * 100)}%`,
                          }}
                        />
                      </div>

                      {/* Input Stepper Kuota Langsung */}
                      <div className="flex items-center justify-between gap-3 pt-1">
                        <label className="text-xs font-bold text-slate-700">
                          Batas Kuota Kursi (Maks{' '}
                          {
                            validateQuotaAgainstClassroom(
                              classEditForm.kuota,
                              classEditForm.ruangId,
                              classrooms
                            ).maxQuota
                          }
                          ):
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const nextVal = Math.max(currentKelas.terisi, Number(classEditForm.kuota) - 5);
                              setClassEditForm({ ...classEditForm, kuota: nextVal });
                            }}
                            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 flex items-center justify-center cursor-pointer text-xs"
                            title="Kurangi 5 kursi"
                          >
                            -5
                          </button>
                          <input
                            type="number"
                            min={currentKelas.terisi}
                            max={
                              validateQuotaAgainstClassroom(
                                classEditForm.kuota,
                                classEditForm.ruangId,
                                classrooms
                              ).maxQuota
                            }
                            value={classEditForm.kuota}
                            onChange={(e) => setClassEditForm({ ...classEditForm, kuota: e.target.value })}
                            className="w-20 px-2 py-1.5 text-sm font-bold text-center bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#0878C9]/30"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const maxRoom = validateQuotaAgainstClassroom(
                                classEditForm.kuota,
                                classEditForm.ruangId,
                                classrooms
                              ).maxQuota;
                              const nextVal = Math.min(maxRoom, Number(classEditForm.kuota) + 5);
                              setClassEditForm({ ...classEditForm, kuota: nextVal });
                            }}
                            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 flex items-center justify-center cursor-pointer text-xs"
                            title="Tambah 5 kursi"
                          >
                            +5
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* CARD 2: PLOTTING DOSEN & RUANG (Direct Editing) */}
                    <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-3.5">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <h4 className="font-heading font-bold text-xs uppercase tracking-wider text-[#23364A] flex items-center gap-1.5">
                          <CalendarIcon className="w-4 h-4 text-[#0878C9]" />
                          Jadwal Kuliah & Ruang Kelas {currentKelas.nama}
                        </h4>
                        <span className="text-[10px] text-slate-400 font-medium">Anti-Bentrok</span>
                      </div>

                      {/* Inline Collision Warning */}
                      {currentBentrok && (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                          <AlertTriangleIcon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          <div className="text-[11px] leading-relaxed">
                            <strong>Peringatan Bentrok:</strong> Ruangan <em>{selectedRoomName}</em> sudah digunakan oleh <strong>{currentBentrok.kodeMK} ({currentBentrok.namaMK} - Kelas {currentBentrok.className})</strong> pada hari {classEditForm.hari} ({classEditForm.jam}).
                          </div>
                        </div>
                      )}

                      {/* Dosen PJMK */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Dosen Penanggung Jawab (PJMK) *
                        </label>
                        <select
                          required
                          value={classEditForm.pjmkId}
                          onChange={(e) => setClassEditForm({ ...classEditForm, pjmkId: e.target.value })}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-semibold focus:ring-2 focus:ring-[#0878C9]/20"
                        >
                          <option value="">-- Pilih Dosen PJMK --</option>
                          {lecturers.map((lec) => (
                            <option key={lec.id} value={lec.id}>
                              {lec.nama} ({lec.jabatan || 'Dosen'})
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Ruangan Perkuliahan */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Ruang Perkuliahan / Laboratorium *
                        </label>
                        <select
                          required
                          value={classEditForm.ruangId}
                          onChange={(e) => setClassEditForm({ ...classEditForm, ruangId: e.target.value })}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-semibold focus:ring-2 focus:ring-[#0878C9]/20"
                        >
                          <option value="">-- Pilih Ruang Perkuliahan --</option>
                          {classrooms.map((room) => (
                            <option key={room.id} value={room.id}>
                              {room.nama} ({room.lokasi || 'Gedung'} - Kapasitas: {room.kapasitas} kursi)
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Hari & Sesi Jam Kuliah */}
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">Hari Kuliah *</label>
                          <select
                            value={classEditForm.hari}
                            onChange={(e) => setClassEditForm({ ...classEditForm, hari: e.target.value })}
                            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-semibold"
                          >
                            {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'].map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">Sesi Jam Kuliah *</label>
                          <select
                            value={classEditForm.jam}
                            onChange={(e) => setClassEditForm({ ...classEditForm, jam: e.target.value })}
                            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-semibold"
                          >
                            {[
                              '08:00 - 10:30',
                              '10:30 - 13:00',
                              '13:00 - 15:30',
                              '15:30 - 18:00',
                            ].map((j) => (
                              <option key={j} value={j}>
                                {j}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* CARD 3: MAHASISWA TERDAFTAR (Real-time KRS) */}
                    <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <div className="flex items-center gap-1.5 font-heading font-bold text-xs uppercase tracking-wider text-[#23364A]">
                          <UsersIcon className="w-4 h-4 text-[#0878C9]" />
                          Mahasiswa Terdaftar ({currentKelas.enrolledStudents?.length || 0})
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono">Real-time KRS</span>
                      </div>

                      {currentKelas.enrolledStudents && currentKelas.enrolledStudents.length > 0 ? (
                        <div className="max-h-44 overflow-y-auto border border-slate-100 rounded-xl divide-y divide-slate-100 text-xs">
                          {currentKelas.enrolledStudents.map((st, i) => (
                            <div key={st.nim} className="p-2.5 flex items-center justify-between hover:bg-slate-50 transition-colors">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-slate-400 font-bold text-[10px]">#{i + 1}</span>
                                <div>
                                  <div className="font-bold text-[#23364A]">{st.nama}</div>
                                  <div className="text-[10px] text-slate-400 font-mono">{st.nim}</div>
                                </div>
                              </div>
                              <div className="text-right">
                                <span className="font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded text-[11px]">
                                  IPK {st.ipk}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-4 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">
                          Belum ada mahasiswa terdaftar di Kelas {currentKelas.nama}.
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </DrawerBody>

            {/* Drawer Sticky Footer with Direct Save Button */}
            <DrawerFooter className="bg-white border-t border-slate-200/80 flex items-center justify-between gap-3 p-4">
              <Button
                variant="outline"
                size="sm"
                disabled={submitting}
                onClick={() => setSelectedCourseDetail(null)}
              >
                Batal &amp; Tutup
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                isLoading={submitting}
                loadingText="Menyimpan..."
                onClick={handleSaveClassDirect}
                className="gap-1.5 font-bold shadow-xs"
              >
                <CheckIcon className="w-4 h-4" />
                Simpan Pengaturan Kelas {activeClassTab}
              </Button>
            </DrawerFooter>
          </div>
        )}
      </Drawer>

      {/* ========================================================================= */}
      {/* 8. POPUP FORM TAMBAH MATA KULIAH BARU (DRAWER SAMPING KANAN) */}
      {/* ========================================================================= */}
      <Drawer
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmitAddCourse} className="flex flex-col flex-1 min-h-0">
          <DrawerHeader
            title="Tambah Mata Kuliah Baru"
            subtitle="Katalog Kurikulum & Plotting Kelas"
            icon={<BookOpenIcon className="w-5 h-5 text-[#0878C9]" />}
            onClose={() => setIsAddModalOpen(false)}
          />

          <DrawerBody className="p-6 space-y-4">
            {addCourseError && (
              <Alert variant="danger" title="Validasi Form Mata Kuliah">
                {addCourseError}
              </Alert>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Kode MK *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: IF4105"
                  value={formData.kode}
                  onChange={(e) => setFormData({ ...formData, kode: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 uppercase font-mono font-bold focus:ring-2 focus:ring-[#0878C9]/20"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Nama Mata Kuliah *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Cloud Native & Microservices"
                  value={formData.nama}
                  onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 font-semibold focus:ring-2 focus:ring-[#0878C9]/20"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Total SKS</label>
                <select
                  value={formData.sks}
                  onChange={(e) => setFormData({ ...formData, sks: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  {[1, 2, 3, 4, 6].map((n) => (
                    <option key={n} value={n}>
                      {n} SKS
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Semester</label>
                <select
                  value={formData.semester}
                  onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>
                      Semester {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Sifat MK</label>
                <select
                  value={formData.sifat}
                  onChange={(e) => setFormData({ ...formData, sifat: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  <option value="Wajib">Wajib Prodi</option>
                  <option value="Pilihan">Pilihan Keahlian</option>
                </select>
              </div>
            </div>

            {/* Prasyarat Kelulusan — Dropdown Pilihan Mata Kuliah & Nilai Kelulusan Minimal */}
            <div className="p-3.5 bg-slate-50/70 border border-slate-200/80 rounded-2xl space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700">
                  Prasyarat Kelulusan (Mata Kuliah Prasyarat)
                </label>
                <span className="text-[10px] font-bold text-[#0878C9] bg-blue-50 px-2 py-0.5 rounded border border-blue-200/60">
                  {formData.prasyaratCourse ? 'Prasyarat Aktif' : 'Tanpa Prasyarat'}
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Pilih Mata Kuliah Prasyarat
                </label>
                <select
                  value={formData.prasyaratCourse || ''}
                  onChange={(e) => {
                    const selectedCourse = e.target.value;
                    setFormData({
                      ...formData,
                      prasyaratCourse: selectedCourse,
                      prasyarat: selectedCourse ? `${selectedCourse} (min. C)` : '-',
                    });
                  }}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-medium focus:ring-2 focus:ring-[#0878C9]/20"
                >
                  <option value="">-- Tanpa Prasyarat (Dapat Diambil Langsung) --</option>
                  {prereqCourseOptions.map((c) => (
                    <option key={`${c.kode}-${c.nama}`} value={c.nama}>
                      {c.kode} - {c.nama} (Semester {c.semester})
                    </option>
                  ))}
                </select>
              </div>

              {formData.prasyaratCourse ? (
                <p className="text-[11px] text-blue-700 bg-blue-50/70 p-2 rounded-lg border border-blue-100 flex items-center gap-1.5 font-medium">
                  <CheckCircleIcon className="w-3.5 h-3.5 text-[#0878C9] shrink-0" />
                  <span>
                    Mahasiswa wajib telah lulus <strong>{formData.prasyaratCourse}</strong>.
                  </span>
                </p>
              ) : (
                <p className="text-[11px] text-slate-400">
                  Divalidasi otomatis oleh Engine KRS SIAKAD saat mahasiswa mengajukan rencana studi.
                </p>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100">
              <label className="block text-xs font-bold text-[#23364A] mb-2">
                Inisialisasi Rombel Kelas & Kuota Awal
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Jumlah Kelas Dibuka Langsung
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={formData.jumlahKelas}
                    onChange={(e) => handleJumlahKelasChange(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-bold"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Otomatis membuka Kelas A, B, dst.</p>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Kuota Kursi per Rombel
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={50}
                    value={formData.kuotaPerKelas}
                    onChange={(e) => setFormData({ ...formData, kuotaPerKelas: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-bold"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Standar prodi: 40 kursi (batas kapasitas ruang hingga 50 kursi).
                  </p>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Ambang Batas Waiting List (Untuk Buka Kelas Baru)
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={5}
                  value={formData.minAntreanBaru}
                  onChange={(e) => setFormData({ ...formData, minAntreanBaru: e.target.value })}
                  className="w-24 px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-bold"
                />
                <span className="text-xs text-slate-500">
                  mahasiswa antrean untuk memicu notifikasi rekomendasi pembukaan rombel kelas baru.
                </span>
              </div>
            </div>

            {/* SEKSI WAJIB: PLOTTING DOSEN PENGAMPU & RUANG PERKULIAHAN */}
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#23364A] flex items-center gap-1.5 flex-wrap">
                    <UsersIcon className="w-4 h-4 text-[#0878C9]" />
                    <span>Plotting Dosen Pengampu & Ruang Kelas</span>
                    <span className="text-[10px] bg-rose-50 text-rose-600 font-bold px-1.5 py-0.5 rounded border border-rose-200">
                      Wajib Ditentukan
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Tentukan Dosen PJMK dan Ruang Perkuliahan untuk setiap rombel yang dibuka.
                  </p>
                </div>

                {formData.rombelConfigs && formData.rombelConfigs.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleApplyToAllRombel(0)}
                    className="text-[11px] font-bold text-[#0878C9] hover:underline bg-blue-50 px-2 py-1 rounded-lg border border-blue-200/60 shrink-0 cursor-pointer"
                    title="Salin Dosen & Ruang Kelas A ke semua kelas"
                  >
                    Salin ke Semua
                  </button>
                )}
              </div>

              {/* Form Input Per Rombel */}
              <div className="space-y-3">
                {formData.rombelConfigs && formData.rombelConfigs.map((rombel, idx) => (
                  <div
                    key={rombel.nama}
                    className="p-3.5 bg-slate-50/90 rounded-2xl border border-slate-200 space-y-3"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200/80">
                      <div className="flex items-center gap-2">
                        <span className="font-heading font-extrabold text-xs text-[#0878C9] bg-white px-2.5 py-0.5 rounded-lg border border-blue-200 shadow-2xs">
                          Kelas {rombel.nama}
                        </span>
                        <span className="text-[11px] text-slate-500 font-medium">
                          Kapasitas: <strong>{formData.kuotaPerKelas}</strong> Kursi
                        </span>
                      </div>

                      <span className="text-[10px] font-mono text-slate-400">
                        Rombel #{idx + 1}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Dosen Pengampu (PJMK) */}
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Dosen Penanggung Jawab Mata Kuliah (PJMK) *
                        </label>
                        <select
                          required
                          value={rombel.pjmkId}
                          onChange={(e) => handleUpdateRombel(idx, 'pjmkId', e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-semibold focus:ring-2 focus:ring-[#0878C9]/20"
                        >
                          <option value="">-- Pilih Dosen Pengampu --</option>
                          {lecturers.map((lec) => (
                            <option key={lec.id} value={lec.id}>
                              {lec.nama} ({lec.jabatan || 'Dosen'})
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Ruang Perkuliahan */}
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Ruang Perkuliahan / Laboratorium *
                        </label>
                        <select
                          required
                          value={rombel.ruangId}
                          onChange={(e) => handleUpdateRombel(idx, 'ruangId', e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-semibold focus:ring-2 focus:ring-[#0878C9]/20"
                        >
                          <option value="">-- Pilih Ruang Perkuliahan --</option>
                          {classrooms.map((room) => (
                            <option key={room.id} value={room.id}>
                              {room.nama} ({room.lokasi || 'Gedung'} - Kap: {room.kapasitas} kursi)
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Hari Perkuliahan */}
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Hari Perkuliahan *
                        </label>
                        <select
                          value={rombel.hari}
                          onChange={(e) => handleUpdateRombel(idx, 'hari', e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-semibold focus:ring-2 focus:ring-[#0878C9]/20"
                        >
                          {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'].map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Jam Perkuliahan */}
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Sesi Jam Kuliah *
                        </label>
                        <select
                          value={rombel.jam}
                          onChange={(e) => handleUpdateRombel(idx, 'jam', e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-semibold focus:ring-2 focus:ring-[#0878C9]/20"
                        >
                          {[
                            '08:00 - 10:30',
                            '10:30 - 13:00',
                            '13:00 - 15:30',
                            '15:30 - 18:00',
                          ].map((j) => (
                            <option key={j} value={j}>
                              {j}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </DrawerBody>

          {/* Drawer Footer */}
          <DrawerFooter className="gap-2.5 bg-slate-50 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submitting}
              onClick={() => setIsAddModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={submitting} loadingText="Menyimpan...">
              Simpan &amp; Buka Mata Kuliah
            </Button>
          </DrawerFooter>
        </form>
      </Drawer>

      {/* ========================================================================= */}
      {/* 10. POPUP FORM UBAH PLOTTING DOSEN & RUANG (DRAWER SAMPING KANAN) */}
      {/* ========================================================================= */}
      <Drawer
        isOpen={isPlottingModalOpen}
        onClose={() => setIsPlottingModalOpen(false)}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSavePlotting} className="flex flex-col flex-1 min-h-0">
          <DrawerHeader
            title={`Plotting Dosen & Ruang: Kelas ${formPlotting.className}`}
            subtitle={`${formPlotting.kodeMK} • ${formPlotting.courseName}`}
            icon={<CalendarIcon className="w-5 h-5 text-[#0878C9]" />}
            onClose={() => setIsPlottingModalOpen(false)}
          />

          <DrawerBody className="p-6 space-y-4">
            {plottingError && (
              <Alert variant="danger" title="Bentrok Jadwal & Ruang">
                {plottingError}
              </Alert>
            )}
            {/* Dosen PJMK */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Dosen Penanggung Jawab Mata Kuliah (PJMK) *
              </label>
              <select
                required
                value={formPlotting.pjmkId}
                onChange={(e) => setFormPlotting({ ...formPlotting, pjmkId: e.target.value })}
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-300 bg-white font-semibold focus:ring-2 focus:ring-[#0878C9]/20"
              >
                <option value="">-- Pilih Dosen PJMK --</option>
                {lecturers.map((lec) => (
                  <option key={lec.id} value={lec.id}>
                    {lec.nama} ({lec.jabatan || 'Dosen'} &bull; {lec.nidn || 'UTM'})
                  </option>
                ))}
              </select>
            </div>

            {/* Ruang Perkuliahan */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Ruang Perkuliahan / Laboratorium *
              </label>
              <select
                required
                value={formPlotting.ruangId}
                onChange={(e) => setFormPlotting({ ...formPlotting, ruangId: e.target.value })}
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-300 bg-white font-semibold focus:ring-2 focus:ring-[#0878C9]/20"
              >
                <option value="">-- Pilih Ruang Perkuliahan --</option>
                {classrooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.nama} ({room.lokasi || 'Gedung'} - Kapasitas: {room.kapasitas} kursi)
                  </option>
                ))}
              </select>
            </div>

            {/* Jadwal Hari & Jam */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Hari Perkuliahan *</label>
                <select
                  value={formPlotting.hari}
                  onChange={(e) => setFormPlotting({ ...formPlotting, hari: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-semibold focus:ring-2 focus:ring-[#0878C9]/20"
                >
                  {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'].map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Sesi Jam Kuliah *</label>
                <select
                  value={formPlotting.jam}
                  onChange={(e) => setFormPlotting({ ...formPlotting, jam: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-semibold focus:ring-2 focus:ring-[#0878C9]/20"
                >
                  {[
                    '08:00 - 10:30',
                    '10:30 - 13:00',
                    '13:00 - 15:30',
                    '15:30 - 18:00',
                  ].map((j) => (
                    <option key={j} value={j}>
                      {j}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-3 bg-blue-50/70 border border-blue-200/60 rounded-xl text-xs text-blue-800 space-y-1">
              <span className="font-bold flex items-center gap-1">
                <CheckCircleIcon className="w-3.5 h-3.5 text-[#0878C9]" />
                Validasi Anti-Bentrok Otomatis
              </span>
              <p className="text-[11px] text-blue-700">
                Sistem akan secara instan memeriksa ketersediaan ruangan agar tidak bertubrukan dengan kelas lain pada hari dan jam yang sama.
              </p>
            </div>
          </DrawerBody>

          <DrawerFooter className="gap-2.5 bg-slate-50 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submitting}
              onClick={() => setIsPlottingModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={submitting} loadingText="Menyimpan...">
              Simpan Plotting Kelas
            </Button>
          </DrawerFooter>
        </form>
      </Drawer>

      {/* ========================================================================= */}
      {/* 11. MODAL PENGATURAN MASA KRS & KALENDER AKADEMIK */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isConfirmPeriodeOpen}
        onClose={() => setIsConfirmPeriodeOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSavePeriode} className="flex flex-col flex-1 min-h-0">
          <ModalHeader
            title="Jadwal KRS, KPRS & Penutupan Serentak"
            subtitle="Ditetapkan Kaprodi dan berlaku serentak untuk seluruh mahasiswa prodi"
            onClose={() => setIsConfirmPeriodeOpen(false)}
          />
          <ModalBody className="p-6 text-xs text-slate-700 space-y-4">
            {/* Status Akses KRS & KPRS Serentak */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Status Periode KRS &amp; KPRS (Serentak Seluruh Mahasiswa)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setFormPeriode({ ...formPeriode, status: 'BELUM_DIBUKA' })}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                    formPeriode.status === 'BELUM_DIBUKA'
                      ? 'bg-blue-50/70 border-[#0878C9] ring-2 ring-[#0878C9]/15'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0878C9] shrink-0" />
                    <span className="font-bold text-[#0878C9]">Pra-KRS (Belum Buka)</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Matkul yang dibuka sudah tampil ke mahasiswa, belum bisa dicentang/diambil.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setFormPeriode({ ...formPeriode, status: 'AKTIF' })}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                    formPeriode.status === 'AKTIF'
                      ? 'bg-[#DDF7F0]/70 border-[#20B5A0] ring-2 ring-[#20B5A0]/20'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#20B5A0] shrink-0" />
                    <span className="font-bold text-[#178b7b]">Periode Buka (Aktif)</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Mahasiswa mencentang/submit KRS &amp; DPA berwenang memvalidasi.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setFormPeriode({ ...formPeriode, status: 'DITUTUP' })}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                    formPeriode.status === 'DITUTUP'
                      ? 'bg-rose-50 border-rose-500 ring-2 ring-rose-500/20'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
                    <span className="font-bold text-rose-900">Masa KPRS Berakhir</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Hak validasi DPA ditutup; pengesahan susulan dialihkan ke Kaprodi.
                  </p>
                </button>
              </div>
            </div>

            {formPeriode.status === 'AKTIF' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tahap Berjalan Saat Ini
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                  {[
                    { id: 'KRS', label: 'Tahap 1: Pengisian KRS Awal' },
                    { id: 'KPRS', label: 'Tahap 2: Masa Perubahan (KPRS)' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFormPeriode({ ...formPeriode, fase: f.id })}
                      className={`py-2 px-3 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                        formPeriode.fase === f.id
                          ? 'bg-white text-[#0878C9] shadow-2xs'
                          : 'text-slate-600 hover:text-[#23364A]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Semester & Tahun Akademik */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Semester Perkuliahan *
                </label>
                <select
                  value={formPeriode.semesterName}
                  onChange={(e) => setFormPeriode({ ...formPeriode, semesterName: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-semibold focus:ring-2 focus:ring-[#0878C9]/20"
                >
                  <option value="Ganjil">Semester Ganjil</option>
                  <option value="Genap">Semester Genap</option>
                  <option value="Antara">Semester Antara</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tahun Akademik
                </label>
                <input
                  type="text"
                  value={formPeriode.tahunAkademik}
                  onChange={(e) => setFormPeriode({ ...formPeriode, tahunAkademik: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-semibold focus:ring-2 focus:ring-[#0878C9]/20"
                  placeholder="2025/2026"
                />
              </div>
            </div>

            {/* Rentang Jadwal KRS Awal */}
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200/80 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#0878C9] block">
                1. Jadwal KRS (Pengisian Awal Serentak)
              </span>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Mulai KRS *
                  </label>
                  <input
                    type="date"
                    required
                    value={formPeriode.tanggalMulai}
                    onChange={(e) => setFormPeriode({ ...formPeriode, tanggalMulai: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-mono font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Selesai KRS *
                  </label>
                  <input
                    type="date"
                    required
                    value={formPeriode.tanggalSelesaiKrs}
                    onChange={(e) => setFormPeriode({ ...formPeriode, tanggalSelesaiKrs: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-mono font-semibold"
                  />
                </div>
              </div>
            </div>

            {/* Rentang Jadwal KPRS & Penutupan */}
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200/80 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#178b7b] block">
                2. Jadwal KPRS &amp; Penutupan Serentak
              </span>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Mulai KPRS *
                  </label>
                  <input
                    type="date"
                    required
                    value={formPeriode.tanggalMulaiKprs}
                    onChange={(e) => setFormPeriode({ ...formPeriode, tanggalMulaiKprs: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-mono font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Penutupan KPRS (Batas Akhir) *
                  </label>
                  <input
                    type="date"
                    required
                    value={formPeriode.tanggalSelesai}
                    onChange={(e) => setFormPeriode({ ...formPeriode, tanggalSelesai: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-mono font-semibold"
                  />
                </div>
              </div>
            </div>

            {/* Catatan / Pengumuman KPRS */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Catatan Jadwal KRS &amp; KPRS (Opsional)
              </label>
              <textarea
                rows={2}
                value={formPeriode.catatan}
                onChange={(e) => setFormPeriode({ ...formPeriode, catatan: e.target.value })}
                placeholder="Contoh: Jadwal KRS (16–22 Feb) & KPRS (23–28 Feb) berlaku serentak untuk seluruh mahasiswa."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-[#0878C9]/20"
              />
            </div>

            <div className="p-3.5 bg-blue-50/80 rounded-xl border border-blue-200/80 text-[11px] text-blue-900 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-[#0878C9]">
                <ClockIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Aturan Serentak Satu Program Studi</span>
              </div>
              <p className="text-slate-600 leading-relaxed text-[11px]">
                Pembukaan jadwal KRS dan KPRS dikelola terpusat per Program Studi S1 Teknik Informatika (bukan dibagi per angkatan) untuk meminimalkan lonjakan trafik serentak tingkat universitas tanpa merugikan mahasiswa tingkat atas yang mengambil atau mengulang mata kuliah semester bawah. Ketika Kaprodi menutup masa KPRS, seluruh validasi Dosen Wali berakhir dan pengesahan susulan beralih ke Kaprodi.
              </p>
            </div>
          </ModalBody>
          <ModalFooter className="gap-2 bg-slate-50 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submitting}
              onClick={() => setIsConfirmPeriodeOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={submitting} loadingText="Menyimpan...">
              Simpan Pengaturan Masa KRS
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* ========================================================================= */}
      {/* 14. MODAL KONFIRMASI HAPUS / TUTUP ROMBEL KELAS */}
      {/* ========================================================================= */}
      <Modal
        isOpen={deleteClassModal.isOpen}
        onClose={() => setDeleteClassModal({ ...deleteClassModal, isOpen: false })}
        maxWidth="max-w-md"
      >
        <ModalHeader
          title={`Tutup Rombel Kelas ${deleteClassModal.className}?`}
          subtitle={`${deleteClassModal.kodeMK} • ${deleteClassModal.courseName}`}
          icon={<TrashIcon className="w-5 h-5 text-rose-600" />}
          onClose={() => setDeleteClassModal({ ...deleteClassModal, isOpen: false })}
        />

        <ModalBody className="p-6 space-y-4 text-xs text-slate-600">
          {deleteClassModal.enrolledCount === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <p className="font-semibold text-slate-800">
                Kelas {deleteClassModal.className} belum memiliki mahasiswa terdaftar (peminat kosong).
              </p>
              <p className="text-slate-500">
                Rombel ini aman untuk ditutup dan dihapus dari penawaran mata kuliah semester ini.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangleIcon className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Perhatian: Ada Mahasiswa Terdaftar</span>
                </div>
                <p className="text-xs">
                  Saat ini terdapat <strong>{deleteClassModal.enrolledCount} mahasiswa</strong> yang sudah memilih Kelas {deleteClassModal.className}.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Alihkan & Pindahkan Mahasiswa Terdaftar ke:
                </label>
                <select
                  value={deleteClassModal.reallocateTo}
                  onChange={(e) => setDeleteClassModal({ ...deleteClassModal, reallocateTo: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-bold text-[#0878C9]"
                >
                  {deleteClassModal.availableTargets.map((target) => {
                    const sisa = target.kuota - target.terisi;
                    return (
                      <option key={target.id} value={target.id}>
                        Kelas {target.nama} (Kapasitas: {target.terisi}/{target.kuota} kursi - Sisa {sisa} kursi)
                      </option>
                    );
                  })}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  Mahasiswa akan otomatis dipindahkan ke rombel kelas tujuan tanpa membatalkan status KRS mereka.
                </p>
              </div>
            </div>
          )}
        </ModalBody>

        <ModalFooter className="gap-2.5 bg-slate-50 border-t border-slate-200">
          <Button
            variant="outline"
            size="sm"
            disabled={submitting}
            onClick={() => setDeleteClassModal({ ...deleteClassModal, isOpen: false })}
          >
            Batal
          </Button>
          <Button
            variant="danger"
            size="sm"
            isLoading={submitting}
            loadingText="Menghapus..."
            onClick={handleConfirmDeleteClass}
            className="gap-1.5 font-bold shadow-xs"
          >
            <TrashIcon className="w-3.5 h-3.5" />
            <span>Ya, Tutup &amp; Hapus Rombel</span>
          </Button>
        </ModalFooter>
      </Modal>

      {/* ========================================================================= */}
      {/* 15. MODAL KONFIRMASI PENONAKTIFAN PENAWARAN MATA KULIAH */}
      {/* ========================================================================= */}
      <Modal
        isOpen={Boolean(confirmDeactivateCourse)}
        onClose={() => setConfirmDeactivateCourse(null)}
        maxWidth="max-w-md"
      >
        {confirmDeactivateCourse && (
          <>
            <ModalHeader
              title="Nonaktifkan Penawaran Mata Kuliah?"
              subtitle={`${confirmDeactivateCourse.course.kode} • ${confirmDeactivateCourse.course.nama}`}
              icon={<AlertTriangleIcon className="w-5 h-5 text-rose-600" />}
              onClose={() => setConfirmDeactivateCourse(null)}
            />
            <ModalBody className="p-6 space-y-3 text-xs text-slate-600">
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangleIcon className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Terdapat Mahasiswa Terdaftar</span>
                </div>
                <p>
                  Terdapat <strong>{confirmDeactivateCourse.totalEnrolled} mahasiswa</strong> yang sudah terdaftar pada rombel mata kuliah ini. Menonaktifkan penawaran akan menyembunyikan mata kuliah dari portal KRS mahasiswa.
                </p>
              </div>
            </ModalBody>
            <ModalFooter className="gap-2 bg-slate-50 border-t border-slate-200">
              <Button variant="outline" size="sm" disabled={submitting} onClick={() => setConfirmDeactivateCourse(null)}>
                Batal
              </Button>
              <Button
                variant="danger"
                size="sm"
                isLoading={submitting}
                onClick={() => {
                  executeToggleOffering(confirmDeactivateCourse.course);
                  setConfirmDeactivateCourse(null);
                }}
              >
                Ya, Nonaktifkan Penawaran
              </Button>
            </ModalFooter>
          </>
        )}
      </Modal>
    </div>
  );
}
