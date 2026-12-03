/**
 * ========================================================================================
 * SIAKAD REACTIVE STORE (Centralized Academic Data & Automation Engine Store)
 * Sinkronisasi lintas peran (Kaprodi <-> Dosen DPA <-> Sistem Otomasi <-> Mahasiswa)
 * sesuai pemodelan BPMN "Universitas Trunojoyo Madura (To-Be Redesign)".
 * ========================================================================================
 */

const STORAGE_KEY = 'siakad_utm_academic_store_v3';

const DEFAULT_BIMBINGAN_SCHEDULES = [
  {
    id: 'BIM-01',
    dosenNama: 'Dr. Ir. Budi Santoso, M.Kom',
    dosenNip: '197508122000031001',
    hari: 'Senin',
    tanggal: '2026-02-23',
    jamMulai: '09:00',
    jamSelesai: '11:00',
    mode: 'Tatap Muka',
    lokasi: 'Ruang Dosen TI Lt. 2',
    kuota: 5,
    terdaftar: [
      { nim: '230101004', nama: 'Anisa Putri Maharani', topik: 'Konsultasi beban 22 SKS & mata kuliah pilihan', waktuDaftar: '17 Feb 10:15' },
      { nim: '230101012', nama: 'Bambang Trianto', topik: 'Evaluasi pengambilan MK lintas semester', waktuDaftar: '17 Feb 11:20' },
    ],
    isSynced: true,
    syncedAt: '16 Feb 2026, 07:30 WIB',
  },
  {
    id: 'BIM-02',
    dosenNama: 'Dr. Ir. Budi Santoso, M.Kom',
    dosenNip: '197508122000031001',
    hari: 'Selasa',
    tanggal: '2026-02-24',
    jamMulai: '13:30',
    jamSelesai: '15:00',
    mode: 'Online (Meet / Zoom)',
    lokasi: 'https://meet.trunojoyo.ac.id/dpa-budi',
    kuota: 8,
    terdaftar: [
      { nim: '230101025', nama: 'Dimas Kurniawan', topik: 'Arahan revisi pengurangan SKS semester genap', waktuDaftar: '17 Feb 14:05' },
    ],
    isSynced: true,
    syncedAt: '16 Feb 2026, 07:30 WIB',
  },
  {
    id: 'BIM-03',
    dosenNama: 'Dr. Ir. Budi Santoso, M.Kom',
    dosenNip: '197508122000031001',
    hari: 'Rabu',
    tanggal: '2026-02-25',
    jamMulai: '10:00',
    jamSelesai: '12:00',
    mode: 'Tatap Muka',
    lokasi: 'Ruang Sidang Prodi TI',
    kuota: 5,
    terdaftar: [],
    isSynced: true,
    syncedAt: '16 Feb 2026, 07:30 WIB',
  },
];

