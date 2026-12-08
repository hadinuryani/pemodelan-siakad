package model

// AcademicPeriod merepresentasikan periode semester akademik aktif
type AcademicPeriod struct {
	ID                int    `json:"id"`
	TahunAkademik     string `json:"tahun_akademik"`
	Semester          string `json:"semester"`
	Status            string `json:"status"` // BELUM_DIBUKA, AKTIF, DITUTUP
	Fase              string `json:"fase"`   // PRA_KRS, KRS, KPRS, DITUTUP
	TanggalMulai      string `json:"tanggal_mulai"`
	TanggalSelesaiKRS string `json:"tanggal_selesai_krs"`
	TanggalMulaiKPRS  string `json:"tanggal_mulai_kprs"`
	TanggalSelesai    string `json:"tanggal_selesai"`
	IsActive          bool   `json:"is_active"`
	Catatan           string `json:"catatan"`
	SisaHari          int    `json:"sisa_hari"`
}

// StudentBrief merepresentasikan ringkasan mahasiswa yang terdaftar di rombel kelas
type StudentBrief struct {
	NIM  string `json:"nim"`
	Nama string `json:"nama"`
}

// ClassOffering merepresentasikan kelas/rombel yang dibuka pada mata kuliah
type ClassOffering struct {
	ID               int            `json:"id"`
	CourseID         int            `json:"course_id"`
	NamaKelas        string         `json:"nama_kelas"` // A, B, C, ...
	Kuota            int            `json:"kuota"`
	Terisi           int            `json:"terisi"`
	SisaKuota        int            `json:"sisa_kuota"`
	Antrean          int            `json:"antrean"`
	Hari             string         `json:"hari"`
	JamMulai         string         `json:"jam_mulai"`
	JamSelesai       string         `json:"jam_selesai"`
	Jam              string         `json:"jam"`
	RuangID          *int           `json:"ruang_id,omitempty"`
	NamaRuang        string         `json:"nama_ruang"`
	PJMKID           *int           `json:"pjmk_id,omitempty"`
	NamaPJMK         string         `json:"nama_pjmk"`
	EnrolledStudents []StudentBrief `json:"enrolled_students,omitempty"`
}

// CourseOffering merepresentasikan mata kuliah yang ditawarkan beserta rombel kelasnya
type CourseOffering struct {
	ID              int             `json:"id"`
	Kode            string          `json:"kode"`
	Nama            string          `json:"nama"`
	SKS             int             `json:"sks"`
	SKSTeori        int             `json:"sks_teori"`
	SKSPraktikum    int             `json:"sks_praktikum"`
	Semester        int             `json:"semester"`
	Sifat           string          `json:"sifat"`
	Kurikulum       string          `json:"kurikulum"`
	Prasyarat       string          `json:"prasyarat"`
	Deskripsi       string          `json:"deskripsi"`
	MinAntreanBaru  int             `json:"min_antrean_baru"`
	StatusPenawaran string          `json:"status_penawaran"`
	TotalAntrean    int             `json:"total_antrean"`
	Classes         []ClassOffering `json:"classes"`
}

// KRSItemDetail merepresentasikan mata kuliah & kelas yang ada di KRS mahasiswa
type KRSItemDetail struct {
	ID         int    `json:"id"` // ID krs_items
	CourseID   int    `json:"course_id"`
	KodeMK     string `json:"kode_mk"`
	NamaMK     string `json:"nama_mk"`
	SKS        int    `json:"sks"`
	Semester   int    `json:"semester"`
	Prasyarat  string `json:"prasyarat"`
	ClassID    int    `json:"class_id"`
	NamaKelas  string `json:"nama_kelas"`
	Hari       string `json:"hari"`
	JamMulai   string `json:"jam_mulai"`
	JamSelesai string `json:"jam_selesai"`
	Jam        string `json:"jam"`
	NamaRuang  string `json:"nama_ruang"`
	NamaDosen  string `json:"nama_dosen"`
	Status     string `json:"status"` // DRAFT atau COMMITTED
}

