package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"math"
	"time"

	"github.com/hadinuryani/pemodelan-siakad/internal/model"
)

type KRSRepository interface {
	GetActivePeriod(ctx context.Context) (*model.AcademicPeriod, error)
	GetCourseOfferings(ctx context.Context, periodID int, semester int, includeNotOffered bool) ([]model.CourseOffering, error)
	GetStudentKRSItems(ctx context.Context, studentID int) ([]model.KRSItemDetail, error)
	GetStudentWaitingLists(ctx context.Context, studentID int) ([]model.WaitingListDetail, error)
	FindCourseByID(ctx context.Context, courseID int) (*model.CourseOffering, error)
	FindClassByID(ctx context.Context, classID int) (*model.ClassOffering, error)
	AddKRSItem(ctx context.Context, studentID int, courseID int, classID int) (int, error)
	SwapKRSClass(ctx context.Context, studentID int, courseID int, newClassID int) error
	RemoveKRSItem(ctx context.Context, krsItemID int, studentID int, resetToDraft bool) error
	AddToWaitingList(ctx context.Context, studentID int, courseID int, kelasDiminta string, conflictNote string) (*model.WaitingListDetail, error)
	RemoveFromWaitingList(ctx context.Context, waitingID int, studentID int) error
	SubmitStudentKRS(ctx context.Context, studentID int, alasanBimbingan string) error
	RequestKaprodiBypass(ctx context.Context, studentID int, reason string) error
	RequestKPRSPermission(ctx context.Context, studentID int, reason string) error
}

type krsRepository struct {
	db *sql.DB
}

func NewKRSRepository(db *sql.DB) KRSRepository {
	return &krsRepository{db: db}
}

func (r *krsRepository) GetActivePeriod(ctx context.Context) (*model.AcademicPeriod, error) {
	query := `
		SELECT id, tahun_akademik, semester, status, fase,
		       DATE_FORMAT(tanggal_mulai, '%Y-%m-%d'),
		       DATE_FORMAT(tanggal_selesai_krs, '%Y-%m-%d'),
		       DATE_FORMAT(tanggal_mulai_kprs, '%Y-%m-%d'),
		       DATE_FORMAT(tanggal_selesai, '%Y-%m-%d'),
		       is_active, COALESCE(catatan, '')
		FROM academic_periods
		WHERE is_active = TRUE
		ORDER BY id ASC
		LIMIT 1
	`
	var p model.AcademicPeriod
	err := r.db.QueryRowContext(ctx, query).Scan(
		&p.ID, &p.TahunAkademik, &p.Semester, &p.Status, &p.Fase,
		&p.TanggalMulai, &p.TanggalSelesaiKRS, &p.TanggalMulaiKPRS, &p.TanggalSelesai,
		&p.IsActive, &p.Catatan,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, fmt.Errorf("gagal mengambil periode aktif: %w", err)
	}

	targetDateStr := p.TanggalSelesai
	if p.Fase == "KRS" && p.TanggalSelesaiKRS != "" {
		targetDateStr = p.TanggalSelesaiKRS
	}
	if endDate, err := time.ParseInLocation("2006-01-02", targetDateStr, time.Local); err == nil {
		nowLocal := time.Now().In(time.Local)
		todayMidnight := time.Date(nowLocal.Year(), nowLocal.Month(), nowLocal.Day(), 0, 0, 0, 0, time.Local)
		p.SisaHari = int(math.Round(endDate.Sub(todayMidnight).Hours() / 24))
	}
	return &p, nil
}

