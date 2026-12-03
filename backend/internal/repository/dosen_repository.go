package repository

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
)

type DosenRepository interface {
	ApproveKRS(ctx context.Context, studentID int, jalurPengesahan string, krsNumber string) error
	RequestRevision(ctx context.Context, studentID int, catatan string, revisiCourses []string) error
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
