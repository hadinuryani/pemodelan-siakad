ALTER TABLE students
    ADD COLUMN kprs_izin_status ENUM('NONE', 'MENUNGGU_IZIN', 'DIIZINKAN', 'DITOLAK') NOT NULL DEFAULT 'NONE' AFTER krs_number,
    ADD COLUMN kprs_izin_alasan TEXT NULL AFTER kprs_izin_status,
    ADD COLUMN kprs_izin_catatan TEXT NULL AFTER kprs_izin_alasan,
    ADD COLUMN kprs_izin_waktu DATETIME NULL AFTER kprs_izin_catatan;