func (r *krsRepository) GetCourseOfferings(ctx context.Context, periodID int, semester int, includeNotOffered bool) ([]model.CourseOffering, error) {
	queryCourses := `
		SELECT id, kode, nama, sks, sks_teori, sks_praktikum, semester, sifat, kurikulum,
		       COALESCE(prasyarat, '-'), COALESCE(deskripsi, ''), min_antrean_baru, status_penawaran
		FROM courses
		WHERE 1=1
	`
	var args []any
	if !includeNotOffered {
		queryCourses += ` AND status_penawaran = 'DITAWARKAN'`
	}
	if semester > 0 {
		queryCourses += ` AND semester = ?`
		args = append(args, semester)
	}
	queryCourses += ` ORDER BY semester ASC, kode ASC`

	rows, err := r.db.QueryContext(ctx, queryCourses, args...)
	if err != nil {
		return nil, fmt.Errorf("gagal mengambil penawaran matakuliah: %w", err)
	}
	defer rows.Close()

	courses := make([]model.CourseOffering, 0)
	courseMap := make(map[int]int)

	for rows.Next() {
		var c model.CourseOffering
		if err := rows.Scan(
			&c.ID, &c.Kode, &c.Nama, &c.SKS, &c.SKSTeori, &c.SKSPraktikum,
			&c.Semester, &c.Sifat, &c.Kurikulum, &c.Prasyarat, &c.Deskripsi,
			&c.MinAntreanBaru, &c.StatusPenawaran,
		); err != nil {
			return nil, fmt.Errorf("gagal scan matakuliah: %w", err)
		}
		c.Classes = make([]model.ClassOffering, 0)
		courseMap[c.ID] = len(courses)
		courses = append(courses, c)
	}

	if len(courses) == 0 {
		return courses, nil
	}

	// Hitung jumlah antrean per (course_id, kelas_diminta)
	wlCounts := make(map[string]int)
	wlRows, err := r.db.QueryContext(ctx, `
		SELECT course_id, kelas_diminta, COUNT(*)
		FROM waiting_lists
		WHERE status = 'MENUNGGU_KUOTA'
		GROUP BY course_id, kelas_diminta
	`)
	if err == nil {
		defer wlRows.Close()
		for wlRows.Next() {
			var cID, cnt int
			var kelas string
			if err := wlRows.Scan(&cID, &kelas, &cnt); err == nil {
				wlCounts[fmt.Sprintf("%d-%s", cID, kelas)] = cnt
			}
		}
	}

	// Ambil daftar mahasiswa terdaftar per class_id
	enrolledByClass := make(map[int][]model.StudentBrief)
	enRows, err := r.db.QueryContext(ctx, `
		SELECT ki.class_id, s.nim, s.nama
		FROM krs_items ki
		JOIN students s ON ki.student_id = s.id
		ORDER BY s.nim ASC
	`)
	if err == nil {
		defer enRows.Close()
		for enRows.Next() {
			var clsID int
			var sb model.StudentBrief
			if err := enRows.Scan(&clsID, &sb.NIM, &sb.Nama); err == nil {
				enrolledByClass[clsID] = append(enrolledByClass[clsID], sb)
			}
		}
	}

	queryClasses := `
		SELECT cl.id, cl.course_id, cl.nama_kelas, cl.kuota, cl.terisi,
		       cl.hari, TIME_FORMAT(cl.jam_mulai, '%H:%i'), TIME_FORMAT(cl.jam_selesai, '%H:%i'),
		       cl.ruang_id, COALESCE(cr.nama, 'Belum Ditetapkan'),
		       cl.pjmk_id, COALESCE(l.nama, 'Belum Ditetapkan')
		FROM classes cl
		LEFT JOIN classrooms cr ON cl.ruang_id = cr.id
		LEFT JOIN lecturers l ON cl.pjmk_id = l.id
		WHERE cl.period_id = ?
		ORDER BY cl.course_id ASC, cl.nama_kelas ASC
	`
	classRows, err := r.db.QueryContext(ctx, queryClasses, periodID)
	if err != nil {
		return nil, fmt.Errorf("gagal mengambil rombel kelas: %w", err)
	}
	defer classRows.Close()

	for classRows.Next() {
		var cls model.ClassOffering
		if err := classRows.Scan(
			&cls.ID, &cls.CourseID, &cls.NamaKelas, &cls.Kuota, &cls.Terisi,
			&cls.Hari, &cls.JamMulai, &cls.JamSelesai,
			&cls.RuangID, &cls.NamaRuang,
			&cls.PJMKID, &cls.NamaPJMK,
		); err != nil {
			return nil, fmt.Errorf("gagal scan rombel kelas: %w", err)
		}
		cls.Jam = fmt.Sprintf("%s - %s", cls.JamMulai, cls.JamSelesai)
		cls.SisaKuota = max(0, cls.Kuota-cls.Terisi)
		cls.Antrean = wlCounts[fmt.Sprintf("%d-%s", cls.CourseID, cls.NamaKelas)]
		if students, ok := enrolledByClass[cls.ID]; ok {
			cls.EnrolledStudents = students
		} else {
			cls.EnrolledStudents = make([]model.StudentBrief, 0)
		}

		if idx, exists := courseMap[cls.CourseID]; exists {
			courses[idx].Classes = append(courses[idx].Classes, cls)
			courses[idx].TotalAntrean += cls.Antrean
		}
	}

	return courses, nil
}