const INITIAL_STUDENT_RECORDS = [
  // 1. Mahasiswa Aktif Login Demo (230101001 - Ahmad Fauzi)
  {
    id: 'MHS-01',
    nim: '230101001',
    nama: 'Ahmad Fauzi',
    angkatan: 2023,
    semester: 4,
    prodi: 'S1 Teknik Informatika',
    dpa: 'Dr. Ir. Budi Santoso, M.Kom',
    ipk: 3.82,
    ipsLalu: 3.88,
    sksMaks: 24,
    riwayatIps: [
      {
        semester: 1,
        tahunAkademik: 'Gasal 2023/2024',
        ips: 3.75,
        sksTempuh: 20,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF1101', nama: 'Algoritma & Pemrograman 1', sks: 4, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF1102', nama: 'Matematika Diskrit', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF1103', nama: 'Pengantar Teknologi Informasi', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF1104', nama: 'Kalkulus Informatika', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'IF1105', nama: 'Sistem Digital', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'UN1001', nama: 'Pendidikan Pancasila & Kewarganegaraan', sks: 2, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'UN1002', nama: 'Bahasa Inggris Akademik', sks: 2, nilaiHuruf: 'B+', bobot: 3.5 },
        ],
      },
      {
        semester: 2,
        tahunAkademik: 'Genap 2023/2024',
        ips: 3.82,
        sksTempuh: 22,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF2101', nama: 'Algoritma & Pemrograman 2', sks: 4, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF2102', nama: 'Struktur Data & Kompleksitas', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF2103', nama: 'Organisasi & Arsitektur Komputer', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'IF2104', nama: 'Aljabar Linear Matriks', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF2105', nama: 'Sistem Basis Data', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF2106', nama: 'Statistika Komputasi', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF2107', nama: 'Dasar Pemrograman Web', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
        ],
      },
      {
        semester: 3,
        tahunAkademik: 'Gasal 2024/2025',
        ips: 3.88,
        sksTempuh: 24,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF3101', nama: 'Pemrograman Berorientasi Objek', sks: 4, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF3102', nama: 'Sistem Operasi', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF3103', nama: 'Jaringan Komputer', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF3104', nama: 'Desain & Analisis Algoritma', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF3105', nama: 'Probabilitas & Statistik Lanjut', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF3106', nama: 'Rekayasa Kebutuhan Perangkat Lunak', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF3107', nama: 'Metode Numerik', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'UN3001', nama: 'Kewirausahaan Digital', sks: 2, nilaiHuruf: 'A', bobot: 4.0 },
        ],
      },
      { semester: 4, tahunAkademik: 'Genap 2025/2026', ips: null, sksTempuh: 0, status: 'BERJALAN', mataKuliah: [] },
    ],
    passedCourses: [
      'Algoritma & Pemrograman 1',
      'Matematika Diskrit',
      'Pengantar Teknologi Informasi',
      'Kalkulus Informatika',
      'Algoritma & Pemrograman 2',
      'Struktur Data & Kompleksitas',
      'Sistem Basis Data',
      'Pemrograman Berorientasi Objek',
    ],
    // Status BPMN: 'DRAFT' | 'MENUNGGU_DPA' | 'REVISI_DPA' | 'ESKALASI_KAPRODI' | 'KRS_SAH'
    statusKrs: 'DRAFT',
    jalurPengesahan: null, // 'Pengesahan KRS oleh Dosen Wali' | 'Pengesahan Langsung oleh Kaprodi (Pasca-KPRS)'
    waktuPengajuan: null,
    waktuSah: null,
    slaHoursElapsed: 0,
    catatanRevisi: '',
    revisiCourses: [], // kode MK yang diminta direvisi DPA
    alasanEscalation: '',
    selectedClasses: [],
    committedClasses: [], // Rombel yang sudah benar-benar disubmit & mengunci kursi kuota
    waitingList: [
      {
        id: 'WL-01',
        courseId: 'MK-04',
        kode: 'IF4102',
        nama: 'Rekayasa Perangkat Lunak',
        sks: 3,
        kelasDiminta: 'A',
        nomorAntrean: 12,
        waktuDaftar: '2026-02-18 08:14 WIB',
        status: 'MENUNGGU_KUOTA', // 'MENUNGGU_KUOTA' | 'TERDAFTAR_OTOMATIS' | 'BENTROK_JADWAL_SKS' | 'DIBATALKAN'
      },
    ],
    krsNumber: null,
  },
  // 2. Mahasiswa Menunggu Validasi DPA (Beralih ke Kaprodi jika KPRS ditutup sebelum disahkan)
  {
    id: 'ESC-01',
    nim: '230411100028',
    nama: 'M. Rizky Ramadhani',
    angkatan: 2023,
    semester: 4,
    prodi: 'S1 Teknik Informatika',
    dpa: 'Dr. Ir. Budi Santoso, M.Kom',
    ipk: 3.72,
    ipsLalu: 3.68,
    sksMaks: 24,
    riwayatIps: [
      {
        semester: 1,
        tahunAkademik: 'Gasal 2023/2024',
        ips: 3.74,
        sksTempuh: 20,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF1101', nama: 'Algoritma & Pemrograman 1', sks: 4, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF1102', nama: 'Matematika Diskrit', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF1103', nama: 'Pengantar Teknologi Informasi', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF1104', nama: 'Kalkulus Informatika', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'IF1105', nama: 'Sistem Digital', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'UN1001', nama: 'Pendidikan Pancasila & Kewarganegaraan', sks: 2, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'UN1002', nama: 'Bahasa Inggris Akademik', sks: 2, nilaiHuruf: 'B+', bobot: 3.5 },
        ],
      },
      {
        semester: 2,
        tahunAkademik: 'Genap 2023/2024',
        ips: 3.74,
        sksTempuh: 22,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF2101', nama: 'Algoritma & Pemrograman 2', sks: 4, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF2102', nama: 'Struktur Data & Kompleksitas', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF2103', nama: 'Organisasi & Arsitektur Komputer', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'IF2104', nama: 'Aljabar Linear Matriks', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'IF2105', nama: 'Sistem Basis Data', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF2106', nama: 'Statistika Komputasi', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF2107', nama: 'Dasar Pemrograman Web', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
        ],
      },
      {
        semester: 3,
        tahunAkademik: 'Gasal 2024/2025',
        ips: 3.68,
        sksTempuh: 22,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF3101', nama: 'Pemrograman Berorientasi Objek', sks: 4, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF3102', nama: 'Sistem Operasi', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'IF3103', nama: 'Jaringan Komputer', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF3104', nama: 'Desain & Analisis Algoritma', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'IF3105', nama: 'Probabilitas & Statistik Lanjut', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF3106', nama: 'Rekayasa Kebutuhan Perangkat Lunak', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF3107', nama: 'Metode Numerik', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
        ],
      },
      { semester: 4, tahunAkademik: 'Genap 2025/2026', ips: null, sksTempuh: 12, status: 'BERJALAN', mataKuliah: [] },
    ],
    passedCourses: ['Sistem Basis Data', 'Pemrograman Berorientasi Objek'],
    statusKrs: 'MENUNGGU_DPA',
    jalurPengesahan: null,
    waktuPengajuan: '2026-02-17 08:30 WIB',
    waktuSah: null,
    alasanBimbingan: 'Pengajuan perwalian rencana studi & penjadwalan kelas semester 4',
    catatanRevisi: '',
    revisiCourses: [],
    alasanEscalation: '',
    selectedClasses: [
      { courseId: 'MK-03', kode: 'IF4101', nama: 'Basis Data Terdistribusi', sks: 3, semester: 4, kelas: 'A', hari: 'Kamis', jam: '08:00 - 10:30', ruang: 'Laboratorium Sistem Cerdas & Data', pjmk: 'Siti Nurhaliza, M.Kom' },
      { courseId: 'MK-04', kode: 'IF4102', nama: 'Rekayasa Perangkat Lunak', sks: 3, semester: 4, kelas: 'B', hari: 'Selasa', jam: '08:00 - 10:30', ruang: 'Gedung Kuliah Bersama R.302', pjmk: 'Dr. Ir. Budi Santoso, M.Kom' },
      { courseId: 'MK-09', kode: 'IF4103', nama: 'Pemrograman Web Lanjut', sks: 3, semester: 4, kelas: 'B', hari: 'Rabu', jam: '10:30 - 13:00', ruang: 'Laboratorium Rekayasa Perangkat Lunak', pjmk: 'Ahmad Pratama, M.Cs' },
      { courseId: 'MK-10', kode: 'IF4104', nama: 'Interaksi Manusia & Komputer', sks: 3, semester: 4, kelas: 'A', hari: 'Selasa', jam: '10:30 - 13:00', ruang: 'Gedung Kuliah Bersama R.303', pjmk: 'Dewi Lestari, M.Eng.' },
    ],
    waitingList: [],
    krsNumber: null,
  },
  // 3. Mahasiswa Menunggu Validasi DPA (DPA lain)
  {
    id: 'ESC-02',
    nim: '220411100084',
    nama: 'Siti Sarah Fadilah',
    angkatan: 2022,
    semester: 6,
    prodi: 'S1 Teknik Informatika',
    dpa: 'Ahmad Pratama, M.Cs',
    ipk: 3.85,
    ipsLalu: 3.90,
    sksMaks: 24,
    riwayatIps: [
      { semester: 1, tahunAkademik: 'Gasal 2022/2023', ips: 3.78, sksTempuh: 20, status: 'SELESAI' },
      { semester: 2, tahunAkademik: 'Genap 2022/2023', ips: 3.82, sksTempuh: 22, status: 'SELESAI' },
      { semester: 3, tahunAkademik: 'Gasal 2023/2024', ips: 3.84, sksTempuh: 22, status: 'SELESAI' },
      { semester: 4, tahunAkademik: 'Genap 2023/2024', ips: 3.88, sksTempuh: 24, status: 'SELESAI' },
      { semester: 5, tahunAkademik: 'Gasal 2024/2025', ips: 3.90, sksTempuh: 24, status: 'SELESAI' },
      { semester: 6, tahunAkademik: 'Genap 2025/2026', ips: null, sksTempuh: 6, status: 'BERJALAN' },
    ],
    passedCourses: ['Statistika Komputasi', 'Jaringan Komputer', 'Rekayasa Perangkat Lunak'],
    statusKrs: 'MENUNGGU_DPA',
    jalurPengesahan: null,
    waktuPengajuan: '2026-02-17 10:15 WIB',
    waktuSah: null,
    alasanBimbingan: 'Konsultasi pengambilan MK pilihan konsentrasi Kecerdasan Buatan (Sem 6)',
    catatanRevisi: '',
    revisiCourses: [],
    alasanEscalation: '',
    selectedClasses: [
      { courseId: 'MK-05', kode: 'IF6101', nama: 'Machine Learning & Kecerdasan Buatan', sks: 3, semester: 6, kelas: 'A', hari: 'Jumat', jam: '08:00 - 10:30', ruang: 'Laboratorium Sistem Cerdas & Data', pjmk: 'Prof. Dr. Hendra Wijaya, M.T.' },
      { courseId: 'MK-06', kode: 'IF6102', nama: 'Keamanan Siber & Kriptografi', sks: 3, semester: 6, kelas: 'B', hari: 'Kamis', jam: '13:00 - 15:30', ruang: 'Laboratorium Jaringan & Keamanan', pjmk: 'Eko Prasetyo, S.Kom., M.T.' },
    ],
    waitingList: [],
    krsNumber: null,
  },
  // 4. Mahasiswa Menunggu Validasi DPA (Semester 4)
  {
    id: 'MHS-02',
    nim: '230101004',
    nama: 'Anisa Putri Maharani',
    angkatan: 2023,
    semester: 4,
    prodi: 'S1 Teknik Informatika',
    dpa: 'Dr. Ir. Budi Santoso, M.Kom',
    ipk: 3.75,
    ipsLalu: 3.80,
    sksMaks: 24,
    riwayatIps: [
      {
        semester: 1,
        tahunAkademik: 'Gasal 2023/2024',
        ips: 3.68,
        sksTempuh: 20,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF1101', nama: 'Algoritma & Pemrograman 1', sks: 4, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF1102', nama: 'Matematika Diskrit', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'IF1103', nama: 'Pengantar Teknologi Informasi', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF1104', nama: 'Kalkulus Informatika', sks: 3, nilaiHuruf: 'B', bobot: 3.0 },
          { kode: 'IF1105', nama: 'Sistem Digital', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'UN1001', nama: 'Pendidikan Pancasila & Kewarganegaraan', sks: 2, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'UN1002', nama: 'Bahasa Inggris Akademik', sks: 2, nilaiHuruf: 'A-', bobot: 3.75 },
        ],
      },
      {
        semester: 2,
        tahunAkademik: 'Genap 2023/2024',
        ips: 3.77,
        sksTempuh: 22,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF2101', nama: 'Algoritma & Pemrograman 2', sks: 4, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF2102', nama: 'Struktur Data & Kompleksitas', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF2103', nama: 'Organisasi & Arsitektur Komputer', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'IF2104', nama: 'Aljabar Linear Matriks', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF2105', nama: 'Sistem Basis Data', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF2106', nama: 'Statistika Komputasi', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'IF2107', nama: 'Dasar Pemrograman Web', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
        ],
      },
      {
        semester: 3,
        tahunAkademik: 'Gasal 2024/2025',
        ips: 3.80,
        sksTempuh: 22,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF3101', nama: 'Pemrograman Berorientasi Objek', sks: 4, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF3102', nama: 'Sistem Operasi', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF3103', nama: 'Jaringan Komputer', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF3104', nama: 'Desain & Analisis Algoritma', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'IF3105', nama: 'Probabilitas & Statistik Lanjut', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF3106', nama: 'Rekayasa Kebutuhan Perangkat Lunak', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF3107', nama: 'Metode Numerik', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
        ],
      },
      { semester: 4, tahunAkademik: 'Genap 2025/2026', ips: null, sksTempuh: 12, status: 'BERJALAN', mataKuliah: [] },
    ],
    passedCourses: ['Sistem Basis Data', 'Pemrograman Berorientasi Objek'],
    statusKrs: 'MENUNGGU_DPA',
    jalurPengesahan: null,
    waktuPengajuan: '2026-02-18 10:30 WIB',
    waktuSah: null,
    alasanBimbingan: 'Mengambil beban penuh 22 SKS (perlu evaluasi DPA)',
    catatanRevisi: '',
    revisiCourses: [],
    alasanEscalation: '',
    selectedClasses: [
      { courseId: 'MK-03', kode: 'IF4101', nama: 'Basis Data Terdistribusi', sks: 3, semester: 4, kelas: 'B', hari: 'Jumat', jam: '13:00 - 15:30', ruang: 'Laboratorium Sistem Cerdas & Data', pjmk: 'Siti Nurhaliza, M.Kom' },
      { courseId: 'MK-04', kode: 'IF4102', nama: 'Rekayasa Perangkat Lunak', sks: 3, semester: 4, kelas: 'A', hari: 'Senin', jam: '13:00 - 15:30', ruang: 'Gedung Kuliah Bersama R.302', pjmk: 'Dr. Ir. Budi Santoso, M.Kom' },
      { courseId: 'MK-09', kode: 'IF4103', nama: 'Pemrograman Web Lanjut', sks: 3, semester: 4, kelas: 'A', hari: 'Kamis', jam: '08:00 - 10:30', ruang: 'Laboratorium Rekayasa Perangkat Lunak', pjmk: 'Ahmad Pratama, M.Cs' },
      { courseId: 'MK-10', kode: 'IF4104', nama: 'Interaksi Manusia & Komputer', sks: 3, semester: 4, kelas: 'A', hari: 'Selasa', jam: '10:30 - 13:00', ruang: 'Gedung Kuliah Bersama R.303', pjmk: 'Dewi Lestari, M.Eng.' },
    ],
    waitingList: [],
    krsNumber: null,
  },
  // 5. Mahasiswa Menunggu Validasi DPA (Dengan Catatan Nilai D)
  {
    id: 'MHS-03',
    nim: '230101012',
    nama: 'Bambang Trianto',
    angkatan: 2023,
    semester: 4,
    prodi: 'S1 Teknik Informatika',
    dpa: 'Dr. Ir. Budi Santoso, M.Kom',
    ipk: 3.20,
    ipsLalu: 3.15,
    sksMaks: 22,
    riwayatIps: [
      {
        semester: 1,
        tahunAkademik: 'Gasal 2023/2024',
        ips: 3.35,
        sksTempuh: 20,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF1101', nama: 'Algoritma & Pemrograman 1', sks: 4, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'IF1102', nama: 'Matematika Diskrit', sks: 3, nilaiHuruf: 'B', bobot: 3.0 },
          { kode: 'IF1103', nama: 'Pengantar Teknologi Informasi', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF1104', nama: 'Kalkulus Informatika', sks: 3, nilaiHuruf: 'B', bobot: 3.0 },
          { kode: 'IF1105', nama: 'Sistem Digital', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'UN1001', nama: 'Pendidikan Pancasila & Kewarganegaraan', sks: 2, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'UN1002', nama: 'Bahasa Inggris Akademik', sks: 2, nilaiHuruf: 'B-', bobot: 2.75 },
        ],
      },
      {
        semester: 2,
        tahunAkademik: 'Genap 2023/2024',
        ips: 3.10,
        sksTempuh: 20,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF2101', nama: 'Algoritma & Pemrograman 2', sks: 4, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'IF2102', nama: 'Struktur Data & Kompleksitas', sks: 3, nilaiHuruf: 'D', bobot: 1.0 },
          { kode: 'IF2103', nama: 'Organisasi & Arsitektur Komputer', sks: 3, nilaiHuruf: 'B', bobot: 3.0 },
          { kode: 'IF2104', nama: 'Aljabar Linear Matriks', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'IF2105', nama: 'Sistem Basis Data', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF2106', nama: 'Statistika Komputasi', sks: 2, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'UN2001', nama: 'Etika Profesi TI', sks: 2, nilaiHuruf: 'A-', bobot: 3.75 },
        ],
      },
      {
        semester: 3,
        tahunAkademik: 'Gasal 2024/2025',
        ips: 3.15,
        sksTempuh: 20,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF3101', nama: 'Pemrograman Berorientasi Objek', sks: 4, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'IF3102', nama: 'Sistem Operasi', sks: 3, nilaiHuruf: 'B', bobot: 3.0 },
          { kode: 'IF3103', nama: 'Jaringan Komputer', sks: 3, nilaiHuruf: 'C+', bobot: 2.5 },
          { kode: 'IF3104', nama: 'Desain & Analisis Algoritma', sks: 3, nilaiHuruf: 'C+', bobot: 2.5 },
          { kode: 'IF3105', nama: 'Probabilitas & Statistik Lanjut', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'IF3106', nama: 'Rekayasa Kebutuhan Perangkat Lunak', sks: 2, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'UN3001', nama: 'Kewirausahaan Digital', sks: 2, nilaiHuruf: 'A-', bobot: 3.75 },
        ],
      },
      { semester: 4, tahunAkademik: 'Genap 2025/2026', ips: null, sksTempuh: 9, status: 'BERJALAN', mataKuliah: [] },
    ],
    passedCourses: ['Algoritma & Pemrograman 1', 'Sistem Basis Data'],
    statusKrs: 'MENUNGGU_DPA',
    jalurPengesahan: null,
    waktuPengajuan: '2026-02-19 06:00 WIB',
    waktuSah: null,
    alasanBimbingan: 'Mengulang MK Struktur Data (Sem 2) + MK Semester 4',
    catatanRevisi: '',
    revisiCourses: [],
    alasanEscalation: '',
    selectedClasses: [
      { courseId: 'MK-02', kode: 'IF2102', nama: 'Struktur Data & Kompleksitas', sks: 3, semester: 2, kelas: 'C', hari: 'Jumat', jam: '08:00 - 10:30', ruang: 'Gedung Kuliah Bersama R.302', pjmk: 'Ahmad Pratama, M.Cs' },
      { courseId: 'MK-03', kode: 'IF4101', nama: 'Basis Data Terdistribusi', sks: 3, semester: 4, kelas: 'A', hari: 'Kamis', jam: '08:00 - 10:30', ruang: 'Laboratorium Sistem Cerdas & Data', pjmk: 'Siti Nurhaliza, M.Kom' },
      { courseId: 'MK-10', kode: 'IF4104', nama: 'Interaksi Manusia & Komputer', sks: 3, semester: 4, kelas: 'B', hari: 'Rabu', jam: '10:30 - 13:00', ruang: 'Gedung Kuliah Bersama R.303', pjmk: 'Dewi Lestari, M.Eng.' },
    ],
    waitingList: [],
    krsNumber: null,
  },
  // 6. Mahasiswa Dalam Tahap Revisi DPA
  {
    id: 'MHS-04',
    nim: '230101025',
    nama: 'Dimas Kurniawan',
    angkatan: 2023,
    semester: 4,
    prodi: 'S1 Teknik Informatika',
    dpa: 'Dr. Ir. Budi Santoso, M.Kom',
    ipk: 2.85,
    ipsLalu: 2.75,
    sksMaks: 20,
    riwayatIps: [
      {
        semester: 1,
        tahunAkademik: 'Gasal 2023/2024',
        ips: 2.95,
        sksTempuh: 20,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF1101', nama: 'Algoritma & Pemrograman 1', sks: 4, nilaiHuruf: 'B', bobot: 3.0 },
          { kode: 'IF1102', nama: 'Matematika Diskrit', sks: 3, nilaiHuruf: 'B-', bobot: 2.75 },
          { kode: 'IF1103', nama: 'Pengantar Teknologi Informasi', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'IF1104', nama: 'Kalkulus Informatika', sks: 3, nilaiHuruf: 'C+', bobot: 2.5 },
          { kode: 'IF1105', nama: 'Sistem Digital', sks: 3, nilaiHuruf: 'B-', bobot: 2.75 },
          { kode: 'UN1001', nama: 'Pendidikan Pancasila & Kewarganegaraan', sks: 2, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'UN1002', nama: 'Bahasa Inggris Akademik', sks: 2, nilaiHuruf: 'B', bobot: 3.0 },
        ],
      },
      {
        semester: 2,
        tahunAkademik: 'Genap 2023/2024',
        ips: 2.85,
        sksTempuh: 20,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF2101', nama: 'Algoritma & Pemrograman 2', sks: 4, nilaiHuruf: 'B-', bobot: 2.75 },
          { kode: 'IF2102', nama: 'Struktur Data & Kompleksitas', sks: 3, nilaiHuruf: 'C+', bobot: 2.5 },
          { kode: 'IF2103', nama: 'Organisasi & Arsitektur Komputer', sks: 3, nilaiHuruf: 'B', bobot: 3.0 },
          { kode: 'IF2104', nama: 'Aljabar Linear Matriks', sks: 3, nilaiHuruf: 'C+', bobot: 2.5 },
          { kode: 'IF2105', nama: 'Sistem Basis Data', sks: 3, nilaiHuruf: 'B', bobot: 3.0 },
          { kode: 'IF2106', nama: 'Statistika Komputasi', sks: 2, nilaiHuruf: 'B-', bobot: 2.75 },
          { kode: 'UN2001', nama: 'Etika Profesi TI', sks: 2, nilaiHuruf: 'B+', bobot: 3.5 },
        ],
      },
      {
        semester: 3,
        tahunAkademik: 'Gasal 2024/2025',
        ips: 2.75,
        sksTempuh: 20,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF3101', nama: 'Pemrograman Berorientasi Objek', sks: 4, nilaiHuruf: 'B', bobot: 3.0 },
          { kode: 'IF3102', nama: 'Sistem Operasi', sks: 3, nilaiHuruf: 'C+', bobot: 2.5 },
          { kode: 'IF3103', nama: 'Jaringan Komputer', sks: 3, nilaiHuruf: 'C', bobot: 2.0 },
          { kode: 'IF3104', nama: 'Desain & Analisis Algoritma', sks: 3, nilaiHuruf: 'B-', bobot: 2.75 },
          { kode: 'IF3105', nama: 'Probabilitas & Statistik Lanjut', sks: 3, nilaiHuruf: 'B-', bobot: 2.75 },
          { kode: 'IF3106', nama: 'Rekayasa Kebutuhan Perangkat Lunak', sks: 2, nilaiHuruf: 'B', bobot: 3.0 },
          { kode: 'UN3001', nama: 'Kewirausahaan Digital', sks: 2, nilaiHuruf: 'B+', bobot: 3.5 },
        ],
      },
      { semester: 4, tahunAkademik: 'Genap 2025/2026', ips: null, sksTempuh: 6, status: 'BERJALAN', mataKuliah: [] },
    ],
    passedCourses: ['Algoritma & Pemrograman 1', 'Sistem Basis Data', 'Pemrograman Berorientasi Objek'],
    statusKrs: 'REVISI_DPA',
    jalurPengesahan: null,
    waktuPengajuan: '2026-02-17 15:20 WIB',
    waktuSah: null,
    slaHoursElapsed: 0,
    catatanRevisi: 'IPS terakhir 2.75. Harap fokus pada MK Wajib Semester 4 terlebih dahulu dan batalkan IF6101 (MK Pilihan Sem 6).',
    revisiCourses: ['IF6101'],
    alasanEscalation: '',
    selectedClasses: [
      { courseId: 'MK-03', kode: 'IF4101', nama: 'Basis Data Terdistribusi', sks: 3, semester: 4, kelas: 'A', hari: 'Kamis', jam: '08:00 - 10:30', ruang: 'Laboratorium Sistem Cerdas & Data', pjmk: 'Siti Nurhaliza, M.Kom' },
      { courseId: 'MK-05', kode: 'IF6101', nama: 'Machine Learning & Kecerdasan Buatan', sks: 3, semester: 6, kelas: 'B', hari: 'Jumat', jam: '13:30 - 16:00', ruang: 'Laboratorium Sistem Cerdas & Data', pjmk: 'Prof. Dr. Hendra Wijaya, M.T.' },
    ],
    waitingList: [],
    krsNumber: null,
  },
  // 7. Mahasiswa Sudah KRS Sah (Disahkan Dosen Wali via Perwalian)
  {
    id: 'MHS-05',
    nim: '230101018',
    nama: 'Citra Amelia',
    angkatan: 2023,
    semester: 4,
    prodi: 'S1 Teknik Informatika',
    dpa: 'Dr. Ir. Budi Santoso, M.Kom',
    ipk: 3.90,
    ipsLalu: 3.92,
    sksMaks: 24,
    riwayatIps: [
      {
        semester: 1,
        tahunAkademik: 'Gasal 2023/2024',
        ips: 3.86,
        sksTempuh: 20,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF1101', nama: 'Algoritma & Pemrograman 1', sks: 4, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF1102', nama: 'Matematika Diskrit', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF1103', nama: 'Pengantar Teknologi Informasi', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF1104', nama: 'Kalkulus Informatika', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF1105', nama: 'Sistem Digital', sks: 3, nilaiHuruf: 'B+', bobot: 3.5 },
          { kode: 'UN1001', nama: 'Pendidikan Pancasila & Kewarganegaraan', sks: 2, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'UN1002', nama: 'Bahasa Inggris Akademik', sks: 2, nilaiHuruf: 'A-', bobot: 3.75 },
        ],
      },
      {
        semester: 2,
        tahunAkademik: 'Genap 2023/2024',
        ips: 3.92,
        sksTempuh: 22,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF2101', nama: 'Algoritma & Pemrograman 2', sks: 4, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF2102', nama: 'Struktur Data & Kompleksitas', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF2103', nama: 'Organisasi & Arsitektur Komputer', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF2104', nama: 'Aljabar Linear Matriks', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF2105', nama: 'Sistem Basis Data', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF2106', nama: 'Statistika Komputasi', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF2107', nama: 'Dasar Pemrograman Web', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
        ],
      },
      {
        semester: 3,
        tahunAkademik: 'Gasal 2024/2025',
        ips: 3.92,
        sksTempuh: 24,
        status: 'SELESAI',
        mataKuliah: [
          { kode: 'IF3101', nama: 'Pemrograman Berorientasi Objek', sks: 4, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF3102', nama: 'Sistem Operasi', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF3103', nama: 'Jaringan Komputer', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF3104', nama: 'Desain & Analisis Algoritma', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF3105', nama: 'Probabilitas & Statistik Lanjut', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'IF3106', nama: 'Rekayasa Kebutuhan Perangkat Lunak', sks: 3, nilaiHuruf: 'A', bobot: 4.0 },
          { kode: 'IF3107', nama: 'Metode Numerik', sks: 3, nilaiHuruf: 'A-', bobot: 3.75 },
          { kode: 'UN3001', nama: 'Kewirausahaan Digital', sks: 2, nilaiHuruf: 'A', bobot: 4.0 },
        ],
      },
      { semester: 4, tahunAkademik: 'Genap 2025/2026', ips: null, sksTempuh: 9, status: 'BERJALAN', mataKuliah: [] },
    ],
    passedCourses: ['Algoritma & Pemrograman 1', 'Sistem Basis Data', 'Pemrograman Berorientasi Objek'],
    statusKrs: 'KRS_SAH',
    jalurPengesahan: 'Pengesahan KRS oleh Dosen Wali',
    waktuPengajuan: '2026-02-16 08:04 WIB',
    waktuSah: '2026-02-16 08:04 WIB',
    slaHoursElapsed: 0,
    catatanRevisi: '',
    revisiCourses: [],
    alasanEscalation: '',
    selectedClasses: [
      { courseId: 'MK-03', kode: 'IF4101', nama: 'Basis Data Terdistribusi', sks: 3, semester: 4, kelas: 'A', hari: 'Kamis', jam: '08:00 - 10:30', ruang: 'Laboratorium Sistem Cerdas & Data', pjmk: 'Siti Nurhaliza, M.Kom' },
      { courseId: 'MK-04', kode: 'IF4102', nama: 'Rekayasa Perangkat Lunak', sks: 3, semester: 4, kelas: 'A', hari: 'Senin', jam: '13:00 - 15:30', ruang: 'Gedung Kuliah Bersama R.302', pjmk: 'Dr. Ir. Budi Santoso, M.Kom' },
      { courseId: 'MK-10', kode: 'IF4104', nama: 'Interaksi Manusia & Komputer', sks: 3, semester: 4, kelas: 'A', hari: 'Selasa', jam: '10:30 - 13:00', ruang: 'Gedung Kuliah Bersama R.303', pjmk: 'Dewi Lestari, M.Eng.' },
    ],
    waitingList: [],
    krsNumber: 'KRS/2026-GENAP/IF/0018',
  },
];

