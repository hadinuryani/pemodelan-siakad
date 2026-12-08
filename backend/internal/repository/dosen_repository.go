package repository

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
)

type DosenRepository interface {
	ApproveKRS(ctx context.Context, studentID int, jalurPengesahan string, krsNumber string) error
	RequestRevision(ctx context.Context, studentID int, catatan string, revisiCourses []string) error
	DecideKPRSPermission(ctx context.Context, studentID int, approved bool, catatan string) error
}

type dosenRepository struct {
	db *sql.DB
}

func NewDosenRepository(db *sql.DB) DosenRepository {
	return &dosenRepository{db: db}
}

func (r *dosenRepository) ApproveKRS(ctx context.Context, studentID int, jalurPengesahan string, krsNumber string) error {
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
		    jalur_pengesahan = ?,
		    waktu_sah = NOW(),
		    catatan_revisi = '',
		    revisi_courses = '[]',
		    kprs_izin_status = 'NONE',
		    kprs_izin_alasan = '',
		    kprs_izin_catatan = '',
		    kprs_izin_waktu = NULL,
		    krs_number = COALESCE(NULLIF(krs_number, ''), ?)
		WHERE id = ?
	`, jalurPengesahan, krsNumber, studentID)
	if err != nil {
		return err
	}
	if aff, _ := res.RowsAffected(); aff == 0 {
		return errors.New("data mahasiswa tidak ditemukan")
	}

	return tx.Commit()
}

func (r *dosenRepository) RequestRevision(ctx context.Context, studentID int, catatan string, revisiCourses []string) error {
	if revisiCourses == nil {
		revisiCourses = make([]string, 0)
	}
	coursesJSON, _ := json.Marshal(revisiCourses)

	res, err := r.db.ExecContext(ctx, `
		UPDATE students
		SET status_krs = 'REVISI_DPA',
		    jalur_pengesahan = NULL,
		    waktu_sah = NULL,
		    catatan_revisi = ?,
		    revisi_courses = ?
		WHERE id = ?
	`, catatan, string(coursesJSON), studentID)
	if err != nil {
		return err
	}
	if aff, _ := res.RowsAffected(); aff == 0 {
		return errors.New("data mahasiswa tidak ditemukan")
	}
	return nil
}

func (r *dosenRepository) DecideKPRSPermission(ctx context.Context, studentID int, approved bool, catatan string) error {
	status := "DITOLAK"
	if approved {
		status = "DIIZINKAN"
	}
	res, err := r.db.ExecContext(ctx, `
		UPDATE students
		SET kprs_izin_status = ?,
		    kprs_izin_catatan = ?,
		    kprs_izin_waktu = NOW()
		WHERE id = ? AND status_krs = 'KRS_SAH'
	`, status, catatan, studentID)
	if err != nil {
		return fmt.Errorf("gagal menyimpan keputusan izin KPRS: %w", err)
	}
	if aff, _ := res.RowsAffected(); aff == 0 {
		return errors.New("data mahasiswa tidak ditemukan atau status KRS bukan KRS Sah")
	}
	return nil
}