func (r *krsRepository) GetStudentKRSItems(ctx context.Context, studentID int) ([]model.KRSItemDetail, error) {
	query := `
		SELECT ki.id, ki.course_id, c.kode, c.nama, c.sks, c.semester, COALESCE(c.prasyarat, '-'),
		       ki.class_id, cl.nama_kelas, cl.hari,
		       TIME_FORMAT(cl.jam_mulai, '%H:%i'), TIME_FORMAT(cl.jam_selesai, '%H:%i'),
		       COALESCE(cr.nama, '-'), COALESCE(l.nama, '-'), ki.status
		FROM krs_items ki
		JOIN courses c ON ki.course_id = c.id
		JOIN classes cl ON ki.class_id = cl.id
		LEFT JOIN classrooms cr ON cl.ruang_id = cr.id
		LEFT JOIN lecturers l ON cl.pjmk_id = l.id
		WHERE ki.student_id = ?
		ORDER BY c.semester ASC, c.nama ASC
	`
	rows, err := r.db.QueryContext(ctx, query, studentID)
	if err != nil {
		return nil, fmt.Errorf("gagal mengambil item KRS mahasiswa: %w", err)
	}
	defer rows.Close()

	items := make([]model.KRSItemDetail, 0)
	for rows.Next() {
		var item model.KRSItemDetail
		if err := rows.Scan(
			&item.ID, &item.CourseID, &item.KodeMK, &item.NamaMK, &item.SKS, &item.Semester, &item.Prasyarat,
			&item.ClassID, &item.NamaKelas, &item.Hari,
			&item.JamMulai, &item.JamSelesai,
			&item.NamaRuang, &item.NamaDosen, &item.Status,
		); err != nil {
			return nil, fmt.Errorf("gagal scan item KRS: %w", err)
		}
		item.Jam = fmt.Sprintf("%s - %s", item.JamMulai, item.JamSelesai)
		items = append(items, item)
	}
	return items, nil
}

func (r *krsRepository) GetStudentWaitingLists(ctx context.Context, studentID int) ([]model.WaitingListDetail, error) {
	query := `
		SELECT wl.id, wl.course_id, c.kode, c.nama, c.sks,
		       wl.kelas_diminta, wl.nomor_antrean, wl.status,
		       COALESCE(wl.assigned_class, ''), COALESCE(wl.conflict_note, ''),
		       DATE_FORMAT(wl.created_at, '%d %b %Y %H:%i')
		FROM waiting_lists wl
		JOIN courses c ON wl.course_id = c.id
		WHERE wl.student_id = ?
		ORDER BY wl.created_at ASC
	`
	rows, err := r.db.QueryContext(ctx, query, studentID)
	if err != nil {
		return nil, fmt.Errorf("gagal mengambil antrean waiting list: %w", err)
	}
	defer rows.Close()

	lists := make([]model.WaitingListDetail, 0)
	for rows.Next() {
		var wl model.WaitingListDetail
		if err := rows.Scan(
			&wl.ID, &wl.CourseID, &wl.KodeMK, &wl.NamaMK, &wl.SKS,
			&wl.KelasDiminta, &wl.NomorAntrean, &wl.Status,
			&wl.AssignedClass, &wl.ConflictNote, &wl.WaktuDaftar,
		); err != nil {
			return nil, fmt.Errorf("gagal scan waiting list: %w", err)
		}
		lists = append(lists, wl)
	}
	return lists, nil
}