const INITIAL_DATA = {
  periodeKRS: {
    status: 'AKTIF', // 'BELUM_DIBUKA' | 'AKTIF' | 'DITUTUP'
    fase: 'KRS', // 'PRA_KRS' | 'KRS' | 'KPRS' | 'DITUTUP'
    semester: 'Genap 2025/2026',
    tahunAkademik: '2025/2026',
    tanggalMulai: '2026-02-16',
    tanggalSelesaiKrs: '2026-02-22',
    tanggalMulaiKprs: '2026-02-23',
    tanggalSelesai: '2026-02-28',
    sisaHari: 5,
    catatan: 'Jadwal KRS (16–22 Feb 2026) & KPRS (23–28 Feb 2026) ditetapkan serentak oleh Kaprodi untuk seluruh mahasiswa.',
  },

  lecturers: [
    {
      id: 'DSN-01',
      nip: '197508122000031001',
      nama: 'Dr. Ir. Budi Santoso, M.Kom',
      gelarDepan: 'Dr. Ir.',
      gelarBelakang: 'M.Kom',
      jabatan: 'Lektor Kepala',
      bidangKeahlian: 'Rekayasa Perangkat Lunak & Basis Data',
      email: 'budi.santoso@trunojoyo.ac.id',
      bkdCurrent: 9,
      bkdMax: 12,
      kuotaWali: 30,
      terisiWali: 28,
    },
    {
      id: 'DSN-02',
      nip: '198204152008121002',
      nama: 'Ahmad Pratama, M.Cs',
      gelarDepan: '',
      gelarBelakang: 'M.Cs',
      jabatan: 'Lektor',
      bidangKeahlian: 'Algoritma, Pemrograman & Struktur Data',
      email: 'ahmad.pratama@trunojoyo.ac.id',
      bkdCurrent: 8,
      bkdMax: 12,
      kuotaWali: 30,
      terisiWali: 30,
    },
    {
      id: 'DSN-03',
      nip: '198901232014042001',
      nama: 'Siti Nurhaliza, M.Kom',
      gelarDepan: '',
      gelarBelakang: 'M.Kom',
      jabatan: 'Asisten Ahli',
      bidangKeahlian: 'Sistem Informasi & Basis Data',
      email: 'siti.nurhaliza@trunojoyo.ac.id',
      bkdCurrent: 6,
      bkdMax: 12,
      kuotaWali: 25,
      terisiWali: 24,
    },
    {
      id: 'DSN-04',
      nip: '197906202005011002',
      nama: 'Prof. Dr. Hendra Wijaya, M.T.',
      gelarDepan: 'Prof. Dr.',
      gelarBelakang: 'M.T.',
      jabatan: 'Guru Besar / Kaprodi',
      bidangKeahlian: 'Kecerdasan Buatan & Machine Learning',
      email: 'hendra.wijaya@trunojoyo.ac.id',
      bkdCurrent: 6,
      bkdMax: 10,
      kuotaWali: 20,
      terisiWali: 19,
    },
    {
      id: 'DSN-05',
      nip: '198511082010121004',
      nama: 'Eko Prasetyo, S.Kom., M.T.',
      gelarDepan: '',
      gelarBelakang: 'S.Kom., M.T.',
      jabatan: 'Lektor',
      bidangKeahlian: 'Keamanan Jaringan & Sistem Terdistribusi',
      email: 'eko.prasetyo@trunojoyo.ac.id',
      bkdCurrent: 9,
      bkdMax: 12,
      kuotaWali: 30,
      terisiWali: 27,
    },
    {
      id: 'DSN-06',
      nip: '199003142018032001',
      nama: 'Dewi Lestari, M.Eng.',
      gelarDepan: '',
      gelarBelakang: 'M.Eng.',
      jabatan: 'Asisten Ahli',
      bidangKeahlian: 'Cloud Computing & Web Engineering',
      email: 'dewi.lestari@trunojoyo.ac.id',
      bkdCurrent: 7,
      bkdMax: 12,
      kuotaWali: 25,
      terisiWali: 21,
    },
  ],

  classrooms: [
    { id: 'R-301', nama: 'Gedung Kuliah Bersama R.301', jenis: 'Teori', kapasitas: 45 },
    { id: 'R-302', nama: 'Gedung Kuliah Bersama R.302', jenis: 'Teori', kapasitas: 45 },
    { id: 'R-303', nama: 'Gedung Kuliah Bersama R.303', jenis: 'Teori', kapasitas: 40 },
    { id: 'LAB-RPL', nama: 'Laboratorium Rekayasa Perangkat Lunak', jenis: 'Lab Komputer', kapasitas: 40 },
    { id: 'LAB-AI', nama: 'Laboratorium Sistem Cerdas & Data', jenis: 'Lab Komputer', kapasitas: 35 },
    { id: 'LAB-NET', nama: 'Laboratorium Jaringan & Keamanan', jenis: 'Lab Komputer', kapasitas: 35 },
  ],

  courses: [
    {
      id: 'MK-01',
      kode: 'IF2101',
      nama: 'Algoritma & Pemrograman 2',
      sks: 4,
      sksTeori: 3,
      sksPraktikum: 1,
      semester: 2,
      sifat: 'Wajib',
      kurikulum: 'Kurikulum 2024 (OBE)',
      statusPenawaran: 'DITAWARKAN',
      prasyarat: 'Algoritma & Pemrograman 1 (min. C)',
      deskripsi: 'Paradigma pemrograman terstruktur & modular, rekursi, I/O, dan efisiensi algoritma.',
      minAntreanBaru: 20,
      kelasList: [
        {
          nama: 'A',
          kuota: 40,
          terisi: 40,
          antrean: 8,
          pjmk: 'Ahmad Pratama, M.Cs',
          hari: 'Senin',
          jam: '08:00 - 10:30',
          ruang: 'Laboratorium Rekayasa Perangkat Lunak',
          enrolledStudents: [
            { nim: '240411100001', nama: 'Aditya Pratama', ipk: '3.88', waktu: '16 Feb 08:01' },
            { nim: '240411100002', nama: 'Bella Septiana', ipk: '3.75', waktu: '16 Feb 08:03' },
          ],
        },
        {
          nama: 'B',
          kuota: 40,
          terisi: 39,
          antrean: 4,
          pjmk: 'Ahmad Pratama, M.Cs',
          hari: 'Selasa',
          jam: '13:00 - 15:30',
          ruang: 'Laboratorium Rekayasa Perangkat Lunak',
          enrolledStudents: [],
        },
        {
          nama: 'C',
          kuota: 40,
          terisi: 36,
          antrean: 0,
          pjmk: 'Dewi Lestari, M.Eng.',
          hari: 'Rabu',
          jam: '08:00 - 10:30',
          ruang: 'Laboratorium Rekayasa Perangkat Lunak',
          enrolledStudents: [],
        },
      ],
    },
    {
      id: 'MK-02',
      kode: 'IF2102',
      nama: 'Struktur Data & Kompleksitas',
      sks: 3,
      sksTeori: 3,
      sksPraktikum: 0,
      semester: 2,
      sifat: 'Wajib',
      kurikulum: 'Kurikulum 2024 (OBE)',
      statusPenawaran: 'DITAWARKAN',
      prasyarat: 'Algoritma & Pemrograman 1 (min. C)',
      deskripsi: 'Linked list, stack, queue, tree, graph, hashing, dan analisis kompleksitas Big-O.',
      minAntreanBaru: 20,
      kelasList: [
        {
          nama: 'A',
          kuota: 40,
          terisi: 40,
          antrean: 9,
          pjmk: 'Dr. Ir. Budi Santoso, M.Kom',
          hari: 'Rabu',
          jam: '09:00 - 11:30',
          ruang: 'Gedung Kuliah Bersama R.301',
          enrolledStudents: [],
        },
        {
          nama: 'B',
          kuota: 40,
          terisi: 40,
          antrean: 6,
          pjmk: 'Dr. Ir. Budi Santoso, M.Kom',
          hari: 'Kamis',
          jam: '13:00 - 15:30',
          ruang: 'Gedung Kuliah Bersama R.301',
          enrolledStudents: [],
        },
        {
          nama: 'C',
          kuota: 40,
          terisi: 38,
          antrean: 0,
          pjmk: 'Ahmad Pratama, M.Cs',
          hari: 'Jumat',
          jam: '08:00 - 10:30',
          ruang: 'Gedung Kuliah Bersama R.302',
          enrolledStudents: [],
        },
      ],
    },
    {
      id: 'MK-03',
      kode: 'IF4101',
      nama: 'Basis Data Terdistribusi',
      sks: 3,
      sksTeori: 2,
      sksPraktikum: 1,
      semester: 4,
      sifat: 'Wajib',
      kurikulum: 'Kurikulum 2024 (OBE)',
      statusPenawaran: 'DITAWARKAN',
      prasyarat: 'Sistem Basis Data (min. C)',
      deskripsi: 'Arsitektur database terdistribusi, replikasi data, fragmentasi relasional, dan transaksi.',
      minAntreanBaru: 20,
      kelasList: [
        {
          nama: 'A',
          kuota: 40,
          terisi: 35,
          antrean: 0,
          pjmk: 'Siti Nurhaliza, M.Kom',
          hari: 'Kamis',
          jam: '08:00 - 10:30',
          ruang: 'Laboratorium Sistem Cerdas & Data',
          enrolledStudents: [],
        },
        {
          nama: 'B',
          kuota: 40,
          terisi: 32,
          antrean: 0,
          pjmk: 'Siti Nurhaliza, M.Kom',
          hari: 'Jumat',
          jam: '13:00 - 15:30',
          ruang: 'Laboratorium Sistem Cerdas & Data',
          enrolledStudents: [],
        },
      ],
    },
    {
      id: 'MK-04',
      kode: 'IF4102',
      nama: 'Rekayasa Perangkat Lunak',
      sks: 3,
      sksTeori: 3,
      sksPraktikum: 0,
      semester: 4,
      sifat: 'Wajib',
      kurikulum: 'Kurikulum 2024 (OBE)',
      statusPenawaran: 'DITAWARKAN',
      prasyarat: 'Pemrograman Berorientasi Objek (min. C)',
      deskripsi: 'Siklus hidup pengembangan perangkat lunak, metodologi Agile, pemodelan BPMN/UML, dan pengujian.',
      minAntreanBaru: 20,
      kelasList: [
        {
          nama: 'A',
          kuota: 40,
          terisi: 40,
          antrean: 12,
          pjmk: 'Dr. Ir. Budi Santoso, M.Kom',
          hari: 'Senin',
          jam: '13:00 - 15:30',
          ruang: 'Gedung Kuliah Bersama R.302',
          enrolledStudents: [],
        },
        {
          nama: 'B',
          kuota: 40,
          terisi: 40,
          antrean: 10,
          pjmk: 'Dr. Ir. Budi Santoso, M.Kom',
          hari: 'Selasa',
          jam: '08:00 - 10:30',
          ruang: 'Gedung Kuliah Bersama R.302',
          enrolledStudents: [],
        },
        {
          nama: 'C',
          kuota: 40,
          terisi: 40,
          antrean: 5,
          pjmk: 'Eko Prasetyo, S.Kom., M.T.',
          hari: 'Rabu',
          jam: '13:00 - 15:30',
          ruang: 'Gedung Kuliah Bersama R.303',
          enrolledStudents: [],
        },
      ],
    },
    {
      id: 'MK-05',
      kode: 'IF6101',
      nama: 'Machine Learning & Kecerdasan Buatan',
      sks: 3,
      sksTeori: 2,
      sksPraktikum: 1,
      semester: 6,
      sifat: 'Pilihan',
      kurikulum: 'Kurikulum 2024 (OBE)',
      statusPenawaran: 'DITAWARKAN',
      prasyarat: 'Statistika Komputasi (min. C)',
      deskripsi: 'Supervised & unsupervised learning, evaluasi model, serta penerapan AI modern.',
      minAntreanBaru: 15,
      kelasList: [
        {
          nama: 'A',
          kuota: 35,
          terisi: 35,
          antrean: 14,
          pjmk: 'Prof. Dr. Hendra Wijaya, M.T.',
          hari: 'Jumat',
          jam: '08:00 - 10:30',
          ruang: 'Laboratorium Sistem Cerdas & Data',
          enrolledStudents: [],
        },
        {
          nama: 'B',
          kuota: 35,
          terisi: 34,
          antrean: 4,
          pjmk: 'Prof. Dr. Hendra Wijaya, M.T.',
          hari: 'Jumat',
          jam: '13:30 - 16:00',
          ruang: 'Laboratorium Sistem Cerdas & Data',
          enrolledStudents: [],
        },
      ],
    },
    {
      id: 'MK-06',
      kode: 'IF6102',
      nama: 'Keamanan Siber & Kriptografi',
      sks: 3,
      sksTeori: 2,
      sksPraktikum: 1,
      semester: 6,
      sifat: 'Pilihan',
      kurikulum: 'Kurikulum 2024 (OBE)',
      statusPenawaran: 'DITAWARKAN',
      prasyarat: 'Jaringan Komputer (min. C)',
      deskripsi: 'Kriptografi simetris/asimetris, keamanan web & jaringan komputer.',
      minAntreanBaru: 15,
      kelasList: [
        {
          nama: 'A',
          kuota: 35,
          terisi: 28,
          antrean: 0,
          pjmk: 'Eko Prasetyo, S.Kom., M.T.',
          hari: 'Selasa',
          jam: '09:00 - 11:30',
          ruang: 'Laboratorium Jaringan & Keamanan',
          enrolledStudents: [],
        },
        {
          nama: 'B',
          kuota: 35,
          terisi: 26,
          antrean: 0,
          pjmk: 'Eko Prasetyo, S.Kom., M.T.',
          hari: 'Kamis',
          jam: '13:00 - 15:30',
          ruang: 'Laboratorium Jaringan & Keamanan',
          enrolledStudents: [],
        },
      ],
    },
    {
      id: 'MK-09',
      kode: 'IF4103',
      nama: 'Pemrograman Web Lanjut',
      sks: 3,
      sksTeori: 2,
      sksPraktikum: 1,
      semester: 4,
      sifat: 'Wajib',
      kurikulum: 'Kurikulum 2024 (OBE)',
      statusPenawaran: 'DITAWARKAN',
      prasyarat: 'Pemrograman Berorientasi Objek (min. C)',
      deskripsi: 'Pengembangan aplikasi web berbasis komponen reaktif, manajemen state, dan REST API.',
      minAntreanBaru: 20,
      kelasList: [
        {
          nama: 'A',
          kuota: 40,
          terisi: 31,
          antrean: 0,
          pjmk: 'Ahmad Pratama, M.Cs',
          hari: 'Kamis',
          jam: '08:00 - 10:30',
          ruang: 'Laboratorium Rekayasa Perangkat Lunak',
          enrolledStudents: [],
        },
        {
          nama: 'B',
          kuota: 40,
          terisi: 29,
          antrean: 0,
          pjmk: 'Ahmad Pratama, M.Cs',
          hari: 'Rabu',
          jam: '10:30 - 13:00',
          ruang: 'Laboratorium Rekayasa Perangkat Lunak',
          enrolledStudents: [],
        },
      ],
    },
    {
      id: 'MK-10',
      kode: 'IF4104',
      nama: 'Interaksi Manusia & Komputer',
      sks: 3,
      sksTeori: 3,
      sksPraktikum: 0,
      semester: 4,
      sifat: 'Wajib',
      kurikulum: 'Kurikulum 2024 (OBE)',
      statusPenawaran: 'DITAWARKAN',
      prasyarat: '-',
      deskripsi: 'Prinsip desain UI/UX, faktor psikologi pengguna, ergonomi kognitif, dan usability testing.',
      minAntreanBaru: 20,
      kelasList: [
        {
          nama: 'A',
          kuota: 40,
          terisi: 34,
          antrean: 0,
          pjmk: 'Dewi Lestari, M.Eng.',
          hari: 'Selasa',
          jam: '10:30 - 13:00',
          ruang: 'Gedung Kuliah Bersama R.303',
          enrolledStudents: [],
        },
        {
          nama: 'B',
          kuota: 40,
          terisi: 30,
          antrean: 0,
          pjmk: 'Dewi Lestari, M.Eng.',
          hari: 'Rabu',
          jam: '10:30 - 13:00',
          ruang: 'Gedung Kuliah Bersama R.303',
          enrolledStudents: [],
        },
      ],
    },
    {
      id: 'MK-07',
      kode: 'IF1101',
      nama: 'Algoritma & Pemrograman 1',
      sks: 4,
      sksTeori: 3,
      sksPraktikum: 1,
      semester: 1,
      sifat: 'Wajib',
      kurikulum: 'Kurikulum 2024 (OBE)',
      statusPenawaran: 'TIDAK_DITAWARKAN',
      prasyarat: '-',
      deskripsi: 'Mata kuliah dasar semester ganjil. Tidak ditawarkan pada semester genap berjalan.',
      minAntreanBaru: 20,
      kelasList: [],
    },
    {
      id: 'MK-08',
      kode: 'IF6103',
      nama: 'Pengembangan Aplikasi Cloud Native',
      sks: 3,
      sksTeori: 3,
      sksPraktikum: 0,
      semester: 6,
      sifat: 'Pilihan',
      kurikulum: 'Kurikulum 2024 (OBE)',
      statusPenawaran: 'TIDAK_DITAWARKAN',
      prasyarat: 'Rekayasa Perangkat Lunak (min. C)',
      deskripsi: 'Mata kuliah pilihan belum dibuka penawarannya pada semester berjalan.',
      minAntreanBaru: 20,
      kelasList: [],
    },
  ],

  bimbinganSchedules: DEFAULT_BIMBINGAN_SCHEDULES,
  studentKrsRecords: INITIAL_STUDENT_RECORDS,

  auditHistory: [
    {
      id: 'HIST-CLS-01',
      tipe: 'Pembukaan Kelas Baru',
      judul: 'Algoritma & Pemrograman 2 (Kelas C)',
      kode: 'IF2101',
      pic: 'Dewi Lestari, M.Eng. • Laboratorium Rekayasa Perangkat Lunak',
      volume: '26 Mahasiswa Ter-enroll Otomatis',
      waktu: '17 Feb 2026, 14:20 WIB',
      status: 'Disahkan & Ter-Enroll',
    },
    {
      id: 'HIST-BYP-01',
      tipe: 'Pengesahan Pasca-KPRS',
      judul: 'Aldi Firmansyah (230411100005)',
      kode: '22 SKS',
      pic: 'DPA: Eko Prasetyo, S.Kom., M.T.',
      volume: 'Pengesahan langsung oleh Kaprodi setelah masa KRS & KPRS berakhir',
      waktu: '17 Feb 2026, 16:30 WIB',
      status: 'Dokumen Sah Diterbitkan',
    },
  ],
};

