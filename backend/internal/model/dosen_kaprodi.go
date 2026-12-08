package model

// DosenStudentRecord adalah profil lengkap mahasiswa bimbingan untuk panel Evaluasi & Monitoring DPA
type DosenStudentRecord struct {
	Student
	Items        []KRSItemDetail     `json:"items"`
	WaitingLists []WaitingListDetail `json:"waiting_lists"`
	IPSHistory   []IPSHistoryEntry   `json:"ips_history"`
	TotalSKS     int                 `json:"total_sks"`
	EvalNotes    []string            `json:"eval_notes"`
	BookedSlot   string              `json:"booked_slot,omitempty"`
}

// RevisionRequest adalah payload DPA saat meminta revisi KRS mahasiswa
type RevisionRequest struct {
	CatatanRevisi string   `json:"catatan_revisi"`
	RevisiCourses []string `json:"revisi_courses"`
}

// KPRSPermissionDecisionRequest adalah payload DPA saat mengizinkan atau menolak permohonan KPRS mahasiswa
type KPRSPermissionDecisionRequest struct {
	Approved bool   `json:"approved"`
	Catatan  string `json:"catatan"`
}

// UpdatePeriodRequest adalah payload Kaprodi untuk mengatur periode & fase KRS/KPRS
type UpdatePeriodRequest struct {
	TahunAkademik     string `json:"tahun_akademik"`
	Semester          string `json:"semester"`
	Status            string `json:"status"` // BELUM_DIBUKA, AKTIF, DITUTUP
	Fase              string `json:"fase"`   // PRA_KRS, KRS, KPRS, DITUTUP
	TanggalMulai      string `json:"tanggal_mulai"`
	TanggalSelesaiKRS string `json:"tanggal_selesai_krs"`
	TanggalMulaiKPRS  string `json:"tanggal_mulai_kprs"`
	TanggalSelesai    string `json:"tanggal_selesai"`
	Catatan           string `json:"catatan"`
}

// RombelConfigInput mendefinisikan konfigurasi rombel saat Kaprodi membuat mata kuliah baru
type RombelConfigInput struct {
	NamaKelas  string `json:"nama_kelas"`
	Kuota      int    `json:"kuota"`
	Hari       string `json:"hari"`
	JamMulai   string `json:"jam_mulai"`
	JamSelesai string `json:"jam_selesai"`
	RuangID    *int   `json:"ruang_id"`
	PJMKID     *int   `json:"pjmk_id"`
}

// CreateCourseRequest adalah payload Kaprodi untuk menambah mata kuliah baru
type CreateCourseRequest struct {
	Kode            string              `json:"kode"`
	Nama            string              `json:"nama"`
	SKS             int                 `json:"sks"`
	SKSTeori        int                 `json:"sks_teori"`
	SKSPraktikum    int                 `json:"sks_praktikum"`
	Semester        int                 `json:"semester"`
	Sifat           string              `json:"sifat"`
	Kurikulum       string              `json:"kurikulum"`
	Prasyarat       string              `json:"prasyarat"`
	Deskripsi       string              `json:"deskripsi"`
	MinAntreanBaru  int                 `json:"min_antrean_baru"`
	StatusPenawaran string              `json:"status_penawaran"`
	JumlahKelas     int                 `json:"jumlah_kelas"`
	KuotaPerKelas   int                 `json:"kuota_per_kelas"`
	Hari            string              `json:"hari"`
	JamMulai        string              `json:"jam_mulai"`
	JamSelesai      string              `json:"jam_selesai"`
	RuangID         *int                `json:"ruang_id"`
	PJMKID          *int                `json:"pjmk_id"`
	RombelConfigs   []RombelConfigInput `json:"rombel_configs"`
}

// UpdateCourseRequest adalah payload Kaprodi untuk memperbarui mata kuliah atau status penawarannya
type UpdateCourseRequest struct {
	Nama            *string `json:"nama"`
	SKS             *int    `json:"sks"`
	SKSTeori        *int    `json:"sks_teori"`
	SKSPraktikum    *int    `json:"sks_praktikum"`
	Semester        *int    `json:"semester"`
	Sifat           *string `json:"sifat"`
	Prasyarat       *string `json:"prasyarat"`
	Deskripsi       *string `json:"deskripsi"`
	MinAntreanBaru  *int    `json:"min_antrean_baru"`
	StatusPenawaran *string `json:"status_penawaran"`
}

// CreateClassRequest adalah payload Kaprodi untuk membuka rombel tambahan pada mata kuliah
type CreateClassRequest struct {
	NamaKelas  string `json:"nama_kelas"`
	Kuota      int    `json:"kuota"`
	Hari       string `json:"hari"`
	JamMulai   string `json:"jam_mulai"`
	JamSelesai string `json:"jam_selesai"`
	RuangID    *int   `json:"ruang_id"`
	PJMKID     *int   `json:"pjmk_id"`
}

// UpdateClassPlottingRequest adalah payload Kaprodi untuk mengatur kuota, jadwal, ruang, dan dosen PJMK kelas
type UpdateClassPlottingRequest struct {
	Kuota      *int    `json:"kuota"`
	Hari       *string `json:"hari"`
	JamMulai   *string `json:"jam_mulai"`
	JamSelesai *string `json:"jam_selesai"`
	RuangID    *int    `json:"ruang_id"`
	PJMKID     *int    `json:"pjmk_id"`
}

// ApproveNewClassRequest adalah payload Kaprodi saat mengesahkan pembukaan kelas baru dari antrean waiting list
type ApproveNewClassRequest struct {
	PJMKID        int    `json:"pjmk_id"`
	RuangID       int    `json:"ruang_id"`
	Hari          string `json:"hari"`
	JamMulai      string `json:"jam_mulai"`
	JamSelesai    string `json:"jam_selesai"`
	KapasitasBaru int    `json:"kapasitas_baru"`
}

