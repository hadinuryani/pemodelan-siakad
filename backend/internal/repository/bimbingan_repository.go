package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	"github.com/hadinuryani/pemodelan-siakad/internal/model"
)

type BimbinganRepository interface {
	GetSchedulesByDPAID(ctx context.Context, dpaID int) ([]model.BimbinganSchedule, error)
	FindScheduleByID(ctx context.Context, scheduleID int) (*model.BimbinganSchedule, error)
	CreateSchedule(ctx context.Context, dpaID int, req model.CreateBimbinganRequest) (*model.BimbinganSchedule, error)
	UpdateSchedule(ctx context.Context, scheduleID int, dpaID int, req model.CreateBimbinganRequest) error
	DeleteSchedule(ctx context.Context, scheduleID int, dpaID int) error
	BookSlot(ctx context.Context, scheduleID int, studentID int, topik string) error
	CancelBooking(ctx context.Context, scheduleID int, studentID int) error
}

type bimbinganRepository struct {
	db *sql.DB
}

func NewBimbinganRepository(db *sql.DB) BimbinganRepository {
	return &bimbinganRepository{db: db}
}

func (r *bimbinganRepository) GetSchedulesByDPAID(ctx context.Context, dpaID int) ([]model.BimbinganSchedule, error) {
	query := `
		SELECT bs.id, bs.dpa_id, COALESCE(l.nama, ''), COALESCE(l.nidn, ''),
		       bs.hari, DATE_FORMAT(bs.tanggal, '%Y-%m-%d'),
		       TIME_FORMAT(bs.jam_mulai, '%H:%i'), TIME_FORMAT(bs.jam_selesai, '%H:%i'),
		       bs.mode, COALESCE(bs.lokasi, ''), COALESCE(bs.link_meet, ''), bs.kuota,
		       DATE_FORMAT(bs.updated_at, '%d %b %Y, %H:%i WIB')
		FROM bimbingan_schedules bs
		JOIN lecturers l ON bs.dpa_id = l.id
		WHERE bs.dpa_id = ?
		ORDER BY bs.tanggal ASC, bs.jam_mulai ASC
	`
	rows, err := r.db.QueryContext(ctx, query, dpaID)
	if err != nil {
		return nil, fmt.Errorf("gagal mengambil jadwal bimbingan: %w", err)
	}
	defer rows.Close()

	schedules := make([]model.BimbinganSchedule, 0)
	schedMap := make(map[int]int)

	for rows.Next() {
		var s model.BimbinganSchedule
		if err := rows.Scan(
			&s.ID, &s.DPAID, &s.DosenNama, &s.DosenNIP,
			&s.Hari, &s.Tanggal, &s.JamMulai, &s.JamSelesai,
			&s.Mode, &s.Lokasi, &s.LinkMeet, &s.Kuota, &s.SyncedAt,
		); err != nil {
			return nil, err
		}
		s.IsSynced = true
		s.Terdaftar = make([]model.BimbinganBookingItem, 0)
		schedMap[s.ID] = len(schedules)
		schedules = append(schedules, s)
	}

	if len(schedules) == 0 {
		return schedules, nil
	}

	bookQuery := `
		SELECT bb.id, bb.schedule_id, bb.student_id, st.nim, st.nama,
		       COALESCE(bb.topik, ''), bb.status,
		       DATE_FORMAT(bb.created_at, '%d %b %H:%i WIB')
		FROM bimbingan_bookings bb
		JOIN bimbingan_schedules bs ON bb.schedule_id = bs.id
		JOIN students st ON bb.student_id = st.id
		WHERE bs.dpa_id = ? AND bb.status != 'BATAL'
		ORDER BY bb.created_at ASC
	`
	bRows, err := r.db.QueryContext(ctx, bookQuery, dpaID)
	if err != nil {
		return nil, err
	}
	defer bRows.Close()

	for bRows.Next() {
		var b model.BimbinganBookingItem
		var schedID int
		if err := bRows.Scan(&b.ID, &schedID, &b.StudentID, &b.NIM, &b.Nama, &b.Topik, &b.Status, &b.WaktuDaftar); err != nil {
			return nil, err
		}
		if idx, ok := schedMap[schedID]; ok {
			schedules[idx].Terdaftar = append(schedules[idx].Terdaftar, b)
		}
	}

	return schedules, nil
}

