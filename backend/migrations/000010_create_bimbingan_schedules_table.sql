CREATE TABLE IF NOT EXISTS bimbingan_schedules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dpa_id INT NOT NULL,
    hari ENUM('Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu') NOT NULL,
    tanggal DATE NOT NULL,
    jam_mulai TIME NOT NULL,
    jam_selesai TIME NOT NULL,
    mode ENUM('Tatap Muka', 'Online / Virtual') NOT NULL DEFAULT 'Tatap Muka',
    lokasi VARCHAR(150) DEFAULT '',
    link_meet VARCHAR(255) DEFAULT '',
    kuota INT NOT NULL DEFAULT 5,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_schedules_dpa FOREIGN KEY (dpa_id) REFERENCES lecturers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;