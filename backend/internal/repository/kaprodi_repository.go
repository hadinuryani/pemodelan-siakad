package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"

	"github.com/hadinuryani/pemodelan-siakad/internal/model"
)

type AutoEnrollAction struct {
	StudentID        int
	WaitingListID    int
	NeedsRevalidate  bool
	AutoNote         string
}

type ConflictSkipAction struct {
	WaitingListID int
	ConflictNote  string
}

type KaprodiRepository interface {
	UpdatePeriod(ctx context.Context, periodID int, req model.UpdatePeriodRequest, prevStatus string) error
	CreateCourse(ctx context.Context, periodID int, req model.CreateCourseRequest) (*model.CourseOffering, error)
	UpdateCourse(ctx context.Context, periodID int, courseID int, req model.UpdateCourseRequest) error
	AddClassToCourse(ctx context.Context, periodID int, courseID int, req model.CreateClassRequest) error
	UpdateClassPlotting(ctx context.Context, classID int, req model.UpdateClassPlottingRequest) error
	DeleteClass(ctx context.Context, classID int, reallocateToClassID *int) error
	GetAllActiveWaitingStudents(ctx context.Context) (map[int][]model.WaitingStudentItem, error)
	ApproveNewClassAndAutoEnroll(ctx context.Context, periodID int, course *model.CourseOffering, className string, req model.ApproveNewClassRequest, enrolls []AutoEnrollAction, conflicts []ConflictSkipAction, audit model.AuditLogItem) error
	RejectNewClassProposal(ctx context.Context, courseID int, rejectNote string, audit model.AuditLogItem) (int, error)
	ApplyAutoPlotting(ctx context.Context, updates []model.AutoPlotUpdate, audit model.AuditLogItem) error
	ApproveBypassKRS(ctx context.Context, studentID int, krsNumber string, audit model.AuditLogItem) error
	GetAuditHistory(ctx context.Context) ([]model.AuditLogItem, error)
}

type kaprodiRepository struct {
	db *sql.DB
}

func NewKaprodiRepository(db *sql.DB) KaprodiRepository {
	return &kaprodiRepository{db: db}
}

func (r *kaprodiRepository) UpdatePeriod(ctx context.Context, periodID int, req model.UpdatePeriodRequest, prevStatus string) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	_, err = tx.ExecContext(ctx, `
		UPDATE academic_periods
		SET tahun_akademik = ?, semester = ?, status = ?, fase = ?,
		    tanggal_mulai = ?, tanggal_selesai_krs = ?, tanggal_mulai_kprs = ?, tanggal_selesai = ?, catatan = ?
		WHERE id = ?
	`, req.TahunAkademik, req.Semester, req.Status, req.Fase,
		req.TanggalMulai, req.TanggalSelesaiKRS, req.TanggalMulaiKPRS, req.TanggalSelesai, req.Catatan, periodID)
	if err != nil {
		return fmt.Errorf("gagal memperbarui periode akademik: %w", err)
	}

	// BPMN Escalation Rule:
	// Saat KPRS ditutup -> seluruh MENUNGGU_DPA dieskalasi ke ESKALASI_KAPRODI
	// Saat dibuka kembali -> seluruh ESKALASI_KAPRODI dikembalikan ke MENUNGGU_DPA
	if prevStatus != "DITUTUP" && req.Status == "DITUTUP" {
		_, err = tx.ExecContext(ctx, `
			UPDATE students
			SET status_krs = 'ESKALASI_KAPRODI',
			    alasan_escalation = 'Masa KRS & KPRS ditutup serentak oleh Kaprodi sebelum divalidasi DPA — hak validasi diambil alih Kaprodi'
			WHERE status_krs = 'MENUNGGU_DPA'
		`)
		if err != nil {
			return err
		}
		_, err = tx.ExecContext(ctx, `
			UPDATE students
			SET kprs_izin_status = 'NONE',
			    kprs_izin_catatan = 'Masa KPRS telah berakhir sebelum permohonan izin diproses'
			WHERE status_krs = 'KRS_SAH' AND kprs_izin_status = 'MENUNGGU_IZIN'
		`)
		if err != nil {
			return err
		}
	} else if prevStatus == "DITUTUP" && req.Status != "DITUTUP" {
		_, err = tx.ExecContext(ctx, `
			UPDATE students
			SET status_krs = 'MENUNGGU_DPA',
			    alasan_escalation = ''
			WHERE status_krs = 'ESKALASI_KAPRODI'
		`)
		if err != nil {
			return err
		}
	}

	return tx.Commit()
}