func (r *krsRepository) FindCourseByID(ctx context.Context, courseID int) (*model.CourseOffering, error) {
	query := `
		SELECT id, kode, nama, sks, sks_teori, sks_praktikum, semester, sifat, kurikulum,
		       COALESCE(prasyarat, '-'), COALESCE(deskripsi, ''), min_antrean_baru, status_penawaran
		FROM courses WHERE id = ?
	`
	var c model.CourseOffering
	err := r.db.QueryRowContext(ctx, query, courseID).Scan(
		&c.ID, &c.Kode, &c.Nama, &c.SKS, &c.SKSTeori, &c.SKSPraktikum,
		&c.Semester, &c.Sifat, &c.Kurikulum, &c.Prasyarat, &c.Deskripsi,
		&c.MinAntreanBaru, &c.StatusPenawaran,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return &c, nil
}

func (r *krsRepository) FindClassByID(ctx context.Context, classID int) (*model.ClassOffering, error) {
	query := `
		SELECT cl.id, cl.course_id, cl.nama_kelas, cl.kuota, cl.terisi,
		       cl.hari, TIME_FORMAT(cl.jam_mulai, '%H:%i'), TIME_FORMAT(cl.jam_selesai, '%H:%i'),
		       cl.ruang_id, COALESCE(cr.nama, '-'),
		       cl.pjmk_id, COALESCE(l.nama, '-')
		FROM classes cl
		LEFT JOIN classrooms cr ON cl.ruang_id = cr.id
		LEFT JOIN lecturers l ON cl.pjmk_id = l.id
		WHERE cl.id = ?
	`
	var cls model.ClassOffering
	err := r.db.QueryRowContext(ctx, query, classID).Scan(
		&cls.ID, &cls.CourseID, &cls.NamaKelas, &cls.Kuota, &cls.Terisi,
		&cls.Hari, &cls.JamMulai, &cls.JamSelesai,
		&cls.RuangID, &cls.NamaRuang,
		&cls.PJMKID, &cls.NamaPJMK,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	cls.Jam = fmt.Sprintf("%s - %s", cls.JamMulai, cls.JamSelesai)
	cls.SisaKuota = max(0, cls.Kuota-cls.Terisi)
	return &cls, nil
}

func (r *krsRepository) AddKRSItem(ctx context.Context, studentID int, courseID int, classID int) (int, error) {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()

	// Kunci kursi atomik: hanya berhasil jika terisi < kuota
	resUpd, err := tx.ExecContext(ctx, `UPDATE classes SET terisi = terisi + 1 WHERE id = ? AND terisi < kuota`, classID)
	if err != nil {
		return 0, fmt.Errorf("gagal memperbarui kuota kelas: %w", err)
	}
	aff, _ := resUpd.RowsAffected()
	if aff == 0 {
		return 0, errors.New("QUOTA_FULL")
	}

	res, err := tx.ExecContext(ctx, `INSERT INTO krs_items (student_id, course_id, class_id, status) VALUES (?, ?, ?, 'DRAFT')`, studentID, courseID, classID)
	if err != nil {
		return 0, fmt.Errorf("gagal menambahkan kelas ke KRS: %w", err)
	}
	itemID, _ := res.LastInsertId()

	// Jika mahasiswa berstatus KRS_SAH (misal saat masa KPRS menambah MK), status di-reset ke DRAFT agar diajukan kembali ke DPA
	if _, err := tx.ExecContext(ctx, `UPDATE students SET status_krs = 'DRAFT', jalur_pengesahan = NULL, waktu_sah = NULL WHERE id = ? AND status_krs = 'KRS_SAH'`, studentID); err != nil {
		return 0, fmt.Errorf("gagal mereset status KRS ke DRAFT: %w", err)
	}

	if err := tx.Commit(); err != nil {
		return 0, err
	}
	return int(itemID), nil
}

func (r *krsRepository) SwapKRSClass(ctx context.Context, studentID int, courseID int, newClassID int) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var itemID, oldClassID int
	err = tx.QueryRowContext(ctx, `SELECT id, class_id FROM krs_items WHERE student_id = ? AND course_id = ? LIMIT 1`, studentID, courseID).Scan(&itemID, &oldClassID)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return errors.New("mata kuliah belum ada di daftar pilihan KRS")
		}
		return err
	}
	if oldClassID == newClassID {
		return nil
	}

	resNew, err := tx.ExecContext(ctx, `UPDATE classes SET terisi = terisi + 1 WHERE id = ? AND terisi < kuota`, newClassID)
	if err != nil {
		return err
	}
	if aff, _ := resNew.RowsAffected(); aff == 0 {
		return errors.New("QUOTA_FULL")
	}

	if _, err := tx.ExecContext(ctx, `UPDATE classes SET terisi = GREATEST(0, terisi - 1) WHERE id = ?`, oldClassID); err != nil {
		return err
	}

	if _, err := tx.ExecContext(ctx, `UPDATE krs_items SET class_id = ?, status = 'DRAFT' WHERE id = ?`, newClassID, itemID); err != nil {
		return err
	}

	// Jika mahasiswa berstatus KRS_SAH (misal saat masa KPRS berganti kelas), status di-reset ke DRAFT agar disahkan ulang oleh DPA
	if _, err := tx.ExecContext(ctx, `UPDATE students SET status_krs = 'DRAFT', jalur_pengesahan = NULL, waktu_sah = NULL WHERE id = ? AND status_krs = 'KRS_SAH'`, studentID); err != nil {
		return fmt.Errorf("gagal mereset status KRS ke DRAFT: %w", err)
	}

	return tx.Commit()
}