func (r *bimbinganRepository) FindScheduleByID(ctx context.Context, scheduleID int) (*model.BimbinganSchedule, error) {
	query := `
		SELECT bs.id, bs.dpa_id, COALESCE(l.nama, ''), COALESCE(l.nidn, ''),
		       bs.hari, DATE_FORMAT(bs.tanggal, '%Y-%m-%d'),
		       TIME_FORMAT(bs.jam_mulai, '%H:%i'), TIME_FORMAT(bs.jam_selesai, '%H:%i'),
		       bs.mode, COALESCE(bs.lokasi, ''), COALESCE(bs.link_meet, ''), bs.kuota,
		       DATE_FORMAT(bs.updated_at, '%d %b %Y, %H:%i WIB')
		FROM bimbingan_schedules bs
		JOIN lecturers l ON bs.dpa_id = l.id
		WHERE bs.id = ?
		LIMIT 1
	`
	var s model.BimbinganSchedule
	err := r.db.QueryRowContext(ctx, query, scheduleID).Scan(
		&s.ID, &s.DPAID, &s.DosenNama, &s.DosenNIP,
		&s.Hari, &s.Tanggal, &s.JamMulai, &s.JamSelesai,
		&s.Mode, &s.Lokasi, &s.LinkMeet, &s.Kuota, &s.SyncedAt,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	s.IsSynced = true
	return &s, nil
}

func (r *bimbinganRepository) CreateSchedule(ctx context.Context, dpaID int, req model.CreateBimbinganRequest) (*model.BimbinganSchedule, error) {
	res, err := r.db.ExecContext(ctx, `
		INSERT INTO bimbingan_schedules (dpa_id, hari, tanggal, jam_mulai, jam_selesai, mode, lokasi, link_meet, kuota)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
	`, dpaID, req.Hari, req.Tanggal, req.JamMulai+":00", req.JamSelesai+":00", req.Mode, req.Lokasi, req.LinkMeet, req.Kuota)
	if err != nil {
		return nil, fmt.Errorf("gagal membuat jadwal bimbingan: %w", err)
	}
	id, _ := res.LastInsertId()
	return r.FindScheduleByID(ctx, int(id))
}

func (r *bimbinganRepository) UpdateSchedule(ctx context.Context, scheduleID int, dpaID int, req model.CreateBimbinganRequest) error {
	var bookedCount int
	_ = r.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM bimbingan_bookings WHERE schedule_id = ? AND status != 'BATAL'`, scheduleID).Scan(&bookedCount)
	kuota := max(bookedCount, req.Kuota)

	res, err := r.db.ExecContext(ctx, `
		UPDATE bimbingan_schedules
		SET hari = ?, tanggal = ?, jam_mulai = ?, jam_selesai = ?, mode = ?, lokasi = ?, link_meet = ?, kuota = ?
		WHERE id = ? AND dpa_id = ?
	`, req.Hari, req.Tanggal, req.JamMulai+":00", req.JamSelesai+":00", req.Mode, req.Lokasi, req.LinkMeet, kuota, scheduleID, dpaID)
	if err != nil {
		return err
	}
	if aff, _ := res.RowsAffected(); aff == 0 {
		return errors.New("jadwal bimbingan tidak ditemukan")
	}
	return nil
}

func (r *bimbinganRepository) DeleteSchedule(ctx context.Context, scheduleID int, dpaID int) error {
	res, err := r.db.ExecContext(ctx, `DELETE FROM bimbingan_schedules WHERE id = ? AND dpa_id = ?`, scheduleID, dpaID)
	if err != nil {
		return err
	}
	if aff, _ := res.RowsAffected(); aff == 0 {
		return errors.New("jadwal bimbingan tidak ditemukan")
	}
	return nil
}

func (r *bimbinganRepository) BookSlot(ctx context.Context, scheduleID int, studentID int, topik string) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var kuota int
	err = tx.QueryRowContext(ctx, `SELECT kuota FROM bimbingan_schedules WHERE id = ? FOR UPDATE`, scheduleID).Scan(&kuota)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return errors.New("slot jadwal bimbingan tidak ditemukan")
		}
		return err
	}

	var existing int
	_ = tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM bimbingan_bookings WHERE schedule_id = ? AND student_id = ? AND status != 'BATAL'`, scheduleID, studentID).Scan(&existing)
	if existing > 0 {
		return errors.New("Anda sudah terdaftar pada sesi bimbingan ini")
	}

	var booked int
	_ = tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM bimbingan_bookings WHERE schedule_id = ? AND status != 'BATAL'`, scheduleID).Scan(&booked)
	if booked >= kuota {
		return errors.New("kuota sesi bimbingan ini sudah penuh")
	}

	_, _ = tx.ExecContext(ctx, `DELETE FROM bimbingan_bookings WHERE schedule_id = ? AND student_id = ? AND status = 'BATAL'`, scheduleID, studentID)

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO bimbingan_bookings (schedule_id, student_id, topik, status)
		VALUES (?, ?, ?, 'TERDAFTAR')
	`, scheduleID, studentID, topik); err != nil {
		return err
	}

	return tx.Commit()
}

func (r *bimbinganRepository) CancelBooking(ctx context.Context, scheduleID int, studentID int) error {
	res, err := r.db.ExecContext(ctx, `DELETE FROM bimbingan_bookings WHERE schedule_id = ? AND student_id = ?`, scheduleID, studentID)
	if err != nil {
		return err
	}
	if aff, _ := res.RowsAffected(); aff == 0 {
		return errors.New("reservasi bimbingan tidak ditemukan")
	}
	return nil
}