func (r *kaprodiRepository) CreateCourse(ctx context.Context, periodID int, req model.CreateCourseRequest) (*model.CourseOffering, error) {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	res, err := tx.ExecContext(ctx, `
		INSERT INTO courses (kode, nama, sks, sks_teori, sks_praktikum, semester, sifat, kurikulum, prasyarat, deskripsi, min_antrean_baru, status_penawaran)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`, strings.ToUpper(strings.TrimSpace(req.Kode)), strings.TrimSpace(req.Nama), req.SKS, req.SKSTeori, req.SKSPraktikum,
		req.Semester, req.Sifat, req.Kurikulum, req.Prasyarat, req.Deskripsi, req.MinAntreanBaru, req.StatusPenawaran)
	if err != nil {
		return nil, fmt.Errorf("gagal menyimpan mata kuliah baru (pastikan kode MK unik): %w", err)
	}
	courseID, _ := res.LastInsertId()

	alphabet := []string{"A", "B", "C", "D", "E", "F", "G", "H"}
	days := []string{"Senin", "Selasa", "Rabu", "Kamis", "Jumat"}
	defaultSlots := [][2]string{{"08:00", "10:30"}, {"10:30", "13:00"}, {"13:00", "15:30"}}

	numClasses := max(1, req.JumlahKelas)
	for i := 0; i < numClasses; i++ {
		className := alphabet[i%len(alphabet)]
		kuota := max(1, req.KuotaPerKelas)
		hari := req.Hari
		jamMulai := req.JamMulai
		jamSelesai := req.JamSelesai
		ruangID := req.RuangID
		pjmkID := req.PJMKID

		if i < len(req.RombelConfigs) {
			rc := req.RombelConfigs[i]
			if rc.NamaKelas != "" {
				className = rc.NamaKelas
			}
			if rc.Kuota > 0 {
				kuota = rc.Kuota
			}
			if rc.Hari != "" {
				hari = rc.Hari
			}
			if rc.JamMulai != "" {
				jamMulai = rc.JamMulai
			}
			if rc.JamSelesai != "" {
				jamSelesai = rc.JamSelesai
			}
			if rc.RuangID != nil {
				ruangID = rc.RuangID
			}
			if rc.PJMKID != nil {
				pjmkID = rc.PJMKID
			}
		}

		if hari == "" {
			hari = days[i%len(days)]
		}
		if jamMulai == "" {
			jamMulai = defaultSlots[i%len(defaultSlots)][0]
		}
		if jamSelesai == "" {
			jamSelesai = defaultSlots[i%len(defaultSlots)][1]
		}

		if _, err := tx.ExecContext(ctx, `
			INSERT INTO classes (period_id, course_id, nama_kelas, kuota, terisi, hari, jam_mulai, jam_selesai, ruang_id, pjmk_id)
			VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
		`, periodID, courseID, className, kuota, hari, jamMulai+":00", jamSelesai+":00", ruangID, pjmkID); err != nil {
			return nil, fmt.Errorf("gagal menambahkan rombel kelas %s: %w", className, err)
		}
	}

	if err := tx.Commit(); err != nil {
		return nil, err
	}
	return &model.CourseOffering{ID: int(courseID), Kode: strings.ToUpper(req.Kode), Nama: req.Nama}, nil
}

