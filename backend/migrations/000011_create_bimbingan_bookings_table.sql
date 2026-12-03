CREATE TABLE IF NOT EXISTS bimbingan_bookings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    schedule_id INT NOT NULL,
    student_id INT NOT NULL,
    topik VARCHAR(255) NOT NULL DEFAULT '',
    status ENUM('TERDAFTAR', 'SELESAI', 'BATAL') NOT NULL DEFAULT 'TERDAFTAR',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_bookings_schedule FOREIGN KEY (schedule_id) REFERENCES bimbingan_schedules(id) ON DELETE CASCADE,
    CONSTRAINT fk_bookings_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    CONSTRAINT uq_schedule_student UNIQUE (schedule_id, student_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;