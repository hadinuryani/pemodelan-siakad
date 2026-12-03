package main

import (
	"database/sql"
	"flag"
	"fmt"
	"log"
	"strings"

	"github.com/hadinuryani/pemodelan-siakad/internal/config"
	"github.com/hadinuryani/pemodelan-siakad/internal/database"
	"golang.org/x/crypto/bcrypt"
)

func main() {
	resetSim := flag.Bool("reset", false, "Reset transaksi simulasi (KRS, antrean, bimbingan, audit) ke kondisi awal Pra-KRS kosongan")
	flag.Parse()

	fmt.Println("Memulai database seeder...")

	cfg := config.Load()
	db, err := database.Connect(cfg)
	if err != nil {
		log.Fatalf("Gagal terhubung ke database: %v", err)
	}
	defer db.Close()

	defaultPassword := "password123"
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(defaultPassword), bcrypt.DefaultCost)
	if err != nil {
		log.Fatalf("Gagal hashing password default: %v", err)
	}
	passwordHash := string(hashedPassword)

	fmt.Println("✓ Database terhubung & default password di-hash")

	if *resetSim {
		if err := resetSimulationState(db); err != nil {
			log.Fatalf("Gagal reset state simulasi: %v", err)
		}
		fmt.Println("✓ State transaksi simulasi berhasil di-reset ke kondisi Pra-KRS kosongan")
	}

	periodID, err := seedAcademicPeriod(db)
	if err != nil {
		log.Fatalf("Gagal seed periode akademik: %v", err)
	}
	fmt.Printf("✓ Periode akademik aktif siap (ID: %d)\n", periodID)

	if err := seedClassrooms(db); err != nil {
		log.Fatalf("Gagal seed ruangan kelas: %v", err)
	}
	fmt.Println("✓ Ruangan kelas berhasil di-seed")

	if err := seedCourses(db); err != nil {
		log.Fatalf("Gagal seed mata kuliah: %v", err)
	}
	fmt.Printf("✓ %d Mata kuliah kurikulum 2022 berhasil di-seed\n", len(courseSeeds))

	if err := seedLecturers(db, passwordHash); err != nil {
		log.Fatalf("Gagal seed dosen & kaprodi: %v", err)
	}
	fmt.Printf("✓ %d Dosen & Kaprodi berhasil di-seed (Akun & Profil)\n", len(lecturerSeeds))

	if err := seedStudents(db, passwordHash); err != nil {
		log.Fatalf("Gagal seed mahasiswa: %v", err)
	}
	fmt.Printf("✓ %d Mahasiswa berhasil di-seed (Akun & Profil + DPA)\n", len(studentSeeds))

	if err := seedClasses(db, periodID); err != nil {
		log.Fatalf("Gagal seed jadwal kelas: %v", err)
	}

	if err := seedDemoScenarios(db, periodID); err != nil {
		log.Fatalf("Gagal seed skenario BPMN demo: %v", err)
	}

	fmt.Println("=== Seeder Selesai dengan Sukses! ===")
}

func resetSimulationState(db *sql.DB) error {
	stmts := []string{
		"DELETE FROM krs_items",
		"DELETE FROM waiting_lists",
		"DELETE FROM bimbingan_bookings",
		"DELETE FROM bimbingan_schedules",
		"DELETE FROM audit_logs",
		"UPDATE classes SET terisi = 0, kuota = 40",
		`UPDATE students SET
			status_krs = 'DRAFT',
			jalur_pengesahan = NULL,
			waktu_pengajuan = NULL,
			waktu_sah = NULL,
			catatan_revisi = NULL,
			alasan_bimbingan = NULL,
			alasan_escalation = NULL,
			revisi_courses = NULL,
			krs_number = NULL`,
		"UPDATE academic_periods SET status = 'BELUM_DIBUKA', fase = 'PRA_KRS' WHERE is_active = TRUE",
	}
	for _, q := range stmts {
		if _, err := db.Exec(q); err != nil {
			return fmt.Errorf("query %q: %w", q, err)
		}
	}
	return nil
}