func (r *kaprodiRepository) UpdateCourse(ctx context.Context, periodID int, courseID int, req model.UpdateCourseRequest) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	setClauses := make([]string, 0)
	args := make([]any, 0)

	if req.Nama != nil {
		setClauses = append(setClauses, "nama = ?")
		args = append(args, strings.TrimSpace(*req.Nama))
	}
	if req.SKS != nil {
		setClauses = append(setClauses, "sks = ?")
		args = append(args, *req.SKS)
	}
	if req.SKSTeori != nil {
		setClauses = append(setClauses, "sks_teori = ?")
		args = append(args, *req.SKSTeori)
	}
	if req.SKSPraktikum != nil {
		setClauses = append(setClauses, "sks_praktikum = ?")
		args = append(args, *req.SKSPraktikum)
	}
	if req.Semester != nil {
		setClauses = append(setClauses, "semester = ?")
		args = append(args, *req.Semester)
	}
	if req.Sifat != nil {
		setClauses = append(setClauses, "sifat = ?")
		args = append(args, *req.Sifat)
	}
	if req.Prasyarat != nil {
		setClauses = append(setClauses, "prasyarat = ?")
		args = append(args, *req.Prasyarat)
	}
	if req.Deskripsi != nil {
		setClauses = append(setClauses, "deskripsi = ?")
		args = append(args, *req.Deskripsi)
	}
	if req.MinAntreanBaru != nil {
		setClauses = append(setClauses, "min_antrean_baru = ?")
		args = append(args, *req.MinAntreanBaru)
	}
	if req.StatusPenawaran != nil {
		setClauses = append(setClauses, "status_penawaran = ?")
		args = append(args, *req.StatusPenawaran)
	}

	if len(setClauses) > 0 {
		args = append(args, courseID)
		query := "UPDATE courses SET " + strings.Join(setClauses, ", ") + " WHERE id = ?"
		if _, err := tx.ExecContext(ctx, query, args...); err != nil {
			return err
		}
	}

	// Jika MK diaktifkan (DITAWARKAN) dan belum punya rombel sama sekali pada periode aktif, buatkan Kelas A otomatis
	if req.StatusPenawaran != nil && *req.StatusPenawaran == "DITAWARKAN" {
		var classCount int
		_ = tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM classes WHERE course_id = ? AND period_id = ?`, courseID, periodID).Scan(&classCount)
		if classCount == 0 {
			var defaultRoomID, defaultLecturerID sql.NullInt64
			_ = tx.QueryRowContext(ctx, `SELECT id FROM classrooms ORDER BY id ASC LIMIT 1`).Scan(&defaultRoomID)
			_ = tx.QueryRowContext(ctx, `SELECT id FROM lecturers ORDER BY id ASC LIMIT 1`).Scan(&defaultLecturerID)
			_, _ = tx.ExecContext(ctx, `
				INSERT INTO classes (period_id, course_id, nama_kelas, kuota, terisi, hari, jam_mulai, jam_selesai, ruang_id, pjmk_id)
				VALUES (?, ?, 'A', 40, 0, 'Senin', '08:00:00', '10:30:00', ?, ?)
			`, periodID, courseID, defaultRoomID, defaultLecturerID)
		}
	}

	return tx.Commit()
}

func (r *kaprodiRepository) AddClassToCourse(ctx context.Context, periodID int, courseID int, req model.CreateClassRequest) error {
	_, err := r.db.ExecContext(ctx, `
		INSERT INTO classes (period_id, course_id, nama_kelas, kuota, terisi, hari, jam_mulai, jam_selesai, ruang_id, pjmk_id)
		VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
	`, periodID, courseID, req.NamaKelas, req.Kuota, req.Hari, req.JamMulai+":00", req.JamSelesai+":00", req.RuangID, req.PJMKID)
	return err
}

func (r *kaprodiRepository) UpdateClassPlotting(ctx context.Context, classID int, req model.UpdateClassPlottingRequest) error {
	setClauses := make([]string, 0)
	args := make([]any, 0)

	if req.Kuota != nil {
		setClauses = append(setClauses, "kuota = GREATEST(terisi, ?)")
		args = append(args, *req.Kuota)
	}
	if req.Hari != nil {
		setClauses = append(setClauses, "hari = ?")
		args = append(args, *req.Hari)
	}
	if req.JamMulai != nil {
		setClauses = append(setClauses, "jam_mulai = ?")
		args = append(args, *req.JamMulai+":00")
	}
	if req.JamSelesai != nil {
		setClauses = append(setClauses, "jam_selesai = ?")
		args = append(args, *req.JamSelesai+":00")
	}
	if req.RuangID != nil {
		setClauses = append(setClauses, "ruang_id = ?")
		args = append(args, *req.RuangID)
	}
	if req.PJMKID != nil {
		setClauses = append(setClauses, "pjmk_id = ?")
		args = append(args, *req.PJMKID)
	}

	if len(setClauses) == 0 {
		return nil
	}
	args = append(args, classID)
	query := "UPDATE classes SET " + strings.Join(setClauses, ", ") + " WHERE id = ?"
	_, err := r.db.ExecContext(ctx, query, args...)
	return err
}

func (r *kaprodiRepository) DeleteClass(ctx context.Context, classID int, reallocateToClassID *int) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var courseID, periodID int
	err = tx.QueryRowContext(ctx, `SELECT course_id, period_id FROM classes WHERE id = ?`, classID).Scan(&courseID, &periodID)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return errors.New("rombel kelas tidak ditemukan")
		}
		return err
	}

	var classCount int
	_ = tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM classes WHERE course_id = ? AND period_id = ?`, courseID, periodID).Scan(&classCount)
	if classCount <= 1 {
		return errors.New("mata kuliah harus memiliki minimal 1 rombel kelas aktif")
	}

	if reallocateToClassID != nil && *reallocateToClassID > 0 {
		resMove, err := tx.ExecContext(ctx, `UPDATE IGNORE krs_items SET class_id = ? WHERE class_id = ?`, *reallocateToClassID, classID)
		if err != nil {
			return err
		}
		movedCount, _ := resMove.RowsAffected()
		if movedCount > 0 {
			_, _ = tx.ExecContext(ctx, `UPDATE classes SET terisi = terisi + ? WHERE id = ?`, movedCount, *reallocateToClassID)
		}
	}

	if _, err := tx.ExecContext(ctx, `DELETE FROM krs_items WHERE class_id = ?`, classID); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `DELETE FROM classes WHERE id = ?`, classID); err != nil {
		return err
	}

	return tx.Commit()
}