func (r *krsRepository) RemoveKRSItem(ctx context.Context, krsItemID int, studentID int, resetToDraft bool) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var classID int
	err = tx.QueryRowContext(ctx, `SELECT class_id FROM krs_items WHERE id = ? AND student_id = ?`, krsItemID, studentID).Scan(&classID)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return errors.New("item KRS tidak ditemukan")
		}
		return err
	}

	if _, err := tx.ExecContext(ctx, `DELETE FROM krs_items WHERE id = ? AND student_id = ?`, krsItemID, studentID); err != nil {
		return fmt.Errorf("gagal menghapus item KRS: %w", err)
	}

	if _, err := tx.ExecContext(ctx, `UPDATE classes SET terisi = GREATEST(0, terisi - 1) WHERE id = ?`, classID); err != nil {
		return fmt.Errorf("gagal mengembalikan kuota kelas: %w", err)
	}

	var remaining int
	_ = tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM krs_items WHERE student_id = ?`, studentID).Scan(&remaining)
	if remaining == 0 || resetToDraft {
		_, _ = tx.ExecContext(ctx, `UPDATE students SET status_krs = 'DRAFT', jalur_pengesahan = NULL, waktu_sah = NULL WHERE id = ?`, studentID)
	}

	return tx.Commit()
}

func (r *krsRepository) AddToWaitingList(ctx context.Context, studentID int, courseID int, kelasDiminta string, conflictNote string) (*model.WaitingListDetail, error) {
	// Bersihkan entry lama jika sebelumnya pernah DIBATALKAN atau BENTROK agar unique key (student_id, course_id) bersih
	_, _ = r.db.ExecContext(ctx, `DELETE FROM waiting_lists WHERE student_id = ? AND course_id = ? AND status != 'MENUNGGU_KUOTA'`, studentID, courseID)

	var count int
	if err := r.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM waiting_lists WHERE course_id = ? AND kelas_diminta = ? AND status = 'MENUNGGU_KUOTA'`, courseID, kelasDiminta).Scan(&count); err != nil {
		return nil, err
	}
	nextQueue := count + 1

	res, err := r.db.ExecContext(ctx, `
		INSERT INTO waiting_lists (student_id, course_id, kelas_diminta, nomor_antrean, status, conflict_note)
		VALUES (?, ?, ?, ?, 'MENUNGGU_KUOTA', ?)
	`, studentID, courseID, kelasDiminta, nextQueue, conflictNote)
	if err != nil {
		return nil, fmt.Errorf("gagal mendaftarkan antrean: %w", err)
	}
	id, _ := res.LastInsertId()

	return &model.WaitingListDetail{
		ID:           int(id),
		CourseID:     courseID,
		KelasDiminta: kelasDiminta,
		NomorAntrean: nextQueue,
		Status:       "MENUNGGU_KUOTA",
		ConflictNote: conflictNote,
		WaktuDaftar:  time.Now().Format("02 Jan 2006 15:04"),
	}, nil
}

