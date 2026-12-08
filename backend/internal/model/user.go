package model

import (
	"time"

	"github.com/golang-jwt/jwt/v5"
)

type User struct {
	ID           int       `json:"id"`
	Username     string    `json:"username"`
	PasswordHash string    `json:"-"` // Tidak pernah diserialisasi ke JSON
	Role         string    `json:"role"` // 'mahasiswa', 'dosen', 'kaprodi'
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

// Student merepresentasikan data profil mahasiswa pada tabel students
type Student struct {
	ID               int        `json:"id"`
	UserID           int        `json:"user_id"`
	NIM              string     `json:"nim"`
	Nama             string     `json:"nama"`
	Angkatan         int        `json:"angkatan"`
	Semester         int        `json:"semester"`
	Prodi            string     `json:"prodi"`
	DPAID            *int       `json:"dpa_id"`
	DPANama          string     `json:"dpa_nama,omitempty"`
	DPANIP           string     `json:"dpa_nip,omitempty"`
	IPK              float64    `json:"ipk"`
	IPSLalu          float64    `json:"ips_lalu"`
	SKSMaks          int        `json:"sks_maks"`
	StatusKRS        string     `json:"status_krs"`
	JalurPengesahan  string     `json:"jalur_pengesahan,omitempty"`
	WaktuPengajuan   *time.Time `json:"waktu_pengajuan,omitempty"`
	WaktuSah         *time.Time `json:"waktu_sah,omitempty"`
	CatatanRevisi    string     `json:"catatan_revisi,omitempty"`
	RevisiCourses    []string   `json:"revisi_courses"`
	AlasanBimbingan  string     `json:"alasan_bimbingan,omitempty"`
	AlasanEscalation string     `json:"alasan_escalation,omitempty"`
	KRSNumber        string     `json:"krs_number,omitempty"`
	KPRSIzinStatus   string     `json:"kprs_izin_status"`
	KPRSIzinAlasan   string     `json:"kprs_izin_alasan,omitempty"`
	KPRSIzinCatatan  string     `json:"kprs_izin_catatan,omitempty"`
	KPRSIzinWaktu    *time.Time `json:"kprs_izin_waktu,omitempty"`
	CreatedAt        time.Time  `json:"created_at"`
	UpdatedAt        time.Time  `json:"updated_at"`
}

// Lecturer merepresentasikan data profil dosen/kaprodi pada tabel lecturers
type Lecturer struct {
	ID        int       `json:"id"`
	UserID    int       `json:"user_id"`
	NIDN      string    `json:"nidn"`
	Nama      string    `json:"nama"`
	Gelar     string    `json:"gelar"`
	Email     string    `json:"email"`
	Jabatan   string    `json:"jabatan"`
	CreatedAt time.Time `json:"created_at"`
}

// Classroom merepresentasikan ruangan perkuliahan
type Classroom struct {
	ID        int    `json:"id"`
	Kode      string `json:"kode"`
	Nama      string `json:"nama"`
	Kapasitas int    `json:"kapasitas"`
	Lokasi    string `json:"lokasi"`
}

type LoginRequest struct {
	Identifier string `json:"identifier"` // NIM (untuk mahasiswa) atau NIP (untuk dosen/kaprodi)
	Password   string `json:"password"`
}

// UserProfile adalah DTO ringkasan profil user yang sedang login
type UserProfile struct {
	ID       int       `json:"id"`
	Username string    `json:"username"`
	Role     string    `json:"role"`
	Student  *Student  `json:"student,omitempty"`
	Lecturer *Lecturer `json:"lecturer,omitempty"`
}

// LoginResponse adalah DTO response yang dikembalikan ke frontend setelah login sukses
type LoginResponse struct {
	Token string      `json:"token"`
	User  UserProfile `json:"user"`
}

// JWTClaims adalah payload data yang disimpan di dalam JWT token
type JWTClaims struct {
	UserID   int    `json:"user_id"`
	Username string `json:"username"`
	Role     string `json:"role"`
	jwt.RegisteredClaims
}