func (r *kaprodiRepository) GetAllActiveWaitingStudents(ctx context.Context) (map[int][]model.WaitingStudentItem, error) {
	query := `
		SELECT wl.course_id, wl.student_id, s.nim, s.nama, s.ipk,
		       wl.kelas_diminta, wl.nomor_antrean,
		       DATE_FORMAT(wl.created_at, '%d %b %Y %H:%i')
		FROM waiting_lists wl
		JOIN students s ON wl.student_id = s.id
		WHERE wl.status = 'MENUNGGU_KUOTA'
		ORDER BY wl.course_id ASC, wl.nomor_antrean ASC
	`
	rows, err := r.db.QueryContext(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	result := make(map[int][]model.WaitingStudentItem)
	for rows.Next() {
		var courseID int
		var ipk float64
		var item model.WaitingStudentItem
		if err := rows.Scan(
			&courseID, &item.StudentID, &item.NIM, &item.Nama, &ipk,
			&item.KelasDiminta, &item.NomorAntrean, &item.WaktuDaftar,
		); err != nil {
			return nil, err
		}
		item.IPK = fmt.Sprintf("%.2f", ipk)
		result[courseID] = append(result[courseID], item)
	}
	return result, nil
}

func (r *kaprodiRepository) ApproveNewClassAndAutoEnroll(
	ctx context.Context,
	periodID int,
	course *model.CourseOffering,
	className string,
	req model.ApproveNewClassRequest,
	enrolls []AutoEnrollAction,
	conflicts []ConflictSkipAction,
	audit model.AuditLogItem,
) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var ruangPtr, pjmkPtr *int
	if req.RuangID > 0 {
		ruangPtr = &req.RuangID
	}
	if req.PJMKID > 0 {
		pjmkPtr = &req.PJMKID
	}

	resCls, err := tx.ExecContext(ctx, `
		INSERT INTO classes (period_id, course_id, nama_kelas, kuota, terisi, hari, jam_mulai, jam_selesai, ruang_id, pjmk_id)
		VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
	`, periodID, course.ID, className, req.KapasitasBaru, req.Hari, req.JamMulai+":00", req.JamSelesai+":00", ruangPtr, pjmkPtr)
	if err != nil {
		return fmt.Errorf("gagal membuat kelas baru: %w", err)
	}
	newClassID, _ := resCls.LastInsertId()

	enrolledCount := 0
	for _, act := range enrolls {
		resItem, err := tx.ExecContext(ctx, `
			INSERT IGNORE INTO krs_items (student_id, course_id, class_id, status)
			VALUES (?, ?, ?, 'COMMITTED')
		`, act.StudentID, course.ID, newClassID)
		if err != nil {
			return err
		}
		aff, _ := resItem.RowsAffected()
		if aff > 0 {
			enrolledCount++
		}

		if _, err := tx.ExecContext(ctx, `
			UPDATE waiting_lists
			SET status = 'TERDAFTAR_OTOMATIS', assigned_class = ?
			WHERE id = ?
		`, className, act.WaitingListID); err != nil {
			return err
		}

		if act.NeedsRevalidate {
			_, _ = tx.ExecContext(ctx, `
				UPDATE students
				SET status_krs = 'MENUNGGU_DPA',
				    jalur_pengesahan = NULL,
				    waktu_sah = NULL,
				    waktu_pengajuan = NOW(),
				    alasan_bimbingan = CASE WHEN COALESCE(alasan_bimbingan, '') = '' THEN ? ELSE CONCAT(alasan_bimbingan, '; ', ?) END
				WHERE id = ?
			`, act.AutoNote, act.AutoNote, act.StudentID)
		} else {
			_, _ = tx.ExecContext(ctx, `
				UPDATE students
				SET alasan_bimbingan = CASE WHEN COALESCE(alasan_bimbingan, '') = '' THEN ? ELSE CONCAT(alasan_bimbingan, '; ', ?) END
				WHERE id = ? AND status_krs = 'MENUNGGU_DPA'
			`, act.AutoNote, act.AutoNote, act.StudentID)
		}
	}

	if enrolledCount > 0 {
		if _, err := tx.ExecContext(ctx, `UPDATE classes SET terisi = ? WHERE id = ?`, enrolledCount, newClassID); err != nil {
			return err
		}
	}

	for _, c := range conflicts {
		if _, err := tx.ExecContext(ctx, `
			UPDATE waiting_lists
			SET status = 'BENTROK_JADWAL_SKS', assigned_class = ?, conflict_note = ?
			WHERE id = ?
		`, className, c.ConflictNote, c.WaitingListID); err != nil {
			return err
		}
	}

	if err := insertAuditLogTx(ctx, tx, audit); err != nil {
		return err
	}

	return tx.Commit()
}