func seedAcademicPeriod(db *sql.DB) (int64, error) {
	// Bersihkan duplikat jika ada lebih dari 1 baris periode dari seeder sebelumnya
	var existingID int64
	err := db.QueryRow("SELECT id FROM academic_periods ORDER BY id ASC LIMIT 1").Scan(&existingID)
	if err == nil && existingID > 0 {
		_, _ = db.Exec("DELETE FROM academic_periods WHERE id > ?", existingID)
		_, _ = db.Exec("UPDATE academic_periods SET is_active = TRUE WHERE id = ?", existingID)
		return existingID, nil
	}

	query := `
		INSERT INTO academic_periods (tahun_akademik, semester, status, fase, tanggal_mulai, tanggal_selesai_krs, tanggal_mulai_kprs, tanggal_selesai, is_active, catatan)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`
	res, err := db.Exec(query, "2024/2025", "Ganjil", "BELUM_DIBUKA", "PRA_KRS",
		"2024-09-01", "2024-09-14", "2024-09-15", "2024-09-22", true,
		"Periode Pra-KRS Semester Ganjil 2024/2025 Prodi S1 Teknik Informatika UTM",
	)
	if err != nil {
		return 0, err
	}

	return res.LastInsertId()
}

func seedClassrooms(db *sql.DB) error {
	type roomSeed struct {
		kode      string
		nama      string
		kapasitas int
		lokasi    string
	}
	var rooms []roomSeed
	for floor := 2; floor <= 4; floor++ {
		for num := 1; num <= 8; num++ {
			codeNum := floor*100 + num
			rooms = append(rooms, roomSeed{
				kode:      fmt.Sprintf("R-%d", codeNum),
				nama:      fmt.Sprintf("Ruang Kuliah Teori %d", codeNum),
				kapasitas: 50,
				lokasi:    fmt.Sprintf("Gedung Teknik Informatika Lt. %d", floor),
			})
		}
	}
	rooms = append(rooms,
		roomSeed{"LAB-KOMP-1", "Laboratorium Komputer 1", 40, "Gedung Teknik Informatika Lt. 2"},
		roomSeed{"LAB-KOMP-2", "Laboratorium Komputer 2", 40, "Gedung Teknik Informatika Lt. 2"},
		roomSeed{"LAB-KOMP-3", "Laboratorium Komputer 3", 40, "Gedung Teknik Informatika Lt. 2"},
	)
	stmt, err := db.Prepare(`
		INSERT INTO classrooms (kode, nama, kapasitas, lokasi)
		VALUES (?, ?, ?, ?)
		ON DUPLICATE KEY UPDATE nama=VALUES(nama), kapasitas=VALUES(kapasitas), lokasi=VALUES(lokasi);
	`)
	if err != nil {
		return err
	}
	defer stmt.Close()

	for _, r := range rooms {
		if _, err := stmt.Exec(r.kode, r.nama, r.kapasitas, r.lokasi); err != nil {
			return err
		}
	}
	return nil
}

func seedCourses(db *sql.DB) error {
	stmt, err := db.Prepare(`
		INSERT INTO courses (kode, nama, sks, sks_teori, sks_praktikum, semester, sifat, kurikulum, prasyarat, deskripsi, status_penawaran)
		VALUES (?, ?, ?, ?, ?, ?, ?, 'Kurikulum 2022 (OBE)', ?, ?, ?)
		ON DUPLICATE KEY UPDATE
			nama=VALUES(nama),
			sks=VALUES(sks),
			sks_teori=VALUES(sks_teori),
			sks_praktikum=VALUES(sks_praktikum),
			semester=VALUES(semester),
			sifat=VALUES(sifat),
			kurikulum=VALUES(kurikulum),
			prasyarat=VALUES(prasyarat);
	`)
	if err != nil {
		return err
	}
	defer stmt.Close()

	for _, c := range courseSeeds {
		sksTeori := c.SKS
		sksPrak := 0
		if strings.Contains(c.Nama, "(P)") {
			sksPrak = 1
			sksTeori = c.SKS - 1
			if sksTeori < 1 {
				sksTeori = 1
			}
		}
		sifat := "Wajib"
		if c.Semester >= 6 {
			sifat = "Pilihan"
		}
		// Periode aktif default adalah Ganjil: semester ganjil (1,3,5,7) ditawarkan, semester genap (2,4,6,8) non-aktif hingga dibuka Kaprodi
		status := "TIDAK_DITAWARKAN"
		if c.Semester%2 == 1 {
			status = "DITAWARKAN"
		}
		prasyarat := c.Prasyarat
		if prasyarat == "" {
			prasyarat = "-"
		}
		deskripsi := fmt.Sprintf("Mata kuliah %s pada Program Studi S1 Teknik Informatika UTM (Semester %d).", c.Nama, c.Semester)

		if _, err := stmt.Exec(c.Kode, c.Nama, c.SKS, sksTeori, sksPrak, c.Semester, sifat, prasyarat, deskripsi, status); err != nil {
			return err
		}
	}
	return nil
}

