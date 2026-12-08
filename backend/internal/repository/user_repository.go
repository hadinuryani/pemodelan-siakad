package repository

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	"github.com/hadinuryani/pemodelan-siakad/internal/model"
)

type UserRepository interface {
	FindByUsername(ctx context.Context, username string) (*model.User, error)
	FindStudentByUserID(ctx context.Context, userID int) (*model.Student, error)
	FindStudentByID(ctx context.Context, studentID int) (*model.Student, error)
	FindStudentsByDPAID(ctx context.Context, dpaID int) ([]model.Student, error)
	FindEscalatedStudents(ctx context.Context) ([]model.Student, error)
	FindLecturerByUserID(ctx context.Context, userID int) (*model.Lecturer, error)
	FindLecturerByID(ctx context.Context, lecturerID int) (*model.Lecturer, error)
	GetKaprodiLecturer(ctx context.Context) (*model.Lecturer, error)
	GetAllLecturers(ctx context.Context) ([]model.Lecturer, error)
	GetAllClassrooms(ctx context.Context) ([]model.Classroom, error)
	GetStudentGrades(ctx context.Context, studentID int) ([]model.IPSHistoryEntry, error)
	GetStudentStatsSummary(ctx context.Context) (totalMhs, sahCount, dpaApproved, waitingDpa, escalated int, err error)
}

type userRepository struct {
	db *sql.DB
}

// NewUserRepository membuat instance konkret dari UserRepository
func NewUserRepository(db *sql.DB) UserRepository {
	return &userRepository{db: db}
}

const studentSelectColumns = `
	SELECT 
		s.id, s.user_id, s.nim, s.nama, s.angkatan, s.semester, s.prodi,
		s.dpa_id, COALESCE(l.nama, ''), COALESCE(l.nidn, ''),
		s.ipk, s.ips_lalu, s.sks_maks, s.status_krs,
		COALESCE(s.jalur_pengesahan, ''), s.waktu_pengajuan, s.waktu_sah,
		COALESCE(s.catatan_revisi, ''), COALESCE(s.revisi_courses, ''),
		COALESCE(s.alasan_bimbingan, ''), COALESCE(s.alasan_escalation, ''),
		COALESCE(s.krs_number, ''),
		COALESCE(s.kprs_izin_status, 'NONE'), COALESCE(s.kprs_izin_alasan, ''),
		COALESCE(s.kprs_izin_catatan, ''), s.kprs_izin_waktu,
		s.created_at, s.updated_at
	FROM students s
	LEFT JOIN lecturers l ON s.dpa_id = l.id
`

type rowScanner interface {
	Scan(dest ...any) error
}