class SiakadAcademicStore {
  constructor() {
    this.data = this.loadData();
  }

  loadData() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        const mergedPeriode = {
          ...INITIAL_DATA.periodeKRS,
          ...(parsed.periodeKRS || {}),
        };
        const seedById = new Map(INITIAL_STUDENT_RECORDS.map((s) => [s.id, s]));
        const hydratedStudents = (parsed.studentKrsRecords || INITIAL_DATA.studentKrsRecords).map((s) => {
          const seed = seedById.get(s.id);
          const hasCourses =
            Array.isArray(s.riwayatIps) &&
            s.riwayatIps.some((item) => Array.isArray(item.mataKuliah) && item.mataKuliah.length > 0);
          // Jika periode serentak masih AKTIF namun cache lama menandai ESC-01/ESC-02 sebagai ESKALASI_KAPRODI, sinkronkan ke MENUNGGU_DPA
          const isStaleSeedEscalation =
            mergedPeriode.status === 'AKTIF' &&
            s.statusKrs === 'ESKALASI_KAPRODI' &&
            (s.id === 'ESC-01' || s.id === 'ESC-02') &&
            (!s.alasanEscalation ||
              s.alasanEscalation.includes('24 jam') ||
              s.alasanEscalation.includes('pasca berakhirnya') ||
              s.alasanEscalation.includes('dinas luar kota'));

          return {
            ...s,
            statusKrs: isStaleSeedEscalation ? 'MENUNGGU_DPA' : s.statusKrs,
            jalurPengesahan:
              s.jalurPengesahan === 'Persetujuan Otomatis Sistem'
                ? 'Pengesahan KRS oleh Dosen Wali'
                : s.jalurPengesahan,
            alasanBimbingan: isStaleSeedEscalation
              ? seed?.alasanBimbingan || s.alasanBimbingan
              : s.alasanBimbingan,
            alasanEscalation: isStaleSeedEscalation ? '' : s.alasanEscalation,
            riwayatIps: hasCourses ? s.riwayatIps : seed?.riwayatIps || s.riwayatIps || null,
          };
        });
        const hydratedHistory = (parsed.auditHistory || INITIAL_DATA.auditHistory).map((h) =>
          h.tipe === 'Bypass SLA 24 Jam'
            ? {
                ...h,
                tipe: 'Pengesahan Pasca-KPRS',
                volume: h.volume?.includes('SLA')
                  ? 'Pengesahan langsung oleh Kaprodi setelah masa KRS & KPRS berakhir'
                  : h.volume,
              }
            : h
        );
        return {
          ...INITIAL_DATA,
          ...parsed,
          periodeKRS: mergedPeriode,
          bimbinganSchedules: parsed.bimbinganSchedules || INITIAL_DATA.bimbinganSchedules,
          studentKrsRecords: hydratedStudents,
          auditHistory: hydratedHistory,
        };
      }
    } catch (e) {
      console.warn('Gagal membaca store, menggunakan seed default:', e);
    }
    this.saveData(INITIAL_DATA);
    return JSON.parse(JSON.stringify(INITIAL_DATA));
  }

  saveData(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      this.data = data;
      window.dispatchEvent(new CustomEvent('siakad_store_updated', { detail: data }));
    } catch (e) {
      console.error('Gagal menyimpan ke localStorage:', e);
    }
  }

  resetToDefault() {
    const fresh = JSON.parse(JSON.stringify(INITIAL_DATA));
    this.saveData(fresh);
    return this.data;
  }

  // =========================================================================
  // 1. PERIODE KRS & KPRS (BPMN StartEvent: Periode KRS & KPRS Dibuka)
  // =========================================================================
  getPeriodeKRS() {
    return this.data.periodeKRS || INITIAL_DATA.periodeKRS;
  }

  updatePeriodeKRS(periodeData) {
    const current = this.getPeriodeKRS();
    let sisaHari = current.sisaHari;
    if (periodeData.tanggalSelesai) {
      const today = new Date();
      const end = new Date(periodeData.tanggalSelesai);
      const diffTime = end.getTime() - today.getTime();
      sisaHari = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
    }

    const nextFase =
      periodeData.status === 'DITUTUP'
        ? 'DITUTUP'
        : periodeData.status === 'BELUM_DIBUKA'
        ? 'PRA_KRS'
        : periodeData.fase && periodeData.fase !== 'DITUTUP' && periodeData.fase !== 'PRA_KRS'
        ? periodeData.fase
        : current.fase && current.fase !== 'DITUTUP' && current.fase !== 'PRA_KRS'
        ? current.fase
        : 'KRS';

    const nextPeriode = {
      ...current,
      ...periodeData,
      fase: nextFase,
      sisaHari: periodeData.sisaHari !== undefined ? periodeData.sisaHari : sisaHari,
    };

    // Semua mahasiswa memiliki jadwal penutupan KPRS serentak yang ditetapkan Kaprodi:
    // - Saat KPRS resmi DITUTUP: seluruh berkas MENUNGGU_DPA dialihkan serentak ke Kaprodi & hak validasi DPA dikunci.
    // - Saat KPRS dibuka kembali (AKTIF) / Pra-KRS: berkas yang dialihkan otomatis dikembalikan ke antrean DPA.
    let studentKrsRecords = this.getStudentKrsRecords();
    if (current.status !== 'DITUTUP' && nextPeriode.status === 'DITUTUP') {
      studentKrsRecords = studentKrsRecords.map((s) => {
        if (s.statusKrs === 'MENUNGGU_DPA') {
          return {
            ...s,
            statusKrs: 'ESKALASI_KAPRODI',
            alasanEscalation:
              'Masa KRS & KPRS ditutup serentak oleh Kaprodi sebelum divalidasi DPA — hak validasi diambil alih Kaprodi',
          };
        }
        return s;
      });
    } else if (current.status === 'DITUTUP' && nextPeriode.status !== 'DITUTUP') {
      studentKrsRecords = studentKrsRecords.map((s) => {
        if (s.statusKrs === 'ESKALASI_KAPRODI') {
          return {
            ...s,
            statusKrs: 'MENUNGGU_DPA',
            alasanEscalation: '',
          };
        }
        return s;
      });
    }

    const updated = {
      ...this.data,
      periodeKRS: nextPeriode,
      studentKrsRecords,
    };
    this.saveData(updated);
    return updated.periodeKRS;
  }

  // =========================================================================
  // 2. MATA KULIAH, KUOTA & PLOTTING (BPMN Kaprodi Tasks 1 & 2)
  // =========================================================================
  getCourses() {
    const current = this.data.courses || [];
    const existingIds = new Set(current.map((c) => c.id));
    const merged = [...current];
    INITIAL_DATA.courses.forEach((initC) => {
      if (!existingIds.has(initC.id)) {
        merged.push(initC);
      }
    });

    return merged.map((c) => ({
      ...c,
      statusPenawaran:
        c.statusPenawaran || (c.kelasList && c.kelasList.length > 0 ? 'DITAWARKAN' : 'TIDAK_DITAWARKAN'),
    }));
  }

  getCourseById(courseId) {
    return this.getCourses().find((c) => c.id === courseId);
  }

  setCourseOffering(courseId, status) {
    const courses = this.getCourses().map((c) => {
      if (c.id === courseId) {
        let updatedKelasList = c.kelasList || [];
        if (status === 'DITAWARKAN' && updatedKelasList.length === 0) {
          const defaultLecturers = this.getLecturers();
          const defaultRooms = this.getClassrooms();
          updatedKelasList = [
            {
              nama: 'A',
              kuota: 40,
              terisi: 0,
              antrean: 0,
              pjmk: defaultLecturers[0]?.nama || 'Belum Ditetapkan',
              hari: 'Senin',
              jam: '08:00 - 10:30',
              ruang: defaultRooms[0]?.nama || 'Belum Ditetapkan',
              enrolledStudents: [],
            },
          ];
        }
        return { ...c, statusPenawaran: status, kelasList: updatedKelasList };
      }
      return c;
    });

    this.saveData({ ...this.data, courses });
    return this.getCourseById(courseId);
  }

  toggleCourseOffering(courseId) {
    const course = this.getCourseById(courseId);
    if (!course) return null;
    const nextStatus =
      (course.statusPenawaran || 'DITAWARKAN') === 'DITAWARKAN' ? 'TIDAK_DITAWARKAN' : 'DITAWARKAN';
    return this.setCourseOffering(courseId, nextStatus);
  }

  addCourse(courseData) {
    const courses = this.getCourses();
    const newId = `MK-${Date.now().toString().slice(-4)}`;
    const kelasList = [];
    const alphabet = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    const jumlahKelas = parseInt(courseData.jumlahKelas, 10) || 1;
    const kuotaPerKelas = parseInt(courseData.kuotaPerKelas, 10) || 40;
    const defaultDays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
    const defaultHours = ['08:00 - 10:30', '10:30 - 13:00', '13:00 - 15:30', '15:30 - 18:00'];
    const defaultLecturers = this.getLecturers();
    const defaultRooms = this.getClassrooms();

    for (let i = 0; i < jumlahKelas; i++) {
      const rombel = (courseData.rombelConfigs && courseData.rombelConfigs[i]) || {};
      const className = alphabet[i] || `K-${i + 1}`;
      kelasList.push({
        nama: className,
        kuota: parseInt(rombel.kuota, 10) || kuotaPerKelas,
        terisi: 0,
        antrean: 0,
        pjmk:
          rombel.pjmk ||
          courseData.pjmk ||
          defaultLecturers[i % Math.max(1, defaultLecturers.length)]?.nama ||
          'Belum Ditetapkan',
        hari: rombel.hari || courseData.hari || defaultDays[i % defaultDays.length],
        jam: rombel.jam || courseData.jam || defaultHours[i % defaultHours.length],
        ruang:
          rombel.ruang ||
          courseData.ruang ||
          defaultRooms[i % Math.max(1, defaultRooms.length)]?.nama ||
          'Belum Ditetapkan',
        enrolledStudents: [],
      });
    }

    const newCourse = {
      id: newId,
      kode: courseData.kode.trim().toUpperCase(),
      nama: courseData.nama.trim(),
      sks: parseInt(courseData.sks, 10) || 3,
      sksTeori: parseInt(courseData.sksTeori, 10) || parseInt(courseData.sks, 10) || 3,
      sksPraktikum: parseInt(courseData.sksPraktikum, 10) || 0,
      semester: parseInt(courseData.semester, 10) || 2,
      sifat: courseData.sifat || 'Wajib',
      kurikulum: courseData.kurikulum || 'Kurikulum 2024 (OBE)',
      statusPenawaran: courseData.statusPenawaran || 'DITAWARKAN',
      prasyarat: courseData.prasyarat ? courseData.prasyarat.trim() : '-',
      deskripsi: courseData.deskripsi ? courseData.deskripsi.trim() : '',
      minAntreanBaru: parseInt(courseData.minAntreanBaru, 10) || 20,
      kelasList,
    };

    this.saveData({ ...this.data, courses: [newCourse, ...courses] });
    return newCourse;
  }

  updateCourse(courseId, courseData) {
    const courses = this.getCourses().map((c) => {
      if (c.id === courseId) {
        return {
          ...c,
          nama: courseData.nama !== undefined ? courseData.nama.trim() : c.nama,
          sks: courseData.sks !== undefined ? parseInt(courseData.sks, 10) : c.sks,
          semester: courseData.semester !== undefined ? parseInt(courseData.semester, 10) : c.semester,
          sifat: courseData.sifat || c.sifat,
          statusPenawaran:
            courseData.statusPenawaran !== undefined
              ? courseData.statusPenawaran
              : c.statusPenawaran || 'DITAWARKAN',
          prasyarat: courseData.prasyarat !== undefined ? courseData.prasyarat : c.prasyarat,
          minAntreanBaru:
            courseData.minAntreanBaru !== undefined
              ? parseInt(courseData.minAntreanBaru, 10)
              : c.minAntreanBaru,
        };
      }
      return c;
    });

    this.saveData({ ...this.data, courses });
    return this.getCourseById(courseId);
  }

  addClassToCourse(courseId, customClassData = {}) {
    const courses = this.getCourses().map((c) => {
      if (c.id === courseId) {
        const nextLetter = String.fromCharCode(65 + c.kelasList.length);
        const baseClass = c.kelasList[0] || {};
        const defaultLecturers = this.getLecturers();
        const defaultRooms = this.getClassrooms();

        const newClass = {
          nama: customClassData.nama || nextLetter,
          kuota: parseInt(customClassData.kuota, 10) || baseClass.kuota || 40,
          terisi: customClassData.terisi || 0,
          antrean: customClassData.antrean || 0,
          pjmk: customClassData.pjmk || baseClass.pjmk || defaultLecturers[0]?.nama || 'Belum Ditetapkan',
          hari: customClassData.hari || 'Kamis',
          jam: customClassData.jam || '13:00 - 15:30',
          ruang: customClassData.ruang || baseClass.ruang || defaultRooms[0]?.nama || 'Belum Ditetapkan',
          enrolledStudents: customClassData.enrolledStudents || [],
        };
        return { ...c, kelasList: [...c.kelasList, newClass] };
      }
      return c;
    });

    this.saveData({ ...this.data, courses });
    return true;
  }

  updateClassQuota(courseId, className, newQuota) {
    const courses = this.getCourses().map((c) => {
      if (c.id === courseId) {
        return {
          ...c,
          kelasList: c.kelasList.map((k) =>
            k.nama === className
              ? { ...k, kuota: Math.max(k.terisi, parseInt(newQuota, 10) || 0) }
              : k
          ),
        };
      }
      return c;
    });
    this.saveData({ ...this.data, courses });
    return true;
  }

  deleteClassFromCourse(courseId, className, targetReallocateClass = null) {
    let deletedSuccessfully = false;
    const courses = this.getCourses().map((c) => {
      if (c.id === courseId) {
        if (c.kelasList.length <= 1) {
          throw new Error('Mata kuliah harus memiliki minimal 1 rombel kelas aktif.');
        }
        const classToDelete = c.kelasList.find((k) => k.nama === className);
        const remainingClasses = c.kelasList.filter((k) => k.nama !== className);

        if (targetReallocateClass && classToDelete && classToDelete.enrolledStudents?.length > 0) {
          const targetIndex = remainingClasses.findIndex((k) => k.nama === targetReallocateClass);
          if (targetIndex !== -1) {
            const studentsToMove = classToDelete.enrolledStudents;
            remainingClasses[targetIndex] = {
              ...remainingClasses[targetIndex],
              terisi: remainingClasses[targetIndex].terisi + studentsToMove.length,
              enrolledStudents: [
                ...(remainingClasses[targetIndex].enrolledStudents || []),
                ...studentsToMove,
              ],
            };
          }
        }
        deletedSuccessfully = true;
        return { ...c, kelasList: remainingClasses };
      }
      return c;
    });

    if (deletedSuccessfully) {
      this.saveData({ ...this.data, courses });
    }
    return this.getCourseById(courseId);
  }

  getLecturers() {
    return this.data.lecturers || [];
  }

  getClassrooms() {
    return this.data.classrooms || [];
  }

  updatePlotting(courseId, className, plottingData) {
    const courses = this.getCourses().map((c) => {
      if (c.id === courseId) {
        return {
          ...c,
          kelasList: c.kelasList.map((k) =>
            k.nama === className
              ? {
                  ...k,
                  pjmk: plottingData.pjmk || k.pjmk,
                  hari: plottingData.hari || k.hari,
                  jam: plottingData.jam || k.jam,
                  ruang: plottingData.ruang || k.ruang,
                }
              : k
          ),
        };
      }
      return c;
    });

    this.saveData({ ...this.data, courses });
    return true;
  }

  // =========================================================================
  // 3. JADWAL BIMBINGAN DPA & SINKRONISASI SIAKAD
  // =========================================================================
  getBimbinganSchedules() {
    return this.data.bimbinganSchedules || [];
  }

  addBimbinganSchedule(slotData) {
    const schedules = this.getBimbinganSchedules();
    const newSlot = {
      id: `BIM-${Date.now().toString().slice(-4)}`,
      dosenNama: slotData.dosenNama || 'Dr. Ir. Budi Santoso, M.Kom',
      dosenNip: slotData.dosenNip || '197508122000031001',
      hari: slotData.hari,
      tanggal: slotData.tanggal,
      jamMulai: slotData.jamMulai,
      jamSelesai: slotData.jamSelesai,
      mode: slotData.mode || 'Tatap Muka',
      lokasi: slotData.lokasi || 'Ruang Dosen TI Lt. 2',
      kuota: parseInt(slotData.kuota, 10) || 5,
      terdaftar: [],
      isSynced: true,
      syncedAt: new Date().toLocaleString('id-ID') + ' WIB',
    };

    this.saveData({ ...this.data, bimbinganSchedules: [newSlot, ...schedules] });
    return newSlot;
  }

  updateBimbinganSchedule(slotId, slotData) {
    let updatedSlot = null;
    const schedules = this.getBimbinganSchedules().map((s) => {
      if (s.id === slotId) {
        const minKuota = (s.terdaftar || []).length;
        const parsedKuota = parseInt(slotData.kuota, 10);
        updatedSlot = {
          ...s,
          hari: slotData.hari || s.hari,
          tanggal: slotData.tanggal || s.tanggal,
          jamMulai: slotData.jamMulai || s.jamMulai,
          jamSelesai: slotData.jamSelesai || s.jamSelesai,
          mode: slotData.mode || s.mode,
          lokasi: slotData.lokasi || s.lokasi,
          kuota: Math.max(minKuota, isNaN(parsedKuota) ? s.kuota : parsedKuota),
          isSynced: true,
          syncedAt: new Date().toLocaleString('id-ID') + ' WIB',
        };
        return updatedSlot;
      }
      return s;
    });

    this.saveData({ ...this.data, bimbinganSchedules: schedules });
    return updatedSlot;
  }

  deleteBimbinganSchedule(slotId) {
    const schedules = this.getBimbinganSchedules().filter((s) => s.id !== slotId);
    this.saveData({ ...this.data, bimbinganSchedules: schedules });
    return true;
  }

  bookBimbinganSlot(slotId, bookingData) {
    const schedules = this.getBimbinganSchedules().map((s) => {
      if (s.id === slotId) {
        if ((s.terdaftar || []).some((m) => m.nim === bookingData.nim)) return s;
        if ((s.terdaftar || []).length >= s.kuota) return s;
        return {
          ...s,
          terdaftar: [
            ...(s.terdaftar || []),
            {
              nim: bookingData.nim,
              nama: bookingData.nama,
              topik: bookingData.topik || 'Konsultasi pengisian KRS & beban SKS',
              waktuDaftar: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB',
            },
          ],
        };
      }
      return s;
    });
    this.saveData({ ...this.data, bimbinganSchedules: schedules });
    return this.getBimbinganSchedules();
  }

  cancelBimbinganBooking(slotId, nim) {
    const schedules = this.getBimbinganSchedules().map((s) => {
      if (s.id === slotId) {
        return {
          ...s,
          terdaftar: (s.terdaftar || []).filter((m) => m.nim !== nim),
        };
      }
      return s;
    });
    this.saveData({ ...this.data, bimbinganSchedules: schedules });
    return this.getBimbinganSchedules();
  }

  // =========================================================================
  // 4. DATA MAHASISWA, VALIDASI ENGINE, ANTREAN & ALUR PENGESAHAN KRS
  // =========================================================================
  getStudentKrsRecords() {
    return this.data.studentKrsRecords || [];
  }

  getActiveStudent(nim = '230101001') {
    const records = this.getStudentKrsRecords();
    return records.find((s) => s.nim === nim) || records[0];
  }

  getStudentIpsHistory(studentOrId) {
    const student =
      typeof studentOrId === 'string'
        ? this.getStudentKrsRecords().find((s) => s.id === studentOrId || s.nim === studentOrId)
        : studentOrId;
    if (!student) return [];

    const currentSem = student.semester || 4;
    const currentSelectedSks = (student.selectedClasses || []).reduce((sum, mk) => sum + (mk.sks || 0), 0);

    if (Array.isArray(student.riwayatIps) && student.riwayatIps.length > 0) {
      return student.riwayatIps.map((item) => {
        if (item.semester === currentSem) {
          return {
            ...item,
            sksTempuh: currentSelectedSks || item.sksTempuh,
            mataKuliah: (student.selectedClasses || []).map((mk) => ({
              kode: mk.kode,
              nama: mk.nama,
              sks: mk.sks,
              nilaiHuruf: null,
              bobot: null,
            })),
          };
        }
        return item;
      });
    }

    // Fallback deterministik apabila record berasal dari cache lokal tanpa riwayatIps
    const baseAngkatan = student.angkatan || 2023;
    const defaultSemCourses = {
      1: [
        { kode: 'IF1101', nama: 'Algoritma & Pemrograman 1', sks: 4 },
        { kode: 'IF1102', nama: 'Matematika Diskrit', sks: 3 },
        { kode: 'IF1103', nama: 'Pengantar Teknologi Informasi', sks: 3 },
        { kode: 'IF1104', nama: 'Kalkulus Informatika', sks: 3 },
        { kode: 'IF1105', nama: 'Sistem Digital', sks: 3 },
        { kode: 'UN1001', nama: 'Pendidikan Pancasila & Kewarganegaraan', sks: 2 },
        { kode: 'UN1002', nama: 'Bahasa Inggris Akademik', sks: 2 },
      ],
      2: [
        { kode: 'IF2101', nama: 'Algoritma & Pemrograman 2', sks: 4 },
        { kode: 'IF2102', nama: 'Struktur Data & Kompleksitas', sks: 3 },
        { kode: 'IF2103', nama: 'Organisasi & Arsitektur Komputer', sks: 3 },
        { kode: 'IF2104', nama: 'Aljabar Linear Matriks', sks: 3 },
        { kode: 'IF2105', nama: 'Sistem Basis Data', sks: 3 },
        { kode: 'IF2106', nama: 'Statistika Komputasi', sks: 3 },
        { kode: 'IF2107', nama: 'Dasar Pemrograman Web', sks: 3 },
      ],
      3: [
        { kode: 'IF3101', nama: 'Pemrograman Berorientasi Objek', sks: 4 },
        { kode: 'IF3102', nama: 'Sistem Operasi', sks: 3 },
        { kode: 'IF3103', nama: 'Jaringan Komputer', sks: 3 },
        { kode: 'IF3104', nama: 'Desain & Analisis Algoritma', sks: 3 },
        { kode: 'IF3105', nama: 'Probabilitas & Statistik Lanjut', sks: 3 },
        { kode: 'IF3106', nama: 'Rekayasa Kebutuhan Perangkat Lunak', sks: 3 },
        { kode: 'IF3107', nama: 'Metode Numerik', sks: 3 },
      ],
      4: [
        { kode: 'IF4101', nama: 'Basis Data Terdistribusi', sks: 3 },
        { kode: 'IF4102', nama: 'Rekayasa Perangkat Lunak', sks: 3 },
        { kode: 'IF4103', nama: 'Pemrograman Web Lanjut', sks: 3 },
        { kode: 'IF4104', nama: 'Interaksi Manusia & Komputer', sks: 3 },
        { kode: 'IF4105', nama: 'Kecerdasan Buatan Dasar', sks: 3 },
        { kode: 'IF4106', nama: 'Pemrograman Mobile', sks: 3 },
        { kode: 'IF4107', nama: 'Teori Bahasa & Otomata', sks: 3 },
        { kode: 'IF4108', nama: 'Komputasi Paralel', sks: 3 },
      ],
      5: [
        { kode: 'IF5101', nama: 'Pembelajaran Mesin Dasar', sks: 3 },
        { kode: 'IF5102', nama: 'Keamanan Informasi', sks: 3 },
        { kode: 'IF5103', nama: 'Sistem Terdistribusi & Cloud', sks: 3 },
        { kode: 'IF5104', nama: 'Pengujian & Penjaminan Mutu PL', sks: 3 },
        { kode: 'IF5105', nama: 'Manajemen Proyek TI', sks: 3 },
        { kode: 'IF5106', nama: 'Data Mining & Analytics', sks: 3 },
        { kode: 'IF5107', nama: 'Metodologi Penelitian TI', sks: 3 },
        { kode: 'IF5108', nama: 'Kapita Selekta Informatika', sks: 3 },
      ],
    };

    const gradeForBobot = (target) => {
      if (target >= 3.85) return { nilaiHuruf: 'A', bobot: 4.0 };
      if (target >= 3.6) return { nilaiHuruf: 'A-', bobot: 3.75 };
      if (target >= 3.25) return { nilaiHuruf: 'B+', bobot: 3.5 };
      if (target >= 2.85) return { nilaiHuruf: 'B', bobot: 3.0 };
      return { nilaiHuruf: 'B-', bobot: 2.75 };
    };

    const list = [];
    for (let smt = 1; smt <= currentSem; smt += 1) {
      const yearOffset = Math.floor((smt - 1) / 2);
      const startYear = baseAngkatan + yearOffset;
      const isOdd = smt % 2 === 1;
      const tahunAkademik = `${isOdd ? 'Gasal' : 'Genap'} ${startYear}/${startYear + 1}`;
      if (smt === currentSem) {
        list.push({
          semester: smt,
          tahunAkademik,
          ips: null,
          sksTempuh: currentSelectedSks,
          status: 'BERJALAN',
          mataKuliah: (student.selectedClasses || []).map((mk) => ({
            kode: mk.kode,
            nama: mk.nama,
            sks: mk.sks,
            nilaiHuruf: null,
            bobot: null,
          })),
        });
      } else {
        const isLatestCompleted = smt === currentSem - 1;
        const estimatedIps = isLatestCompleted
          ? Number((student.ipsLalu || student.ipk || 3.5).toFixed(2))
          : Number((student.ipk || 3.5).toFixed(2));
        const tpl = defaultSemCourses[smt] || defaultSemCourses[1];
        const gradedList = tpl.map((mk, idx) => {
          const offset = idx % 3 === 0 ? 0.25 : idx % 3 === 1 ? 0 : -0.2;
          const g = gradeForBobot(estimatedIps + offset);
          return { ...mk, ...g };
        });
        list.push({
          semester: smt,
          tahunAkademik,
          ips: estimatedIps,
          sksTempuh: tpl.reduce((sum, mk) => sum + mk.sks, 0),
          status: 'SELESAI',
          mataKuliah: gradedList,
        });
      }
    }
    return list;
  }

  _parseJamInterval(jamStr) {
    if (!jamStr || typeof jamStr !== 'string') return null;
    const match = jamStr.match(/(\d{1,2})[:.](\d{2})\s*[-–]\s*(\d{1,2})[:.](\d{2})/);
    if (!match) return null;
    return {
      start: parseInt(match[1], 10) * 60 + parseInt(match[2], 10),
      end: parseInt(match[3], 10) * 60 + parseInt(match[4], 10),
    };
  }

  _isScheduleOverlap(itemA, itemB) {
    if (!itemA?.hari || !itemB?.hari) return false;
    if (itemA.hari.trim().toLowerCase() !== itemB.hari.trim().toLowerCase()) return false;
    const rangeA = this._parseJamInterval(itemA.jam);
    const rangeB = this._parseJamInterval(itemB.jam);
    if (rangeA && rangeB) {
      return rangeA.start < rangeB.end && rangeB.start < rangeA.end;
    }
    return (itemA.jam || '').trim() === (itemB.jam || '').trim();
  }

  /**
   * Evaluasi apakah mahasiswa diperbolehkan mengubah pilihan MK (tambah/hapus/tukar):
   * - Periode harus AKTIF (bukan BELUM_DIBUKA / DITUTUP)
   * - Selama BELUM divalidasi DPA (DRAFT / MENUNGGU_DPA / REVISI_DPA) -> bebas ubah
   * - Jika SUDAH divalidasi/sah (KRS_SAH) pada masa KRS awal -> terkunci hingga masa KPRS
   */
  canStudentModifyKrs(student) {
    const periode = this.getPeriodeKRS();
    if (periode.status === 'BELUM_DIBUKA') {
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
        message: `KRS Anda sudah divalidasi & sah. Perubahan tambah/batal MK baru dibuka pada masa KPRS (${periode.tanggalMulaiKprs || '2026-02-23'}).`,
      };
    }
    return { allowed: true };
  }

  /**
   * Cek apakah mahasiswa sudah lulus mata kuliah prasyarat untuk MK tertentu.
   */
  checkCoursePrerequisite(student, course) {
    if (!course?.prasyarat || course.prasyarat === '-') {
      return { met: true, requiredText: null };
    }
    const prereqBaseName = course.prasyarat.replace(/\s*\(min\..*\)$/i, '').trim().toLowerCase();
    const passedLower = (student?.passedCourses || []).map((p) => p.toLowerCase());
    const hasPassed = passedLower.some((p) => p === prereqBaseName || prereqBaseName.includes(p));
    return {
      met: hasPassed,
      requiredText: course.prasyarat,
    };
  }

  /**
   * Engine: Validasi Prasyarat, SKS & Jadwal (termasuk irisan jam) sebelum menambah atau menukar kelas MK
   * Mengembalikan { valid: boolean, reasonType?: 'PRASYARAT' | 'SKS' | 'BENTROK' | 'DUPLIKAT', message: string }
   */
  validateCourseSelection(studentNim, course, classObj, options = {}) {
    const student = this.getActiveStudent(studentNim);
    if (!student) return { valid: false, reasonType: 'SYSTEM', message: 'Data mahasiswa tidak ditemukan.' };

    const { allowSameCourseSwap = false } = options;
    const selected = student.selectedClasses || [];
    const comparisonPool = allowSameCourseSwap
      ? selected.filter((item) => item.courseId !== course.id && item.kode !== course.kode)
      : selected;
    const currentSks = comparisonPool.reduce((sum, item) => sum + item.sks, 0);

    // 1. Cek Duplikat MK (dilewati saat mode tukar rombel kelas pada MK yang sama)
    if (!allowSameCourseSwap && selected.some((item) => item.courseId === course.id || item.kode === course.kode)) {
      return {
        valid: false,
        reasonType: 'DUPLIKAT',
        message: `Mata kuliah ${course.kode} - ${course.nama} sudah berada di daftar rencana studi Anda.`,
      };
    }

    // 2. Cek Prasyarat Lulus
    const prereqCheck = this.checkCoursePrerequisite(student, course);
    if (!prereqCheck.met) {
      return {
        valid: false,
        reasonType: 'PRASYARAT',
        message: `Prasyarat tidak terpenuhi: Anda belum lulus mata kuliah "${prereqCheck.requiredText}".`,
      };
    }

    // 3. Cek Batas Maksimum SKS
    if (currentSks + course.sks > student.sksMaks) {
      return {
        valid: false,
        reasonType: 'SKS',
        message: `Batas SKS terlampaui: Total menjadi ${currentSks + course.sks} SKS (Batas maksimal Anda: ${student.sksMaks} SKS).`,
      };
    }

    // 4. Cek Bentrok Jadwal (Hari sama dengan irisan rentang jam)
    const clash = comparisonPool.find((item) => this._isScheduleOverlap(item, classObj));
    if (clash) {
      return {
        valid: false,
        reasonType: 'BENTROK',
        message: `Bentrok jadwal ${classObj.hari} (${classObj.jam}) dengan ${clash.kode} - ${clash.nama} Kelas ${clash.kelas} (${clash.jam}).`,
      };
    }

    return { valid: true, message: 'Validasi Prasyarat, SKS & Jadwal Lolos.' };
  }

  /**
   * Tambah MK ke Daftar Pilihan (Checklist) sementara atau Antrean jika Penuh.
   * Kursi kelas resmi (terisi) dikunci saat klik Submit/Simpan Rencana Studi.
   */
  addCourseForStudent(studentNim, courseId, className) {
    const student = this.getActiveStudent(studentNim);
    if (!student) return { ok: false, message: 'Data mahasiswa tidak ditemukan.' };

    const editGuard = this.canStudentModifyKrs(student);
    if (!editGuard.allowed) {
      return { ok: false, locked: true, reasonType: editGuard.reasonType, message: editGuard.message };
    }

    const course = this.getCourseById(courseId);
    if (!course) return { ok: false, message: 'Mata kuliah tidak ditemukan.' };
    const cls = (course.kelasList || []).find((k) => k.nama === className);
    if (!cls) return { ok: false, message: 'Rombel kelas tidak ditemukan.' };

    const validation = this.validateCourseSelection(studentNim, course, cls);
    if (!validation.valid) {
      return { ok: false, locked: true, ...validation };
    }

    // Cek Kuota Tersedia? Jika penuh -> larang checklist langsung
    if (cls.terisi >= cls.kuota) {
      return {
        ok: false,
        quotaFull: true,
        message: `Kelas ${course.kode} (${cls.nama}) sudah penuh (${cls.terisi}/${cls.kuota}) dan tidak dapat diambil.`,
      };
    }

    // Masukkan ke Daftar Pilihan; pertahankan MENUNGGU_DPA/REVISI_DPA selagi belum disahkan Dospem
    const records = this.getStudentKrsRecords().map((s) => {
      if (s.nim === studentNim) {
        return {
          ...s,
          statusKrs:
            s.statusKrs === 'REVISI_DPA' || s.statusKrs === 'MENUNGGU_DPA'
              ? s.statusKrs
              : 'DRAFT',
          jalurPengesahan: s.statusKrs === 'KRS_SAH' ? null : s.jalurPengesahan,
          waktuSah: s.statusKrs === 'KRS_SAH' ? null : s.waktuSah,
          selectedClasses: [
            ...(s.selectedClasses || []),
            {
              courseId: course.id,
              kode: course.kode,
              nama: course.nama,
              sks: course.sks,
              semester: course.semester,
              kelas: cls.nama,
              hari: cls.hari,
              jam: cls.jam,
              ruang: cls.ruang,
              pjmk: cls.pjmk,
              prasyarat: course.prasyarat,
            },
          ],
          revisiCourses: (s.revisiCourses || []).filter((k) => k !== course.kode),
        };
      }
      return s;
    });

    this.saveData({ ...this.data, studentKrsRecords: records });
    return {
      ok: true,
      message: `${course.kode} - ${course.nama} (Kelas ${cls.nama}) berhasil dicentang ke Daftar Pilihan KRS.`,
    };
  }

  /**
   * Tukar Rombel Kelas Paralel dalam 1 Klik pada Checklist / KPRS (misal Kelas A -> Kelas B)
   */
  swapCourseClassForStudent(studentNim, courseId, newClassName) {
    const student = this.getActiveStudent(studentNim);
    if (!student) return { ok: false, message: 'Data mahasiswa tidak ditemukan.' };

    const editGuard = this.canStudentModifyKrs(student);
    if (!editGuard.allowed) {
      return { ok: false, locked: true, reasonType: editGuard.reasonType, message: editGuard.message };
    }

    const course = this.getCourseById(courseId);
    if (!course) return { ok: false, message: 'Mata kuliah tidak ditemukan.' };
    const cls = (course.kelasList || []).find((k) => k.nama === newClassName);
    if (!cls) return { ok: false, message: 'Rombel kelas tujuan tidak ditemukan.' };

    const validation = this.validateCourseSelection(studentNim, course, cls, {
      allowSameCourseSwap: true,
    });
    if (!validation.valid) {
      return { ok: false, locked: true, ...validation };
    }

    if (cls.terisi >= cls.kuota) {
      return {
        ok: false,
        quotaFull: true,
        message: `Kelas ${course.kode} (${cls.nama}) sudah penuh (${cls.terisi}/${cls.kuota}) sehingga tidak dapat diambil.`,
      };
    }

    const records = this.getStudentKrsRecords().map((s) => {
      if (s.nim === studentNim) {
        return {
          ...s,
          statusKrs:
            s.statusKrs === 'REVISI_DPA' || s.statusKrs === 'MENUNGGU_DPA'
              ? s.statusKrs
              : 'DRAFT',
          jalurPengesahan: s.statusKrs === 'KRS_SAH' ? null : s.jalurPengesahan,
          waktuSah: s.statusKrs === 'KRS_SAH' ? null : s.waktuSah,
          selectedClasses: (s.selectedClasses || []).map((item) =>
            item.courseId === course.id
              ? {
                  ...item,
                  kelas: cls.nama,
                  hari: cls.hari,
                  jam: cls.jam,
                  ruang: cls.ruang,
                  pjmk: cls.pjmk,
                }
              : item
          ),
          revisiCourses: (s.revisiCourses || []).filter((k) => k !== course.kode),
        };
      }
      return s;
    });

    this.saveData({ ...this.data, studentKrsRecords: records });
    return {
      ok: true,
      message: `${course.kode} - ${course.nama} dipindahkan ke Kelas ${cls.nama} (${cls.hari}, ${cls.jam}). Klik Submit untuk mengunci perubahan.`,
    };
  }

  /**
   * Drop / Batal Mata Kuliah dari Checklist Pilihan (berlaku selama belum divalidasi DPA atau pada masa KPRS)
   */
  dropCourseForStudent(studentNim, courseId) {
    const student = this.getActiveStudent(studentNim);
    if (!student) return false;

    const editGuard = this.canStudentModifyKrs(student);
    if (!editGuard.allowed) return false;

    const removed = (student.selectedClasses || []).find((item) => item.courseId === courseId);
    if (!removed) return false;

    const remaining = (student.selectedClasses || []).filter((item) => item.courseId !== courseId);
    const prevCommitted = student.committedClasses || [];
    const emptiedAll = remaining.length === 0;

    // Bila mahasiswa membatalkan hingga 0 MK, lepaskan kursi committedClasses yang sempat terkunci & kembalikan status ke DRAFT
    let courses = this.getCourses();
    if (emptiedAll && prevCommitted.length > 0) {
      const committedKeys = new Set(prevCommitted.map((c) => `${c.courseId}-${c.kelas}`));
      courses = courses.map((c) => ({
        ...c,
        kelasList: (c.kelasList || []).map((k) =>
          committedKeys.has(`${c.id}-${k.nama}`)
            ? { ...k, terisi: Math.max(0, k.terisi - 1) }
            : k
        ),
      }));
    }

    const records = this.getStudentKrsRecords().map((s) => {
      if (s.nim === studentNim) {
        return {
          ...s,
          selectedClasses: remaining,
          committedClasses: emptiedAll ? [] : s.committedClasses,
          revisiCourses: (s.revisiCourses || []).filter((k) => k !== removed.kode),
          statusKrs: emptiedAll
            ? 'DRAFT'
            : s.statusKrs === 'KRS_SAH'
            ? 'DRAFT'
            : s.statusKrs,
          jalurPengesahan: s.statusKrs === 'KRS_SAH' ? null : s.jalurPengesahan,
          waktuSah: s.statusKrs === 'KRS_SAH' ? null : s.waktuSah,
        };
      }
      return s;
    });

    this.saveData({ ...this.data, studentKrsRecords: records, courses });
    return removed;
  }

  /**
   * Daftar Antrean Kuota Kelas Penuh (Waiting List)
   */
  joinWaitingList(studentNim, courseId, className) {
    const periode = this.getPeriodeKRS();
    if (periode.status !== 'AKTIF') {
      return {
        ok: false,
        message:
          periode.status === 'BELUM_DIBUKA'
            ? `Masa KRS belum dibuka (dimulai ${periode.tanggalMulai}). Antrean kuota belum aktif.`
            : 'Masa KRS & KPRS telah berakhir. Pendaftaran antrean kelas ditutup.',
      };
    }

    const student = this.getActiveStudent(studentNim);
    const course = this.getCourseById(courseId);
    if (!student || !course) return { ok: false, message: 'Data tidak valid.' };

    if ((student.waitingList || []).some((w) => w.courseId === courseId && w.status === 'MENUNGGU_KUOTA')) {
      return { ok: false, message: `Anda sudah terdaftar dalam antrean untuk ${course.kode} - ${course.nama}.` };
    }

    const cls = (course.kelasList || []).find((k) => k.nama === className) || course.kelasList[0];
    const totalAntreanSaatIni = (course.kelasList || []).reduce((sum, k) => sum + k.antrean, 0);

    const newEntry = {
      id: `WL-${Date.now().toString().slice(-4)}`,
      courseId: course.id,
      kode: course.kode,
      nama: course.nama,
      sks: course.sks,
      kelasDiminta: cls?.nama || 'A',
      nomorAntrean: totalAntreanSaatIni + 1,
      waktuDaftar: new Date().toLocaleString('id-ID') + ' WIB',
      status: 'MENUNGGU_KUOTA',
    };

    const records = this.getStudentKrsRecords().map((s) =>
      s.nim === studentNim ? { ...s, waitingList: [...(s.waitingList || []), newEntry] } : s
    );

    const courses = this.getCourses().map((c) => {
      if (c.id === courseId) {
        return {
          ...c,
          kelasList: c.kelasList.map((k) =>
            k.nama === (cls?.nama || 'A') ? { ...k, antrean: k.antrean + 1 } : k
          ),
        };
      }
      return c;
    });

    this.saveData({ ...this.data, studentKrsRecords: records, courses });
    return {
      ok: true,
      entry: newEntry,
      message: `Berhasil masuk Antrean #${newEntry.nomorAntrean} untuk ${course.kode} - ${course.nama}.`,
    };
  }

  leaveWaitingList(studentNim, waitingId) {
    const student = this.getActiveStudent(studentNim);
    const target = (student?.waitingList || []).find((w) => w.id === waitingId);
    if (!target) return false;

    const records = this.getStudentKrsRecords().map((s) =>
      s.nim === studentNim
        ? { ...s, waitingList: (s.waitingList || []).filter((w) => w.id !== waitingId) }
        : s
    );

    const courses = this.getCourses().map((c) => {
      if (c.id === target.courseId && target.status === 'MENUNGGU_KUOTA') {
        return {
          ...c,
          kelasList: c.kelasList.map((k) =>
            k.nama === target.kelasDiminta ? { ...k, antrean: Math.max(0, k.antrean - 1) } : k
          ),
        };
      }
      return c;
    });

    this.saveData({ ...this.data, studentKrsRecords: records, courses });
    return true;
  }

  /**
   * Evaluasi Catatan Perwalian DPA (Wajib Perwalian):
   * Seluruh pengajuan KRS/KPRS mahasiswa wajib divalidasi oleh Dosen Wali (DPA),
   * disertai sorotan otomatis kondisi akademik (IPK < 3.00, SKS > 21, MK lintas semester, atau revisi).
   */
  evaluateDpaReviewNotes(student) {
    if (!student) return { requiresDpa: true, reasons: ['Data tidak ditemukan'], totalSks: 0 };
    const reasons = [];
    const totalSks = (student.selectedClasses || []).reduce((sum, item) => sum + item.sks, 0);

    if (student.ipk < 3.0) {
      reasons.push(`IPK (${student.ipk.toFixed(2)}) di bawah 3.00 — perlu pendampingan rencana studi`);
    }
    if (totalSks > 21) {
      reasons.push(`Pengambilan beban tinggi (${totalSks} SKS > 21 SKS)`);
    }
    const crossSem = (student.selectedClasses || []).some((m) => m.semester !== student.semester);
    if (crossSem) {
      reasons.push(`Mengambil mata kuliah lintas semester (di luar Semester ${student.semester})`);
    }
    if (student.catatanRevisi && student.revisiCourses?.length > 0) {
      reasons.push('Perlu konfirmasi perbaikan catatan revisi oleh DPA');
    }

    return {
      requiresDpa: true,
      reasons,
      totalSks,
    };
  }

  /**
   * Task: Pengajuan Rencana Studi (KRS)
   * Mengunci kuota kursi kelas untuk seluruh MK terpilih saat disubmit, lalu meneruskan pengajuan ke Wajib Perwalian & Validasi DPA.
   */
  submitStudentKrs(studentNim, options = {}) {
    const student = this.getActiveStudent(studentNim);
    if (!student || (student.selectedClasses || []).length === 0) {
      return { ok: false, message: 'Pilih minimal 1 mata kuliah ke Daftar Pilihan sebelum submit KRS.' };
    }

    const editGuard = this.canStudentModifyKrs(student);
    if (!editGuard.allowed) {
      return { ok: false, message: editGuard.message };
    }

    const prevCommitted = student.committedClasses !== undefined ? student.committedClasses : (student.statusKrs === 'DRAFT' ? [] : student.selectedClasses);
    const prevKeySet = new Set(prevCommitted.map((c) => `${c.courseId}-${c.kelas}`));
    const nextKeySet = new Set(student.selectedClasses.map((c) => `${c.courseId}-${c.kelas}`));

    // Re-check ketersediaan kuota untuk kelas baru yang akan dikunci saat submit
    for (const sel of student.selectedClasses) {
      const key = `${sel.courseId}-${sel.kelas}`;
      if (!prevKeySet.has(key)) {
        const courseObj = this.getCourseById(sel.courseId);
        const clsObj = (courseObj?.kelasList || []).find((k) => k.nama === sel.kelas);
        if (clsObj && clsObj.terisi >= clsObj.kuota) {
          return {
            ok: false,
            message: `Kuota ${sel.kode} Kelas ${sel.kelas} baru saja terisi penuh sebelum Anda submit. Silakan ubah pilihan atau daftar antrean kuota.`,
          };
        }
      }
    }

    // Rekonsiliasi kuota kursi kelas (+1 untuk pilihan baru yang disubmit, -1 untuk kelas lama yang dibatalkan)
    const courses = this.getCourses().map((c) => ({
      ...c,
      kelasList: (c.kelasList || []).map((k) => {
        const key = `${c.id}-${k.nama}`;
        let delta = 0;
        if (nextKeySet.has(key) && !prevKeySet.has(key)) delta += 1;
        if (!nextKeySet.has(key) && prevKeySet.has(key)) delta -= 1;
        return delta === 0 ? k : { ...k, terisi: Math.max(0, k.terisi + delta) };
      }),
    }));

    const periode = this.getPeriodeKRS();
    if (periode.status === 'BELUM_DIBUKA') {
      return {
        ok: false,
        message: `Masa pengisian KRS & KPRS belum dibuka (dimulai ${periode.tanggalMulai}).`,
      };
    }
    if (periode.status !== 'AKTIF') {
      return {
        ok: false,
        message:
          'Masa pengisian KRS & KPRS telah berakhir. Anda tidak dapat mensubmit ke Dosen Wali; ajukan validasi ke Kaprodi.',
      };
    }

    const evalResult = this.evaluateDpaReviewNotes(student);
    const nowStr = new Date().toLocaleString('id-ID') + ' WIB';

    const records = this.getStudentKrsRecords().map((s) => {
      if (s.nim === studentNim) {
        return {
          ...s,
          statusKrs: 'MENUNGGU_DPA',
          committedClasses: [...student.selectedClasses],
          jalurPengesahan: null,
          waktuPengajuan: nowStr,
          waktuSah: null,
          alasanBimbingan:
            options.consultationNote ||
            evalResult.reasons.join('; ') ||
            'Pengajuan perwalian & validasi rencana studi kepada DPA',
          catatanRevisi: '',
          revisiCourses: [],
        };
      }
      return s;
    });

    this.saveData({ ...this.data, studentKrsRecords: records, courses });
    return {
      ok: true,
      autoApproved: false,
      requiresDpa: true,
      reasons: evalResult.reasons,
      message:
        'KRS berhasil disubmit! Silakan lakukan perwalian agar divalidasi oleh Dosen Pembimbing Akademik sebelum masa KRS & KPRS berakhir.',
    };
  }

  // =========================================================================
  // 5. AKSI DOSEN DPA (Berlaku Hanya Selama Masa KRS & KPRS Aktif)
  // =========================================================================
  dpaApproveKrs(studentIdOrNim) {
    const periode = this.getPeriodeKRS();
    if (periode.status === 'BELUM_DIBUKA') {
      return {
        ok: false,
        message: `Masa KRS belum dibuka (dimulai ${periode.tanggalMulai}). Validasi baru dapat dilakukan saat periode aktif.`,
      };
    }
    if (periode.status !== 'AKTIF') {
      return {
        ok: false,
        message:
          'Masa KRS & KPRS telah berakhir. Dosen Wali tidak dapat lagi memvalidasi KRS; hak validasi diambil alih oleh Kaprodi.',
      };
    }

    const nowStr = new Date().toLocaleString('id-ID') + ' WIB';
    let targetStudent = null;
    const records = this.getStudentKrsRecords().map((s) => {
      if (s.id === studentIdOrNim || s.nim === studentIdOrNim) {
        targetStudent = s;
        return {
          ...s,
          statusKrs: 'KRS_SAH',
          jalurPengesahan: 'Pengesahan KRS oleh Dosen Wali',
          waktuSah: nowStr,
          catatanRevisi: '',
          revisiCourses: [],
          krsNumber: s.krsNumber || `KRS/2026-GENAP/IF/${s.nim.slice(-4)}`,
        };
      }
      return s;
    });

    this.saveData({ ...this.data, studentKrsRecords: records });
    return { ok: true, student: targetStudent };
  }

  dpaRequestRevision(studentIdOrNim, catatanRevisi, revisiCourses = []) {
    const periode = this.getPeriodeKRS();
    if (periode.status === 'BELUM_DIBUKA') {
      return {
        ok: false,
        message: `Masa KRS belum dibuka (dimulai ${periode.tanggalMulai}).`,
      };
    }
    if (periode.status !== 'AKTIF') {
      return {
        ok: false,
        message:
          'Masa KRS & KPRS telah berakhir. Dosen Wali tidak dapat lagi memproses revisi KRS; hak validasi diambil alih oleh Kaprodi.',
      };
    }

    let targetStudent = null;
    const records = this.getStudentKrsRecords().map((s) => {
      if (s.id === studentIdOrNim || s.nim === studentIdOrNim) {
        targetStudent = s;
        return {
          ...s,
          statusKrs: 'REVISI_DPA',
          jalurPengesahan: null,
          catatanRevisi: catatanRevisi.trim(),
          revisiCourses,
        };
      }
      return s;
    });

    this.saveData({ ...this.data, studentKrsRecords: records });
    return { ok: true, student: targetStudent };
  }

  /**
   * Mahasiswa: Meminta validasi ke Kaprodi setelah masa KRS & KPRS berakhir
   * karena Dosen Wali sudah tidak berwenang memvalidasi pasca-KPRS.
   */
  requestKaprodiValidation(
    studentIdOrNim,
    reason = 'Permohonan validasi susulan oleh mahasiswa setelah masa KRS & KPRS berakhir'
  ) {
    const nowStr = new Date().toLocaleString('id-ID') + ' WIB';
    let targetStudent = null;
    const records = this.getStudentKrsRecords().map((s) => {
      if (s.id === studentIdOrNim || s.nim === studentIdOrNim) {
        targetStudent = s;
        return {
          ...s,
          statusKrs: 'ESKALASI_KAPRODI',
          committedClasses:
            s.committedClasses && s.committedClasses.length > 0
              ? s.committedClasses
              : [...(s.selectedClasses || [])],
          waktuPengajuan: s.waktuPengajuan || nowStr,
          alasanEscalation: reason,
        };
      }
      return s;
    });
    this.saveData({ ...this.data, studentKrsRecords: records });
    return targetStudent;
  }

  // =========================================================================
  // 6. AKSI OTORISASI KAPRODI (KELAS BARU & PENGESAHAN PASCA-KPRS)
  // =========================================================================
  getWaitingListProposals() {
    const courses = this.getCourses();
    const proposals = [];

    courses.forEach((c) => {
      if ((c.statusPenawaran || 'DITAWARKAN') !== 'DITAWARKAN') return;
      const totalAntrean = (c.kelasList || []).reduce((sum, k) => sum + k.antrean, 0);
      if (totalAntrean > 0) {
        const nextLetter = String.fromCharCode(65 + c.kelasList.length);
        const ambangBatas = c.minAntreanBaru || 20;
        const lecturers = this.getLecturers();
        const rooms = this.getClassrooms();

        proposals.push({
          id: `PROP-${c.id}`,
          courseId: c.id,
          kodeMK: c.kode,
          namaMK: c.nama,
          sks: c.sks,
          semester: c.semester,
          kelasAsal: c.kelasList.map((k) => `${k.nama} (${k.terisi}/${k.kuota}${k.terisi >= k.kuota ? ' Penuh' : ''})`),
          jumlahAntrean: totalAntrean,
          ambangBatas,
          statusCukup: totalAntrean >= ambangBatas,
          usulanKelas: `Kelas ${nextLetter}`,
          classLetter: nextLetter,
          kapasitasBaru: c.kelasList[0]?.kuota || 40,
          dosenKandidat: c.kelasList[0]?.pjmk || lecturers[0]?.nama || 'Dr. Ir. Budi Santoso, M.Kom',
          ruangKandidat: c.kelasList[0]?.ruang || rooms[0]?.nama || 'Gedung Kuliah Bersama R.303',
          hariKandidat: 'Kamis (10:30 - 13:00)',
        });
      }
    });

    return proposals.sort((a, b) => b.jumlahAntrean - a.jumlahAntrean);
  }

  /**
   * Kaprodi Sahkan Pembukaan Kelas Baru + Engine Auto-Enroll Mahasiswa Antrean
   */
  approveNewClassProposal(courseId, config = {}) {
    const course = this.getCourseById(courseId);
    if (!course) return null;

    const totalAntrean = (course.kelasList || []).reduce((sum, k) => sum + k.antrean, 0);
    const nextLetter = String.fromCharCode(65 + course.kelasList.length);
    const kapasitasBaru = parseInt(config.kapasitasBaru, 10) || course.kelasList[0]?.kuota || 40;
    const pjmk = config.dosenKandidat || course.kelasList[0]?.pjmk || 'Dr. Ir. Budi Santoso, M.Kom';
    const ruang = config.ruangKandidat || course.kelasList[0]?.ruang || 'Gedung Kuliah Bersama R.303';

    // 1. Update courses & siapkan kelas baru
    const newClassObj = {
      nama: nextLetter,
      kuota: kapasitasBaru,
      terisi: Math.min(kapasitasBaru, totalAntrean),
      antrean: 0,
      pjmk,
      hari: config.hari || 'Kamis',
      jam: config.jam || '10:30 - 13:00',
      ruang,
      enrolledStudents: [],
    };

    // 2. Engine: Pendaftaran Otomatis Mahasiswa Antrean dengan validasi prasyarat/SKS/jadwal -> arahkan ke pengajuan/validasi DPA
    let conflictSkippedCount = 0;
    const nowStr = new Date().toLocaleString('id-ID') + ' WIB';

    const records = this.getStudentKrsRecords().map((s) => {
      const hasWaiting = (s.waitingList || []).some(
        (w) => w.courseId === courseId && w.status === 'MENUNGGU_KUOTA'
      );
      if (!hasWaiting) return s;

      const prereqCheck = this.checkCoursePrerequisite(s, course);
      const existingSelected = s.selectedClasses || [];
      const alreadyTaken = existingSelected.some(
        (m) => m.courseId === courseId || m.kode === course.kode
      );
      const currentSks = existingSelected.reduce((sum, item) => sum + item.sks, 0);
      const overSks = !alreadyTaken && currentSks + course.sks > s.sksMaks;
      const clashItem = existingSelected.find(
        (item) => item.courseId !== courseId && this._isScheduleOverlap(item, newClassObj)
      );

      let conflictNote = '';
      if (!prereqCheck.met) {
        conflictNote = `Prasyarat "${prereqCheck.requiredText}" belum terpenuhi`;
      } else if (overSks) {
        conflictNote = `Melebihi batas maksimal ${s.sksMaks} SKS`;
      } else if (clashItem) {
        conflictNote = `Bentrok jadwal ${newClassObj.hari} (${newClassObj.jam}) dengan ${clashItem.kode} Kelas ${clashItem.kelas}`;
      }

      if (conflictNote) {
        conflictSkippedCount += 1;
        return {
          ...s,
          waitingList: (s.waitingList || []).map((w) =>
            w.courseId === courseId && w.status === 'MENUNGGU_KUOTA'
              ? { ...w, status: 'BENTROK_JADWAL_SKS', assignedClass: nextLetter, conflictNote }
              : w
          ),
        };
      }

      const updatedWaiting = (s.waitingList || []).map((w) =>
        w.courseId === courseId && w.status === 'MENUNGGU_KUOTA'
          ? { ...w, status: 'TERDAFTAR_OTOMATIS', assignedClass: nextLetter }
          : w
      );

      const autoItem = {
        courseId: course.id,
        kode: course.kode,
        nama: course.nama,
        sks: course.sks,
        semester: course.semester,
        kelas: nextLetter,
        hari: newClassObj.hari,
        jam: newClassObj.jam,
        ruang: newClassObj.ruang,
        pjmk: newClassObj.pjmk,
        prasyarat: course.prasyarat,
      };

      const updatedSelected = alreadyTaken ? existingSelected : [...existingSelected, autoItem];
      const prevCommitted = s.committedClasses || [];
      const alreadyInCommitted = prevCommitted.some((m) => m.courseId === courseId);
      const updatedCommitted = alreadyInCommitted ? prevCommitted : [...prevCommitted, autoItem];

      // Jika mahasiswa sebelumnya berstatus KRS_SAH, tambahan MK baru mewajibkan validasi ulang DPA (Wajib Perwalian)
      const needsRevalidation = s.statusKrs === 'KRS_SAH';
      const nextStatus = needsRevalidation ? 'MENUNGGU_DPA' : s.statusKrs;
      const autoNote = `Terdaftar otomatis dari antrean ke ${course.kode} Kelas ${nextLetter}`;

      return {
        ...s,
        waitingList: updatedWaiting,
        selectedClasses: updatedSelected,
        committedClasses: updatedCommitted,
        statusKrs: nextStatus,
        jalurPengesahan: needsRevalidation ? null : s.jalurPengesahan,
        waktuSah: needsRevalidation ? null : s.waktuSah,
        waktuPengajuan:
          needsRevalidation || s.statusKrs === 'MENUNGGU_DPA' ? nowStr : s.waktuPengajuan,
        alasanBimbingan:
          needsRevalidation || s.statusKrs === 'MENUNGGU_DPA'
            ? s.alasanBimbingan
              ? `${s.alasanBimbingan}; ${autoNote}`
              : autoNote
            : s.alasanBimbingan,
      };
    });

    newClassObj.terisi = Math.max(0, newClassObj.terisi - conflictSkippedCount);

    const courses = this.getCourses().map((c) => {
      if (c.id === courseId) {
        return {
          ...c,
          kelasList: [
            ...c.kelasList.map((k) => ({ ...k, antrean: 0 })),
            newClassObj,
          ],
        };
      }
      return c;
    });

    // 3. Audit Trail Kaprodi
    const histEntry = {
      id: `HIST-CLS-${Date.now().toString().slice(-4)}`,
      tipe: 'Pembukaan Kelas Baru',
      judul: `${course.nama} (Kelas ${nextLetter})`,
      kode: course.kode,
      pic: `${pjmk} • ${ruang}`,
      volume: `${totalAntrean} Mahasiswa Antrean Terdaftar Otomatis`,
      waktu: nowStr,
      status: 'Disahkan & Ter-Enroll',
    };

    const auditHistory = [histEntry, ...(this.data.auditHistory || [])];
    this.saveData({ ...this.data, courses, studentKrsRecords: records, auditHistory });
    return { newClassObj, totalAntrean, histEntry };
  }

  /**
   * Kaprodi: Pengesahan Langsung oleh Kaprodi (Ambil Alih Hak Validasi Pasca-KPRS) -> Penerbitan Dokumen KRS Sah
   */
  approveBypassKrs(studentIdOrNim, catatanKaprodi = '') {
    const nowStr = new Date().toLocaleString('id-ID') + ' WIB';
    let targetStudent = null;

    const records = this.getStudentKrsRecords().map((s) => {
      if (s.id === studentIdOrNim || s.nim === studentIdOrNim) {
        targetStudent = s;
        return {
          ...s,
          statusKrs: 'KRS_SAH',
          jalurPengesahan: 'Pengesahan Langsung oleh Kaprodi (Pasca-KPRS)',
          waktuSah: nowStr,
          krsNumber: s.krsNumber || `KRS/2026-GENAP/IF/${s.nim.slice(-4)}`,
        };
      }
      return s;
    });

    if (!targetStudent) return null;
    const totalSks = (targetStudent.selectedClasses || []).reduce((sum, m) => sum + m.sks, 0);

    const histEntry = {
      id: `HIST-BYP-${Date.now().toString().slice(-4)}`,
      tipe: 'Pengesahan Pasca-KPRS',
      judul: `${targetStudent.nama} (${targetStudent.nim})`,
      kode: `${totalSks} SKS`,
      pic: `DPA: ${targetStudent.dpa}`,
      volume:
        catatanKaprodi ||
        'Pengesahan langsung oleh Kaprodi (hak validasi diambil alih setelah masa KRS & KPRS berakhir)',
      waktu: nowStr,
      status: 'Dokumen Sah Diterbitkan',
    };

    const auditHistory = [histEntry, ...(this.data.auditHistory || [])];
    this.saveData({ ...this.data, studentKrsRecords: records, auditHistory });
    return { targetStudent, histEntry };
  }

  getAuditHistory() {
    return this.data.auditHistory || [];
  }

  getKaprodiSummaryMetrics() {
    const courses = this.getCourses();
    const records = this.getStudentKrsRecords();
    let totalMK = courses.length;
    let totalRombel = 0;
    let totalKapasitas = 0;
    let totalTerisi = 0;
    let totalAntrean = 0;

    courses.forEach((c) => {
      (c.kelasList || []).forEach((k) => {
        totalRombel += 1;
        totalKapasitas += k.kuota;
        totalTerisi += k.terisi;
        totalAntrean += k.antrean;
      });
    });

    const keterisianPersen = totalKapasitas > 0 ? Math.round((totalTerisi / totalKapasitas) * 100) : 0;
    const proposalsReady = this.getWaitingListProposals().filter((p) => p.statusCukup).length;
    const escalatedCount = records.filter((s) => s.statusKrs === 'ESKALASI_KAPRODI').length;
    const sahCount = records.filter((s) => s.statusKrs === 'KRS_SAH').length;
    const dpaApprovedCount = records.filter(
      (s) => s.statusKrs === 'KRS_SAH' && !s.jalurPengesahan?.includes('Kaprodi')
    ).length;
    const waitingDpaCount = records.filter(
      (s) => s.statusKrs === 'MENUNGGU_DPA' || s.statusKrs === 'REVISI_DPA'
    ).length;

    return {
      totalMK,
      totalRombel,
      totalKapasitas,
      totalTerisi,
      totalAntrean,
      keterisianPersen,
      proposalsReady,
      escalatedCount,
      sahCount,
      dpaApprovedCount,
      waitingDpaCount,
      totalDosen: this.getLecturers().length,
    };
  }
}

export const siakadStore = new SiakadAcademicStore();