func seedLecturers(db *sql.DB, passwordHash string) error {
	userStmt, err := db.Prepare(`
		INSERT INTO users (username, password_hash, role)
		VALUES (?, ?, ?)
		ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash), role=VALUES(role);
	`)
	if err != nil {
		return err
	}
	defer userStmt.Close()

	lecturerStmt, err := db.Prepare(`
		INSERT INTO lecturers (user_id, nidn, nama, gelar, email, jabatan)
		VALUES (?, ?, ?, ?, ?, ?)
		ON DUPLICATE KEY UPDATE nama=VALUES(nama), gelar=VALUES(gelar), email=VALUES(email), jabatan=VALUES(jabatan);
	`)
	if err != nil {
		return err
	}
	defer lecturerStmt.Close()

	for _, l := range lecturerSeeds {
		role := "dosen"
		if l.IsKaprodi {
			role = "kaprodi"
		}

		if _, err := userStmt.Exec(l.NIP, passwordHash, role); err != nil {
			return fmt.Errorf("gagal insert user dosen %s: %w", l.NIP, err)
		}

		var userID int
		if err := db.QueryRow("SELECT id FROM users WHERE username = ?", l.NIP).Scan(&userID); err != nil {
			return fmt.Errorf("gagal ambil user_id dosen %s: %w", l.NIP, err)
		}

		email := fmt.Sprintf("%s@trunojoyo.ac.id", l.NIP)
		if _, err := lecturerStmt.Exec(userID, l.NIP, l.Nama, l.Gelar, email, l.Jabatan); err != nil {
			return fmt.Errorf("gagal insert profil dosen %s: %w", l.Nama, err)
		}
	}
	return nil
}

func seedStudents(db *sql.DB, passwordHash string) error {
	rows, err := db.Query("SELECT id FROM lecturers ORDER BY id ASC")
	if err != nil {
		return fmt.Errorf("gagal query dosen untuk DPA: %w", err)
	}
	defer rows.Close()

	var lecturerIDs []int
	for rows.Next() {
		var id int
		if err := rows.Scan(&id); err != nil {
			return err
		}
		lecturerIDs = append(lecturerIDs, id)
	}

	if len(lecturerIDs) == 0 {
		return fmt.Errorf("tidak ada dosen terdaftar untuk dijadikan DPA")
	}

	userStmt, err := db.Prepare(`
		INSERT INTO users (username, password_hash, role)
		VALUES (?, ?, 'mahasiswa')
		ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash), role='mahasiswa';
	`)
	if err != nil {
		return err
	}
	defer userStmt.Close()

	studentStmt, err := db.Prepare(`
		INSERT INTO students (user_id, nim, nama, angkatan, semester, prodi, dpa_id, sks_maks, status_krs)
		VALUES (?, ?, ?, 2024, 1, 'S1 Teknik Informatika', ?, 20, 'DRAFT')
		ON DUPLICATE KEY UPDATE nama=VALUES(nama), dpa_id=VALUES(dpa_id);
	`)
	if err != nil {
		return err
	}
	defer studentStmt.Close()

	for i, s := range studentSeeds {
		if _, err := userStmt.Exec(s.NIM, passwordHash); err != nil {
			return fmt.Errorf("gagal insert user mahasiswa %s: %w", s.NIM, err)
		}

		var userID int
		if err := db.QueryRow("SELECT id FROM users WHERE username = ?", s.NIM).Scan(&userID); err != nil {
			return fmt.Errorf("gagal ambil user_id mahasiswa %s: %w", s.NIM, err)
		}

		dpaID := lecturerIDs[i%len(lecturerIDs)]
		if _, err := studentStmt.Exec(userID, s.NIM, s.Nama, dpaID); err != nil {
			return fmt.Errorf("gagal insert profil mahasiswa %s: %w", s.Nama, err)
		}
	}
	return nil
}