// RejectNewClassRequest adalah payload Kaprodi saat menolak pembukaan kelas baru dari antrean waiting list
type RejectNewClassRequest struct {
	AlasanPenolakan string `json:"alasan_penolakan"`
}

// ApproveBypassRequest adalah payload Kaprodi saat melakukan pengesahan langsung pasca-KPRS
type ApproveBypassRequest struct {
	CatatanKaprodi string `json:"catatan_kaprodi"`
}

// CriticalClassItem merepresentasikan kelas dengan keterisian >= 80% atau memiliki antrean
type CriticalClassItem struct {
	CourseID   int    `json:"course_id"`
	ClassID    int    `json:"class_id"`
	Kode       string `json:"kode"`
	Nama       string `json:"nama"`
	SKS        int    `json:"sks"`
	Kelas      string `json:"kelas"`
	Kuota      int    `json:"kuota"`
	Terisi     int    `json:"terisi"`
	Antrean    int    `json:"antrean"`
	Percentage int    `json:"percentage"`
	PJMK       string `json:"pjmk"`
	Ruang      string `json:"ruang"`
}

// WaitingStudentItem adalah info mahasiswa yang sedang antre pada mata kuliah tertentu
type WaitingStudentItem struct {
	StudentID    int    `json:"student_id"`
	NIM          string `json:"nim"`
	Nama         string `json:"nama"`
	IPK          string `json:"ipk"`
	KelasDiminta string `json:"kelas_diminta"`
	NomorAntrean int    `json:"nomor_antrean"`
	WaktuDaftar  string `json:"waktu_daftar"`
}

// WaitingListProposal adalah usulan pembukaan kelas baru dari antrean mahasiswa
type WaitingListProposal struct {
	ID              string               `json:"id"`
	CourseID        int                  `json:"course_id"`
	KodeMK          string               `json:"kode_mk"`
	NamaMK          string               `json:"nama_mk"`
	SKS             int                  `json:"sks"`
	Semester        int                  `json:"semester"`
	KelasAsal       []string             `json:"kelas_asal"`
	JumlahAntrean   int                  `json:"jumlah_antrean"`
	AmbangBatas     int                  `json:"ambang_batas"`
	StatusCukup     bool                 `json:"status_cukup"`
	UsulanKelas     string               `json:"usulan_kelas"`
	ClassLetter      string               `json:"class_letter"`
	KapasitasBaru    int                  `json:"kapasitas_baru"`
	MaxKapasitasBaru int                  `json:"max_kapasitas_baru"`
	DefaultPJMKID    *int                 `json:"default_pjmk_id,omitempty"`
	DefaultPJMK     string               `json:"default_pjmk"`
	DefaultRuangID  *int                 `json:"default_ruang_id,omitempty"`
	DefaultRuang    string               `json:"default_ruang"`
	WaitingStudents []WaitingStudentItem `json:"waiting_students"`
}

// AuditLogItem adalah entri riwayat otorisasi Kaprodi
type AuditLogItem struct {
	ID     int    `json:"id"`
	Tipe   string `json:"tipe"`
	Judul  string `json:"judul"`
	Kode   string `json:"kode"`
	PIC    string `json:"pic"`
	Volume string `json:"volume"`
	Waktu  string `json:"waktu"`
	Status string `json:"status"`
}

// KaprodiSummaryMetrics merepresentasikan ringkasan metrik dashboard Kaprodi
type KaprodiSummaryMetrics struct {
	TotalMK            int `json:"total_mk"`
	TotalRombel        int `json:"total_rombel"`
	TotalKapasitas     int `json:"total_kapasitas"`
	TotalTerisi        int `json:"total_terisi"`
	TotalAntrean       int `json:"total_antrean"`
	KeterisianPersen   int `json:"keterisian_persen"`
	ProposalsReady     int `json:"proposals_ready"`
	EscalatedCount     int `json:"escalated_count"`
	SahCount           int `json:"sah_count"`
	DPAApprovedCount   int `json:"dpa_approved_count"`
	WaitingDPACount    int `json:"waiting_dpa_count"`
	TotalMahasiswa     int `json:"total_mahasiswa"`
	TotalDosen         int `json:"total_dosen"`
}

// KaprodiDashboardResponse adalah respon gabungan halaman Dashboard Kaprodi
type KaprodiDashboardResponse struct {
	Periode           *AcademicPeriod        `json:"periode"`
	Summary           KaprodiSummaryMetrics  `json:"summary"`
	CriticalClasses   []CriticalClassItem    `json:"critical_classes"`
	Proposals         []WaitingListProposal  `json:"proposals"`
	EscalatedStudents []DosenStudentRecord   `json:"escalated_students"`
	AuditHistory      []AuditLogItem         `json:"audit_history"`
}

// AutoPlotRequest adalah payload Kaprodi untuk menjalankan penjadwalan otomatis anti-bentrok
type AutoPlotRequest struct {
	Mode string `json:"mode"` // "CONFLICTS_AND_UNASSIGNED" | "REBALANCE_ALL"
}

// AutoPlotUpdate menyimpan hasil penetapan dosen, ruang, dan slot waktu untuk satu rombel
type AutoPlotUpdate struct {
	ClassID    int
	PJMKID     int
	RuangID    int
	Hari       string
	JamMulai   string
	JamSelesai string
}

// AutoPlotResponse mengembalikan ringkasan hasil algoritma Auto-Plotting
type AutoPlotResponse struct {
	UpdatedCount      int    `json:"updated_count"`
	TotalEvaluated    int    `json:"total_evaluated"`
	ConflictRemaining int    `json:"conflict_remaining"`
	Message           string `json:"message"`
}
