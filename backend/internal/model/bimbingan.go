package model

// BimbinganBookingItem merepresentasikan mahasiswa yang mendaftar pada slot bimbingan
type BimbinganBookingItem struct {
	ID          int    `json:"id"`
	StudentID   int    `json:"student_id"`
	NIM         string `json:"nim"`
	Nama        string `json:"nama"`
	Topik       string `json:"topik"`
	Status      string `json:"status"`
	WaktuDaftar string `json:"waktu_daftar"`
}

// BimbinganSchedule merepresentasikan jadwal bimbingan DPA yang disinkronkan SIAKAD
type BimbinganSchedule struct {
	ID         int                    `json:"id"`
	DPAID      int                    `json:"dpa_id"`
	DosenNama  string                 `json:"dosen_nama"`
	DosenNIP   string                 `json:"dosen_nip"`
	Hari       string                 `json:"hari"`
	Tanggal    string                 `json:"tanggal"`
	JamMulai   string                 `json:"jam_mulai"`
	JamSelesai string                 `json:"jam_selesai"`
	Mode       string                 `json:"mode"`
	Lokasi     string                 `json:"lokasi"`
	LinkMeet   string                 `json:"link_meet"`
	Kuota      int                    `json:"kuota"`
	Terdaftar  []BimbinganBookingItem `json:"terdaftar"`
	IsSynced   bool                   `json:"is_synced"`
	SyncedAt   string                 `json:"synced_at"`
}

// CreateBimbinganRequest adalah payload saat Dosen DPA membuat atau memperbarui jadwal bimbingan
type CreateBimbinganRequest struct {
	Hari       string `json:"hari"`
	Tanggal    string `json:"tanggal"`
	JamMulai   string `json:"jam_mulai"`
	JamSelesai string `json:"jam_selesai"`
	Mode       string `json:"mode"`
	Lokasi     string `json:"lokasi"`
	LinkMeet   string `json:"link_meet"`
	Kuota      int    `json:"kuota"`
}

// BookBimbinganRequest adalah payload saat Mahasiswa memesan slot bimbingan
type BookBimbinganRequest struct {
	Topik string `json:"topik"`
}