func (r *kaprodiRepository) RejectNewClassProposal(
	ctx context.Context,
	courseID int,
	rejectNote string,
	audit model.AuditLogItem,
) (int, error) {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()

	res, err := tx.ExecContext(ctx, `
		UPDATE waiting_lists
		SET status = 'DITOLAK_KAPRODI',
		    assigned_class = NULL,
		    conflict_note = ?
		WHERE course_id = ? AND status = 'MENUNGGU_KUOTA'
	`, rejectNote, courseID)
	if err != nil {
		return 0, fmt.Errorf("gagal mencatat penolakan pembukaan kelas baru: %w", err)
	}
	aff, _ := res.RowsAffected()
	if aff == 0 {
		return 0, errors.New("tidak ada antrean aktif yang menunggu untuk mata kuliah ini")
	}

	if err := insertAuditLogTx(ctx, tx, audit); err != nil {
		return 0, err
	}

	if err := tx.Commit(); err != nil {
		return 0, err
	}
	return int(aff), nil
}

func (r *kaprodiRepository) ApproveBypassKRS(ctx context.Context, studentID int, krsNumber string, audit model.AuditLogItem) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if _, err := tx.ExecContext(ctx, `UPDATE krs_items SET status = 'COMMITTED' WHERE student_id = ?`, studentID); err != nil {
		return err
	}

	res, err := tx.ExecContext(ctx, `
		UPDATE students
		SET status_krs = 'KRS_SAH',
		    jalur_pengesahan = 'Pengesahan Langsung oleh Kaprodi (Pasca-KPRS)',
		    waktu_sah = NOW(),
		    kprs_izin_status = 'NONE',
		    kprs_izin_alasan = '',
		    kprs_izin_catatan = '',
		    kprs_izin_waktu = NULL,
		    krs_number = COALESCE(NULLIF(krs_number, ''), ?)
		WHERE id = ?
	`, krsNumber, studentID)
	if err != nil {
		return err
	}
	if aff, _ := res.RowsAffected(); aff == 0 {
		return errors.New("data mahasiswa tidak ditemukan")
	}

	if err := insertAuditLogTx(ctx, tx, audit); err != nil {
		return err
	}

	return tx.Commit()
}