// Seed kelas A, B, C untuk seluruh mata kuliah semester ganjil (1, 3, 5, 7)
func seedClasses(db *sql.DB, periodID int64) error {
	courseRows, err := db.Query("SELECT id, kode FROM courses WHERE semester IN (1, 3, 5, 7) ORDER BY semester ASC, id ASC")
	if err != nil {
		return fmt.Errorf("gagal query mata kuliah semester ganjil: %w", err)
	}
	defer courseRows.Close()

	type courseItem struct {
		id   int
		kode string
	}
	var oddCourses []courseItem
	for courseRows.Next() {
		var c courseItem
		if err := courseRows.Scan(&c.id, &c.kode); err != nil {
			return err
		}
		oddCourses = append(oddCourses, c)
	}

	roomRows, err := db.Query("SELECT id FROM classrooms ORDER BY id ASC")
	if err != nil {
		return fmt.Errorf("gagal query classrooms: %w", err)
	}
	defer roomRows.Close()
	var roomIDs []int
	for roomRows.Next() {
		var id int
		if err := roomRows.Scan(&id); err != nil {
			return err
		}
		roomIDs = append(roomIDs, id)
	}

	lecturerRows, err := db.Query("SELECT id FROM lecturers ORDER BY id ASC")
	if err != nil {
		return fmt.Errorf("gagal query lecturers: %w", err)
	}
	defer lecturerRows.Close()
	var lecturerIDs []int
	for lecturerRows.Next() {
		var id int
		if err := lecturerRows.Scan(&id); err != nil {
			return err
		}
		lecturerIDs = append(lecturerIDs, id)
	}

	days := []string{"Senin", "Selasa", "Rabu", "Kamis", "Jumat"}
	timeSlots := []struct {
		mulai   string
		selesai string
	}{
		{"07:30:00", "09:30:00"},
		{"09:30:00", "11:30:00"},
		{"13:00:00", "15:00:00"},
		{"15:30:00", "17:30:00"},
	}

	classStmt, err := db.Prepare(`
		INSERT INTO classes (period_id, course_id, nama_kelas, kuota, terisi, hari, jam_mulai, jam_selesai, ruang_id, pjmk_id)
		VALUES (?, ?, ?, 40, 0, ?, ?, ?, ?, ?)
		ON DUPLICATE KEY UPDATE id=id;
	`)
	if err != nil {
		return err
	}
	defer classStmt.Close()

	classNames := []string{"A", "B", "C"}
	classCount := 0

	for cIdx, course := range oddCourses {
		for kIdx, className := range classNames {
			day := days[(cIdx+kIdx)%len(days)]
			slot := timeSlots[(cIdx*len(classNames)+kIdx)%len(timeSlots)]
			roomID := roomIDs[(cIdx+kIdx)%len(roomIDs)]
			pjmkID := lecturerIDs[(cIdx*2+kIdx)%len(lecturerIDs)]

			if _, err := classStmt.Exec(
				periodID, course.id, className,
				day, slot.mulai, slot.selesai,
				roomID, pjmkID,
			); err != nil {
				return fmt.Errorf("gagal insert kelas %s matkul %s: %w", className, course.kode, err)
			}
			classCount++
		}
	}

	fmt.Printf("✓ %d Jadwal kelas perkuliahan berhasil di-seed (Kelas A, B, C Semester 1, 3, 5, 7)\n", classCount)
	return nil
}