func scanStudent(scanner rowScanner) (*model.Student, error) {
	var s model.Student
	var revisiCoursesRaw string
	err := scanner.Scan(
		&s.ID, &s.UserID, &s.NIM, &s.Nama, &s.Angkatan, &s.Semester, &s.Prodi,
		&s.DPAID, &s.DPANama, &s.DPANIP,
		&s.IPK, &s.IPSLalu, &s.SKSMaks, &s.StatusKRS,
		&s.JalurPengesahan, &s.WaktuPengajuan, &s.WaktuSah,
		&s.CatatanRevisi, &revisiCoursesRaw,
		&s.AlasanBimbingan, &s.AlasanEscalation,
		&s.KRSNumber,
		&s.KPRSIzinStatus, &s.KPRSIzinAlasan,
		&s.KPRSIzinCatatan, &s.KPRSIzinWaktu,
		&s.CreatedAt, &s.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	s.RevisiCourses = make([]string, 0)
	if strings.TrimSpace(revisiCoursesRaw) != "" {
		_ = json.Unmarshal([]byte(revisiCoursesRaw), &s.RevisiCourses)
	}
	return &s, nil
}

func (r *userRepository) FindByUsername(ctx context.Context, username string) (*model.User, error) {
	query := `
		SELECT id, username, password_hash, role, created_at, updated_at
		FROM users
		WHERE username = ?
		LIMIT 1
	`
	var user model.User
	err := r.db.QueryRowContext(ctx, query, username).Scan(
		&user.ID, &user.Username, &user.PasswordHash, &user.Role, &user.CreatedAt, &user.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return &user, nil
}

func (r *userRepository) FindStudentByUserID(ctx context.Context, userID int) (*model.Student, error) {
	s, err := scanStudent(r.db.QueryRowContext(ctx, studentSelectColumns+" WHERE s.user_id = ? LIMIT 1", userID))
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return s, nil
}

func (r *userRepository) FindStudentByID(ctx context.Context, studentID int) (*model.Student, error) {
	s, err := scanStudent(r.db.QueryRowContext(ctx, studentSelectColumns+" WHERE s.id = ? LIMIT 1", studentID))
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return s, nil
}

func (r *userRepository) FindStudentsByDPAID(ctx context.Context, dpaID int) ([]model.Student, error) {
	rows, err := r.db.QueryContext(ctx, studentSelectColumns+" WHERE s.dpa_id = ? ORDER BY s.waktu_pengajuan DESC, s.nama ASC", dpaID)
	if err != nil {
		return nil, fmt.Errorf("gagal mengambil daftar mahasiswa bimbingan: %w", err)
	}
	defer rows.Close()

	students := make([]model.Student, 0)
	for rows.Next() {
		s, err := scanStudent(rows)
		if err != nil {
			return nil, err
		}
		students = append(students, *s)
	}
	return students, nil
}

func (r *userRepository) FindEscalatedStudents(ctx context.Context) ([]model.Student, error) {
	rows, err := r.db.QueryContext(ctx, studentSelectColumns+" WHERE s.status_krs = 'ESKALASI_KAPRODI' ORDER BY s.waktu_pengajuan ASC, s.nama ASC")
	if err != nil {
		return nil, fmt.Errorf("gagal mengambil daftar eskalasi kaprodi: %w", err)
	}
	defer rows.Close()

	students := make([]model.Student, 0)
	for rows.Next() {
		s, err := scanStudent(rows)
		if err != nil {
			return nil, err
		}
		students = append(students, *s)
	}
	return students, nil
}

func (r *userRepository) FindLecturerByUserID(ctx context.Context, userID int) (*model.Lecturer, error) {
	return r.findLecturerByQuery(ctx, "WHERE user_id = ? LIMIT 1", userID)
}

func (r *userRepository) FindLecturerByID(ctx context.Context, lecturerID int) (*model.Lecturer, error) {
	return r.findLecturerByQuery(ctx, "WHERE id = ? LIMIT 1", lecturerID)
}

func (r *userRepository) GetKaprodiLecturer(ctx context.Context) (*model.Lecturer, error) {
	query := `
		SELECT id, user_id, nidn, nama, gelar, email, jabatan, created_at
		FROM lecturers
		WHERE jabatan LIKE '%Koordinator Program Studi%' OR jabatan LIKE '%Kaprodi%'
		LIMIT 1
	`
	var l model.Lecturer
	err := r.db.QueryRowContext(ctx, query).Scan(
		&l.ID, &l.UserID, &l.NIDN, &l.Nama, &l.Gelar, &l.Email, &l.Jabatan, &l.CreatedAt,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return &l, nil
}

func (r *userRepository) findLecturerByQuery(ctx context.Context, whereClause string, arg any) (*model.Lecturer, error) {
	query := `
		SELECT id, user_id, nidn, nama, gelar, email, jabatan, created_at
		FROM lecturers ` + whereClause
	var l model.Lecturer
	err := r.db.QueryRowContext(ctx, query, arg).Scan(
		&l.ID, &l.UserID, &l.NIDN, &l.Nama, &l.Gelar, &l.Email, &l.Jabatan, &l.CreatedAt,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return &l, nil
}

func (r *userRepository) GetAllLecturers(ctx context.Context) ([]model.Lecturer, error) {
	query := `
		SELECT id, user_id, nidn, nama, gelar, email, jabatan, created_at
		FROM lecturers
		ORDER BY nama ASC
	`
	rows, err := r.db.QueryContext(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := make([]model.Lecturer, 0)
	for rows.Next() {
		var l model.Lecturer
		if err := rows.Scan(&l.ID, &l.UserID, &l.NIDN, &l.Nama, &l.Gelar, &l.Email, &l.Jabatan, &l.CreatedAt); err != nil {
			return nil, err
		}
		list = append(list, l)
	}
	return list, nil
}

func (r *userRepository) GetAllClassrooms(ctx context.Context) ([]model.Classroom, error) {
	query := `
		SELECT id, kode, nama, kapasitas, lokasi
		FROM classrooms
		ORDER BY kode ASC
	`
	rows, err := r.db.QueryContext(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := make([]model.Classroom, 0)
	for rows.Next() {
		var c model.Classroom
		if err := rows.Scan(&c.ID, &c.Kode, &c.Nama, &c.Kapasitas, &c.Lokasi); err != nil {
			return nil, err
		}
		list = append(list, c)
	}
	return list, nil
}

func (r *userRepository) GetStudentGrades(ctx context.Context, studentID int) ([]model.IPSHistoryEntry, error) {
	query := `
		SELECT semester, tahun_akademik, kode_mk, nama_mk, sks, nilai_huruf, bobot, status
		FROM student_grades
		WHERE student_id = ?
		ORDER BY semester ASC, kode_mk ASC
	`
	rows, err := r.db.QueryContext(ctx, query, studentID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	entries := make([]model.IPSHistoryEntry, 0)
	entryIdx := make(map[int]int)
	totalBobotX := make(map[int]float64)

	for rows.Next() {
		var sem int
		var tahun, kode, nama, nilai, status string
		var sks int
		var bobot float64
		if err := rows.Scan(&sem, &tahun, &kode, &nama, &sks, &nilai, &bobot, &status); err != nil {
			return nil, err
		}

		idx, exists := entryIdx[sem]
		if !exists {
			entryIdx[sem] = len(entries)
			idx = len(entries)
			entries = append(entries, model.IPSHistoryEntry{
				Semester:      sem,
				TahunAkademik: tahun,
				Status:        status,
				MataKuliah:    make([]model.StudentGradeItem, 0),
			})
		}

		nilaiCopy := nilai
		bobotCopy := bobot
		entries[idx].MataKuliah = append(entries[idx].MataKuliah, model.StudentGradeItem{
			Kode:       kode,
			Nama:       nama,
			SKS:        sks,
			NilaiHuruf: &nilaiCopy,
			Bobot:      &bobotCopy,
		})
		entries[idx].SKSTempuh += sks
		totalBobotX[sem] += float64(sks) * bobot
	}

	for i := range entries {
		sem := entries[i].Semester
		if entries[i].Status == "SELESAI" && entries[i].SKSTempuh > 0 {
			ips := totalBobotX[sem] / float64(entries[i].SKSTempuh)
			entries[i].IPS = &ips
		}
	}

	return entries, nil
}

func (r *userRepository) GetStudentStatsSummary(ctx context.Context) (totalMhs, sahCount, dpaApproved, waitingDpa, escalated int, err error) {
	query := `
		SELECT
			COUNT(*),
			COALESCE(SUM(CASE WHEN status_krs = 'KRS_SAH' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN status_krs = 'KRS_SAH' AND (jalur_pengesahan IS NULL OR jalur_pengesahan NOT LIKE '%Kaprodi%') THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN status_krs IN ('MENUNGGU_DPA', 'REVISI_DPA') THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN status_krs = 'ESKALASI_KAPRODI' THEN 1 ELSE 0 END), 0)
		FROM students
	`
	err = r.db.QueryRowContext(ctx, query).Scan(&totalMhs, &sahCount, &dpaApproved, &waitingDpa, &escalated)
	return
}