func insertAuditLogTx(ctx context.Context, tx *sql.Tx, audit model.AuditLogItem) error {
	_, err := tx.ExecContext(ctx, `
		INSERT INTO audit_logs (tipe, judul, kode, pic, volume, status)
		VALUES (?, ?, ?, ?, ?, ?)
	`, audit.Tipe, audit.Judul, audit.Kode, audit.PIC, audit.Volume, audit.Status)
	return err
}

func (r *kaprodiRepository) GetAuditHistory(ctx context.Context) ([]model.AuditLogItem, error) {
	rows, err := r.db.QueryContext(ctx, `
		SELECT id, tipe, judul, kode, pic, volume,
		       DATE_FORMAT(created_at, '%d %b %Y, %H:%i WIB'), status
		FROM audit_logs
		ORDER BY created_at DESC, id DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := make([]model.AuditLogItem, 0)
	for rows.Next() {
		var a model.AuditLogItem
		if err := rows.Scan(&a.ID, &a.Tipe, &a.Judul, &a.Kode, &a.PIC, &a.Volume, &a.Waktu, &a.Status); err != nil {
			return nil, err
		}
		list = append(list, a)
	}
	return list, nil
}

func (r *kaprodiRepository) ApplyAutoPlotting(ctx context.Context, updates []model.AutoPlotUpdate, audit model.AuditLogItem) error {
	if len(updates) == 0 {
		return nil
	}
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	stmt, err := tx.PrepareContext(ctx, `
		UPDATE classes
		SET pjmk_id = ?, ruang_id = ?, hari = ?, jam_mulai = ?, jam_selesai = ?
		WHERE id = ?
	`)
	if err != nil {
		return err
	}
	defer stmt.Close()

	for _, u := range updates {
		if _, err := stmt.ExecContext(ctx, u.PJMKID, u.RuangID, u.Hari, u.JamMulai+":00", u.JamSelesai+":00", u.ClassID); err != nil {
			return err
		}
	}

	if err := insertAuditLogTx(ctx, tx, audit); err != nil {
		return err
	}
	return tx.Commit()
}
