CREATE TABLE IF NOT EXISTS waiting_lists (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    course_id INT NOT NULL,
    kelas_diminta VARCHAR(5) NOT NULL,
    nomor_antrean INT NOT NULL,
    status ENUM('MENUNGGU_KUOTA', 'TERDAFTAR_OTOMATIS', 'BENTROK_JADWAL_SKS', 'DIBATALKAN') NOT NULL DEFAULT 'MENUNGGU_KUOTA',
    assigned_class VARCHAR(5) NULL,
    conflict_note TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_waiting_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT fk_waiting_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
    CONSTRAINT uq_student_waiting_course UNIQUE (student_id, course_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;