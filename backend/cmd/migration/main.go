package main

import (
	"database/sql"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"sort"

	"github.com/hadinuryani/pemodelan-siakad/internal/config"
	"github.com/hadinuryani/pemodelan-siakad/internal/database"
)

func main() {
	// 1. Load config dan hubungkan ke database
	cfg := config.Load()
	db, err := database.Connect(cfg)
	if err != nil {
		log.Fatalf("Gagal terhubung ke database: %v\n", err)
	}
	defer db.Close()

	log.Println("Memulai proses migrasi database...")

	// 2. Siapkan tabel pelacak migrasi jika belum ada
	if err := initMigrationTable(db); err != nil {
		log.Fatalf("Gagal membuat tabel schema_migrations: %v\n", err)
	}

	// 3. Baca seluruh file .sql di folder migrations/
	migrationDir := "migrations"
	files, err := os.ReadDir(migrationDir)
	if err != nil {
		log.Fatalf("Gagal membaca folder migrations: %v\n", err)
	}

	// Pastikan file dieksekusi berurutan (000001 -> 000002 -> ...)
	var sqlFiles []string
	for _, f := range files {
		if !f.IsDir() && filepath.Ext(f.Name()) == ".sql" {
			sqlFiles = append(sqlFiles, f.Name())
		}
	}
	sort.Strings(sqlFiles)

	// 4. Eksekusi file migrasi yang belum pernah dijalankan
	appliedCount := 0
	for _, filename := range sqlFiles {
		alreadyApplied, err := isMigrationApplied(db, filename)
		if err != nil {
			log.Fatalf("Gagal memeriksa status migrasi %s: %v\n", filename, err)
		}

		if alreadyApplied {
			log.Printf("[SKIP] %s sudah diterapkan sebelumnya\n", filename)
			continue
		}

		log.Printf("[APPLYING] Mengeksekusi %s...", filename)
		if err := applyMigration(db, filepath.Join(migrationDir, filename), filename); err != nil {
			log.Fatalf("\n[ERROR] Gagal mengeksekusi %s: %v\n", filename, err)
		}
		log.Printf("[SUCCESS] %s berhasil diterapkan!\n", filename)
		appliedCount++
	}

	log.Printf("Selesai! %d migrasi baru berhasil diterapkan.\n", appliedCount)
}

// initMigrationTable membuat tabel schema_migrations untuk mencatat riwayat
func initMigrationTable(db *sql.DB) error {
	query := `
	CREATE TABLE IF NOT EXISTS schema_migrations (
		version VARCHAR(255) PRIMARY KEY,
		applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
	) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
	`
	_, err := db.Exec(query)
	return err
}

// isMigrationApplied mengecek apakah file migrasi sudah pernah dieksekusi
func isMigrationApplied(db *sql.DB, version string) (bool, error) {
	var exists int
	query := `SELECT COUNT(1) FROM schema_migrations WHERE version = ?`
	err := db.QueryRow(query, version).Scan(&exists)
	if err != nil {
		return false, err
	}
	return exists > 0, nil
}

// applyMigration membaca file .sql, mengeksekusinya dalam Transaksi, dan mencatatnya ke schema_migrations
func applyMigration(db *sql.DB, filePath string, version string) error {
	content, err := os.ReadFile(filePath)
	if err != nil {
		return fmt.Errorf("gagal membaca file: %w", err)
	}

	// Gunakan Database Transaction agar aman
	tx, err := db.Begin()
	if err != nil {
		return fmt.Errorf("gagal memulai transaksi: %w", err)
	}
	defer tx.Rollback() // Otomatis dibatalkan jika ada error sebelum tx.Commit()

	// Eksekusi query DDL dari file SQL
	if _, err := tx.Exec(string(content)); err != nil {
		return fmt.Errorf("gagal eksekusi SQL: %w", err)
	}

	// Catat riwayat bahwa file ini sudah sukses
	recordQuery := `INSERT INTO schema_migrations (version) VALUES (?)`
	if _, err := tx.Exec(recordQuery, version); err != nil {
		return fmt.Errorf("gagal mencatat riwayat migrasi: %w", err)
	}

	return tx.Commit()
}