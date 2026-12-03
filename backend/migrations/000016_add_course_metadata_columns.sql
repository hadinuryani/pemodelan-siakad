ALTER TABLE courses
    ADD COLUMN sifat ENUM('Wajib', 'Pilihan') NOT NULL DEFAULT 'Wajib' AFTER semester,
    ADD COLUMN kurikulum VARCHAR(80) NOT NULL DEFAULT 'Kurikulum 2022' AFTER sifat,
    ADD COLUMN sks_teori INT NOT NULL DEFAULT 3 AFTER sks,
    ADD COLUMN sks_praktikum INT NOT NULL DEFAULT 0 AFTER sks_teori,
    ADD COLUMN deskripsi TEXT NULL AFTER prasyarat;
