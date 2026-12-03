package service

import (
	"fmt"
	"strconv"
	"strings"

	"github.com/hadinuryani/pemodelan-siakad/internal/model"
)

// IsTimeOverlap mendeteksi apakah dua jadwal kuliah pada hari yang sama saling bertubrukan
func IsTimeOverlap(hariA, startA, endA, hariB, startB, endB string) bool {
	if !strings.EqualFold(strings.TrimSpace(hariA), strings.TrimSpace(hariB)) {
		return false
	}
	return startA < endB && startB < endA
}

// CalcPassedSKS menghitung total SKS mata kuliah yang sudah lulus (nilai selain D/E/kosong)
func CalcPassedSKS(history []model.IPSHistoryEntry) int {
	total := 0
	seen := make(map[string]bool)
	for _, entry := range history {
		if strings.EqualFold(entry.Status, "BERJALAN") {
			continue
		}
		for _, mk := range entry.MataKuliah {
			grade := ""
			if mk.NilaiHuruf != nil {
				grade = strings.ToUpper(strings.TrimSpace(*mk.NilaiHuruf))
			}
			if grade != "" && grade != "D" && grade != "E" {
				codeUpper := strings.ToUpper(strings.TrimSpace(mk.Kode))
				if !seen[codeUpper] {
					seen[codeUpper] = true
					total += mk.SKS
				}
			}
		}
	}
	return total
}

// CheckCoursePrerequisite memverifikasi apakah prasyarat mata kuliah (kode MK maupun minimal SKS) telah terpenuhi
func CheckCoursePrerequisite(prasyarat string, passedMap map[string]bool, passedSKS ...int) (bool, string) {
	req := strings.TrimSpace(prasyarat)
	if req == "" || req == "-" {
		return true, ""
	}
	totalSKS := 0
	if len(passedSKS) > 0 {
		totalSKS = passedSKS[0]
	}

	// Pisahkan jika prasyarat terdiri dari beberapa kode (misal "IF2211, IF2212" atau "70 SKS")
	parts := strings.FieldsFunc(req, func(r rune) bool {
		return r == ',' || r == ';'
	})

	missing := make([]string, 0)
	for _, rawPart := range parts {
		clean := strings.TrimSpace(rawPart)
		if clean == "" || clean == "-" {
			continue
		}
		// Hapus keterangan tambahan dalam kurung jika ada, misal "(min. C)"
		if idx := strings.Index(clean, "("); idx > 0 {
			clean = strings.TrimSpace(clean[:idx])
		}
		upper := strings.ToUpper(clean)
		if strings.HasSuffix(upper, " SKS") {
			numStr := strings.TrimSpace(strings.TrimSuffix(upper, " SKS"))
			if minSKS, err := strconv.Atoi(numStr); err == nil {
				if totalSKS < minSKS {
					missing = append(missing, clean)
				}
				continue
			}
		}
		if !passedMap[upper] {
			missing = append(missing, clean)
		}
	}

	if len(missing) > 0 {
		return false, strings.Join(missing, ", ")
	}
	return true, ""
}

// BuildFullIPSHistory menggabungkan riwayat nilai semester selesai dengan rencana studi semester berjalan
func BuildFullIPSHistory(
	student *model.Student,
	pastGrades []model.IPSHistoryEntry,
	currentItems []model.KRSItemDetail,
	period *model.AcademicPeriod,
) ([]model.IPSHistoryEntry, map[string]bool, []string) {
	passedMap := make(map[string]bool)
	passedList := make([]string, 0)
	seen := make(map[string]bool)

	history := make([]model.IPSHistoryEntry, 0, len(pastGrades)+1)
	for _, entry := range pastGrades {
		if entry.Semester == student.Semester && entry.Status == "BERJALAN" {
			continue
		}
		for _, mk := range entry.MataKuliah {
			grade := ""
			if mk.NilaiHuruf != nil {
				grade = strings.ToUpper(strings.TrimSpace(*mk.NilaiHuruf))
			}
			// Lulus jika nilai huruf bukan D, E, atau kosong
			if grade != "" && grade != "D" && grade != "E" {
				codeUpper := strings.ToUpper(strings.TrimSpace(mk.Kode))
				nameUpper := strings.ToUpper(strings.TrimSpace(mk.Nama))
				passedMap[codeUpper] = true
				passedMap[nameUpper] = true
				if !seen[codeUpper] {
					seen[codeUpper] = true
					passedList = append(passedList, mk.Kode)
				}
			}
		}
		history = append(history, entry)
	}

	// Tambahkan entri semester berjalan (status BERJALAN)
	tahunStr := "Semester Berjalan"
	if period != nil {
		tahunStr = fmt.Sprintf("%s %s", period.Semester, period.TahunAkademik)
	}
	currentCourses := make([]model.StudentGradeItem, 0, len(currentItems))
	currentSKS := 0
	for _, item := range currentItems {
		currentSKS += item.SKS
		currentCourses = append(currentCourses, model.StudentGradeItem{
			Kode: item.KodeMK,
			Nama: item.NamaMK,
			SKS:  item.SKS,
		})
	}

	history = append(history, model.IPSHistoryEntry{
		Semester:      student.Semester,
		TahunAkademik: tahunStr,
		IPS:           nil,
		SKSTempuh:     currentSKS,
		Status:        "BERJALAN",
		MataKuliah:    currentCourses,
	})

	return history, passedMap, passedList
}

// EvaluateDPAReviewNotes mengevaluasi catatan akademik otomatis untuk perhatian Dosen Wali
func EvaluateDPAReviewNotes(student *model.Student, items []model.KRSItemDetail) []string {
	if student == nil {
		return nil
	}
	reasons := make([]string, 0)
	totalSKS := 0
	crossSem := false
	for _, item := range items {
		totalSKS += item.SKS
		if item.Semester != student.Semester {
			crossSem = true
		}
	}

	if student.Semester > 1 && student.IPK > 0 && student.IPK < 3.0 {
		reasons = append(reasons, fmt.Sprintf("IPK (%.2f) di bawah 3.00 — perlu pendampingan rencana studi", student.IPK))
	}
	if totalSKS > 21 {
		reasons = append(reasons, fmt.Sprintf("Pengambilan beban tinggi (%d SKS > 21 SKS)", totalSKS))
	}
	if crossSem {
		reasons = append(reasons, fmt.Sprintf("Mengambil mata kuliah lintas semester (di luar Semester %d)", student.Semester))
	}
	if student.CatatanRevisi != "" && len(student.RevisiCourses) > 0 {
		reasons = append(reasons, "Perlu konfirmasi perbaikan catatan revisi oleh DPA")
	}
	return reasons
}

// GenerateKRSNumber menghasilkan nomor dokumen KRS Sah standar akademik
func GenerateKRSNumber(period *model.AcademicPeriod, nim string) string {
	semCode := "GANJIL"
	yearCode := "2024"
	if period != nil {
		if strings.EqualFold(period.Semester, "Genap") {
			semCode = "GENAP"
		}
		if len(period.TahunAkademik) >= 4 {
			yearCode = period.TahunAkademik[:4]
		}
	}
	suffix := nim
	if len(nim) > 4 {
		suffix = nim[len(nim)-4:]
	}
	return fmt.Sprintf("KRS/%s-%s/IF/%s", yearCode, semCode, suffix)
}