// WaitingListDetail merepresentasikan antrean kelas jika kuota penuh
type WaitingListDetail struct {
	ID            int    `json:"id"`
	CourseID      int    `json:"course_id"`
	KodeMK        string `json:"kode_mk"`
	NamaMK        string `json:"nama_mk"`
	SKS           int    `json:"sks"`
	KelasDiminta  string `json:"kelas_diminta"`
	NomorAntrean  int    `json:"nomor_antrean"`
	Status        string `json:"status"` // MENUNGGU_KUOTA, TERDAFTAR_OTOMATIS, BENTROK_JADWAL_SKS, DITOLAK_KAPRODI, DIBATALKAN
	AssignedClass string `json:"assigned_class,omitempty"`
	ConflictNote  string `json:"conflict_note,omitempty"`
	WaktuDaftar   string `json:"waktu_daftar"`
}

// StudentGradeItem merepresentasikan nilai satu mata kuliah pada riwayat studi mahasiswa
type StudentGradeItem struct {
	Kode       string   `json:"kode"`
	Nama       string   `json:"nama"`
	SKS        int      `json:"sks"`
	NilaiHuruf *string  `json:"nilai_huruf"`
	Bobot      *float64 `json:"bobot"`
}

// IPSHistoryEntry merepresentasikan riwayat IPS per semester
type IPSHistoryEntry struct {
	Semester      int                `json:"semester"`
	TahunAkademik string             `json:"tahun_akademik"`
	IPS           *float64           `json:"ips"`
	SKSTempuh     int                `json:"sks_tempuh"`
	Status        string             `json:"status"` // SELESAI atau BERJALAN
	MataKuliah    []StudentGradeItem `json:"mata_kuliah"`
}

// AddKRSItemRequest adalah payload saat mahasiswa menambahkan kelas
type AddKRSItemRequest struct {
	CourseID int `json:"course_id"`
	ClassID  int `json:"class_id"`
}

// SwapKRSClassRequest adalah payload untuk menukar rombel kelas pada MK yang sudah dipilih
type SwapKRSClassRequest struct {
	CourseID   int `json:"course_id"`
	NewClassID int `json:"new_class_id"`
}

// SubmitKRSRequest adalah payload opsional saat submit KRS ke DPA
type SubmitKRSRequest struct {
	ConsultationNote string `json:"consultation_note"`
}

// RequestKaprodiRequest adalah payload saat mahasiswa meminta pengesahan pasca-KPRS ke Kaprodi
type RequestKaprodiRequest struct {
	Reason string `json:"reason"`
}

// RequestKPRSPermissionRequest adalah payload saat mahasiswa mengajukan izin perubahan KRS (KPRS) ke DPA
type RequestKPRSPermissionRequest struct {
	Reason string `json:"reason"`
}

// KRSDraftResponse adalah respon lengkap untuk draft & dokumen KRS mahasiswa
type KRSDraftResponse struct {
	Periode       *AcademicPeriod     `json:"periode"`
	Student       *Student            `json:"student"`
	Items         []KRSItemDetail     `json:"items"`
	WaitingLists  []WaitingListDetail `json:"waiting_lists"`
	IPSHistory    []IPSHistoryEntry   `json:"ips_history"`
	PassedCourses []string            `json:"passed_courses"`
	EvalNotes     []string            `json:"eval_notes"`
	KaprodiNama   string              `json:"kaprodi_nama"`
	KaprodiNIP    string              `json:"kaprodi_nip"`
	TotalSKS      int                 `json:"total_sks"`
	MaxSKS        int                 `json:"max_sks"`
	StatusKRS     string              `json:"status_krs"`
}

// AddKRSResult adalah hasil saat mahasiswa menambahkan atau menukar kelas
type AddKRSResult struct {
	Enrolled      bool               `json:"enrolled"`
	IsWaitingList bool               `json:"is_waiting_list"`
	Message       string             `json:"message"`
	WaitingList   *WaitingListDetail `json:"waiting_list,omitempty"`
}