// Seed skenario awal kosongan sesuai alur BPMN dari Pra-KRS:
// hanya menyiapkan riwayat akademik (student_grades) semester lalu untuk mahasiswa Semester 3,
// tanpa mengisi kelas, antrean, booking bimbingan, maupun pengajuan KRS terlebih dahulu.
func seedDemoScenarios(db *sql.DB, _ int64) error {
	var gradesCount int
	if err := db.QueryRow("SELECT COUNT(*) FROM student_grades").Scan(&gradesCount); err == nil && gradesCount == 0 {
		var salwaID, jayroID int
		_ = db.QueryRow("SELECT id FROM students WHERE nim = '240411100134'").Scan(&salwaID)
		_ = db.QueryRow("SELECT id FROM students WHERE nim = '240411100175'").Scan(&jayroID)

		// Salwa Sekar Gading (240411100134) -> Semester 3, IPK 3.82 (maks 24 SKS), status tetap DRAFT & 0 MK terpilih
		if salwaID > 0 {
			_, _ = db.Exec(`UPDATE students SET semester=3, ipk=3.82, ips_lalu=3.85, sks_maks=24, status_krs='DRAFT' WHERE id=?`, salwaID)
			_, _ = db.Exec(`INSERT INTO student_grades (student_id, semester, tahun_akademik, kode_mk, nama_mk, sks, nilai_huruf, bobot, status) VALUES
				(?, 1, 'Gasal 2023/2024', 'IF2211', 'Pengantar Teknologi Informasi (P)', 3, 'A', 4.00, 'SELESAI'),
				(?, 1, 'Gasal 2023/2024', 'IF2212', 'Matematika Teknik', 2, 'A-', 3.75, 'SELESAI'),
				(?, 1, 'Gasal 2023/2024', 'IF2213', 'Algoritma & Dasar Pemrograman (P)', 4, 'A', 4.00, 'SELESAI'),
				(?, 2, 'Genap 2023/2024', 'IF2214', 'Struktur Data (P)', 4, 'A', 4.00, 'SELESAI'),
				(?, 2, 'Genap 2023/2024', 'IF2217', 'Matematika Diskret', 3, 'A-', 3.75, 'SELESAI'),
				(?, 2, 'Genap 2023/2024', 'IF2218', 'Organisasi Komputer dan Sistem Operasi', 3, 'B+', 3.50, 'SELESAI'),
				(?, 2, 'Genap 2023/2024', 'IF2219', 'Dasar Pemrograman Web (P)', 4, 'A', 4.00, 'SELESAI')
			`, salwaID, salwaID, salwaID, salwaID, salwaID, salwaID, salwaID)
		}

		// Muhamad Jayro Fadil Mukolip (240411100175) -> Semester 3, IPK 2.68 (maks 18 SKS), status tetap DRAFT & 0 MK terpilih
		if jayroID > 0 {
			_, _ = db.Exec(`UPDATE students SET semester=3, ipk=2.68, ips_lalu=2.55, sks_maks=18, status_krs='DRAFT' WHERE id=?`, jayroID)
			_, _ = db.Exec(`INSERT INTO student_grades (student_id, semester, tahun_akademik, kode_mk, nama_mk, sks, nilai_huruf, bobot, status) VALUES
				(?, 1, 'Gasal 2023/2024', 'IF2211', 'Pengantar Teknologi Informasi (P)', 3, 'B', 3.00, 'SELESAI'),
				(?, 1, 'Gasal 2023/2024', 'IF2212', 'Matematika Teknik', 2, 'C+', 2.50, 'SELESAI'),
				(?, 1, 'Gasal 2023/2024', 'IF2213', 'Algoritma & Dasar Pemrograman (P)', 4, 'B-', 2.75, 'SELESAI'),
				(?, 2, 'Genap 2023/2024', 'IF2214', 'Struktur Data (P)', 4, 'C+', 2.50, 'SELESAI'),
				(?, 2, 'Genap 2023/2024', 'IF2217', 'Matematika Diskret', 3, 'B-', 2.75, 'SELESAI'),
				(?, 2, 'Genap 2023/2024', 'IF2218', 'Organisasi Komputer dan Sistem Operasi', 3, 'C+', 2.50, 'SELESAI'),
				(?, 2, 'Genap 2023/2024', 'IF2219', 'Dasar Pemrograman Web (P)', 4, 'B-', 2.75, 'SELESAI')
			`, jayroID, jayroID, jayroID, jayroID, jayroID, jayroID, jayroID)
		}
		fmt.Println("✓ Riwayat nilai semester lalu (student_grades) siap; seluruh mahasiswa tetap DRAFT & kelas 0/kuota")
	}

	return nil
}