func (r *krsRepository) RemoveFromWaitingList(ctx context.Context, waitingID int, studentID int) error {
	res, err := r.db.ExecContext(ctx, `DELETE FROM waiting_lists WHERE id = ? AND student_id = ?`, waitingID, studentID)
	if err != nil {
		return err
	}
	if aff, _ := res.RowsAffected(); aff == 0 {
		return errors.New("antrean tidak ditemukan")
	}
	return nil
}

func (r *krsRepository) SubmitStudentKRS(ctx context.Context, studentID int, alasanBimbingan string) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if _, err := tx.ExecContext(ctx, `UPDATE krs_items SET status = 'COMMITTED' WHERE student_id = ?`, studentID); err != nil {
		return err
	}

	_, err = tx.ExecContext(ctx, `
		UPDATE students
		SET status_krs = 'MENUNGGU_DPA',
		    waktu_pengajuan = NOW(),
		    jalur_pengesahan = NULL,
		    waktu_sah = NULL,
		    alasan_bimbingan = ?,
		    catatan_revisi = '',
		    revisi_courses = '[]'
		WHERE id = ?
	`, alasanBimbingan, studentID)
	if err != nil {
		return err
	}

	return tx.Commit()
}

func (r *krsRepository) RequestKaprodiBypass(ctx context.Context, studentID int, reason string) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if _, err := tx.ExecContext(ctx, `UPDATE krs_items SET status = 'COMMITTED' WHERE student_id = ?`, studentID); err != nil {
		return err
	}

	_, err = tx.ExecContext(ctx, `
		UPDATE students
		SET status_krs = 'ESKALASI_KAPRODI',
		    waktu_pengajuan = COALESCE(waktu_pengajuan, NOW()),
		    alasan_escalation = ?
		WHERE id = ?
	`, reason, studentID)
	if err != nil {
		return err
	}

	return tx.Commit()
}

func (r *krsRepository) RequestKPRSPermission(ctx context.Context, studentID int, reason string) error {
	res, err := r.db.ExecContext(ctx, `
		UPDATE students
		SET kprs_izin_status = 'MENUNGGU_IZIN',
		    kprs_izin_alasan = ?,
		    kprs_izin_catatan = '',
		    kprs_izin_waktu = NOW()
		WHERE id = ? AND status_krs = 'KRS_SAH'
	`, reason, studentID)
	if err != nil {
		return fmt.Errorf("gagal mengajukan izin KPRS: %w", err)
	}
	if aff, _ := res.RowsAffected(); aff == 0 {
		return errors.New("permohonan izin KPRS hanya berlaku untuk berkas KRS yang sudah Sah")
	}
	return nil
}
