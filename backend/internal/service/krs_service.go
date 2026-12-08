package service

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/hadinuryani/pemodelan-siakad/internal/model"
	"github.com/hadinuryani/pemodelan-siakad/internal/repository"
)

type KRSService interface {
	GetActivePeriod(ctx context.Context) (*model.AcademicPeriod, error)
	GetOfferings(ctx context.Context, semester int) ([]model.CourseOffering, error)
	GetDraft(ctx context.Context, userID int) (*model.KRSDraftResponse, error)
	AddClass(ctx context.Context, userID int, req model.AddKRSItemRequest) (*model.AddKRSResult, error)
	SwapClass(ctx context.Context, userID int, req model.SwapKRSClassRequest) (*model.AddKRSResult, error)
	RemoveClass(ctx context.Context, userID int, krsItemID int) error
	JoinWaitingList(ctx context.Context, userID int, req model.AddKRSItemRequest) (*model.AddKRSResult, error)
	RemoveWaitingList(ctx context.Context, userID int, waitingID int) error
	SubmitKRS(ctx context.Context, userID int, req model.SubmitKRSRequest) error
	RequestKaprodiBypass(ctx context.Context, userID int, req model.RequestKaprodiRequest) error
	RequestKPRSPermission(ctx context.Context, userID int, req model.RequestKPRSPermissionRequest) error
}

type krsService struct {
	krsRepo  repository.KRSRepository
	userRepo repository.UserRepository
}

func NewKRSService(krsRepo repository.KRSRepository, userRepo repository.UserRepository) KRSService {
	return &krsService{
		krsRepo:  krsRepo,
		userRepo: userRepo,
	}
}

func (s *krsService) GetActivePeriod(ctx context.Context) (*model.AcademicPeriod, error) {
	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil {
		return nil, err
	}
	if period == nil {
		return nil, errors.New("belum ada periode semester akademik yang aktif")
	}
	return period, nil
}

func (s *krsService) GetOfferings(ctx context.Context, semester int) ([]model.CourseOffering, error) {
	period, err := s.GetActivePeriod(ctx)
	if err != nil {
		return nil, err
	}
	return s.krsRepo.GetCourseOfferings(ctx, period.ID, semester, false)
}

func (s *krsService) GetDraft(ctx context.Context, userID int) (*model.KRSDraftResponse, error) {
	student, err := s.userRepo.FindStudentByUserID(ctx, userID)
	if err != nil {
		return nil, err
	}
	if student == nil {
		return nil, errors.New("data profil mahasiswa tidak ditemukan")
	}

	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil {
		return nil, err
	}

	items, err := s.krsRepo.GetStudentKRSItems(ctx, student.ID)
	if err != nil {
		return nil, err
	}

	waitingLists, err := s.krsRepo.GetStudentWaitingLists(ctx, student.ID)
	if err != nil {
		return nil, err
	}

	pastGrades, err := s.userRepo.GetStudentGrades(ctx, student.ID)
	if err != nil {
		return nil, err
	}

	ipsHistory, _, passedCourses := BuildFullIPSHistory(student, pastGrades, items, period)
	evalNotes := EvaluateDPAReviewNotes(student, items)

	totalSKS := 0
	for _, item := range items {
		totalSKS += item.SKS
	}

	kaprodiNama := "Dr. Fika Hastarita Rachman, S.T., M.Eng."
	kaprodiNIP := "198303052006042002"
	if kaprodi, err := s.userRepo.GetKaprodiLecturer(ctx); err == nil && kaprodi != nil {
		kaprodiNama = kaprodi.Nama
		kaprodiNIP = kaprodi.NIDN
	}

	return &model.KRSDraftResponse{
		Periode:       period,
		Student:       student,
		Items:         items,
		WaitingLists:  waitingLists,
		IPSHistory:    ipsHistory,
		PassedCourses: passedCourses,
		EvalNotes:     evalNotes,
		KaprodiNama:   kaprodiNama,
		KaprodiNIP:    kaprodiNIP,
		TotalSKS:      totalSKS,
		MaxSKS:        student.SKSMaks,
		StatusKRS:     student.StatusKRS,
	}, nil
}

func (s *krsService) checkModificationAllowed(student *model.Student, period *model.AcademicPeriod) error {
	if period == nil || period.Status == "BELUM_DIBUKA" || period.Fase == "PRA_KRS" {
		return errors.New("masa pengisian KRS & KPRS belum dibuka. Anda saat ini hanya dapat meninjau katalog jadwal mata kuliah")
	}
	if period.Status == "DITUTUP" {
		return errors.New("masa pengisian KRS dan KPRS telah ditutup serentak. Pengesahan dialihkan ke Kaprodi")
	}
	if student.StatusKRS == "ESKALASI_KAPRODI" {
		return errors.New("berkas KRS Anda sedang diproses Kaprodi")
	}
	if student.StatusKRS == "KRS_SAH" {
		if period.Fase == "KRS" {
			return fmt.Errorf("KRS Anda sudah divalidasi & sah. Perubahan tambah/batal MK baru dibuka pada masa KPRS (%s)", period.TanggalMulaiKPRS)
		}
		if period.Fase == "KPRS" && student.KPRSIzinStatus != "DIIZINKAN" {
			switch student.KPRSIzinStatus {
			case "MENUNGGU_IZIN":
				return errors.New("permohonan izin KPRS Anda sedang menunggu persetujuan Dosen Pembimbing Akademik (DPA)")
			case "DITOLAK":
				return errors.New("permohonan izin KPRS ditolak oleh Dosen Pembimbing; ajukan ulang perizinan jika masih diperlukan")
			default:
				return errors.New("sebelum melakukan KPRS, Anda wajib meminta perizinan terlebih dahulu kepada Dosen Pembimbing Akademik (DPA)")
			}
		}
	}
	return nil
}

func (s *krsService) validateSelection(
	ctx context.Context,
	student *model.Student,
	course *model.CourseOffering,
	class *model.ClassOffering,
	existingItems []model.KRSItemDetail,
	allowSameCourseSwap bool,
) error {
	// 1. Cek duplikasi mata kuliah
	if !allowSameCourseSwap {
		for _, item := range existingItems {
			if item.CourseID == course.ID {
				return fmt.Errorf("mata kuliah %s (%s) sudah ada di dalam daftar rencana studi Anda", course.Kode, course.Nama)
			}
		}
	}

	// 2. Cek prasyarat kelulusan
	pastGrades, err := s.userRepo.GetStudentGrades(ctx, student.ID)
	if err != nil {
		return err
	}
	history, passedMap, _ := BuildFullIPSHistory(student, pastGrades, existingItems, nil)
	passedSKS := CalcPassedSKS(history)
	if ok, missing := CheckCoursePrerequisite(course.Prasyarat, passedMap, passedSKS); !ok {
		return fmt.Errorf("prasyarat tidak terpenuhi: Anda belum memenuhi syarat %s", missing)
	}

	// 3. Cek batas SKS maksimal
	currentSKS := 0
	for _, item := range existingItems {
		if allowSameCourseSwap && item.CourseID == course.ID {
			continue
		}
		currentSKS += item.SKS
	}
	if currentSKS+course.SKS > student.SKSMaks {
		return fmt.Errorf("batas SKS terlampaui. Maksimal beban Anda adalah %d SKS (saat ini %d SKS, mata kuliah ini %d SKS)",
			student.SKSMaks, currentSKS, course.SKS)
	}

	// 4. Cek bentrok jadwal kuliah
	for _, item := range existingItems {
		if allowSameCourseSwap && item.CourseID == course.ID {
			continue
		}
		if IsTimeOverlap(item.Hari, item.JamMulai, item.JamSelesai, class.Hari, class.JamMulai, class.JamSelesai) {
			return fmt.Errorf("bentrok jadwal pada hari %s (%s - %s) dengan mata kuliah %s (%s Kelas %s)",
				class.Hari, class.JamMulai, class.JamSelesai, item.KodeMK, item.NamaMK, item.NamaKelas)
		}
	}

	return nil
}

func (s *krsService) loadAndValidateCourseSelection(
	ctx context.Context,
	userID int,
	courseID int,
	classID int,
	requireOffered bool,
	allowSameCourseSwap bool,
) (*model.Student, *model.CourseOffering, *model.ClassOffering, error) {
	student, err := s.userRepo.FindStudentByUserID(ctx, userID)
	if err != nil || student == nil {
		return nil, nil, nil, errors.New("data mahasiswa tidak ditemukan")
	}

	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil {
		return nil, nil, nil, err
	}
	if err := s.checkModificationAllowed(student, period); err != nil {
		return nil, nil, nil, err
	}

	course, err := s.krsRepo.FindCourseByID(ctx, courseID)
	if err != nil || course == nil {
		return nil, nil, nil, errors.New("mata kuliah tidak ditemukan")
	}
	if requireOffered && course.StatusPenawaran != "DITAWARKAN" {
		return nil, nil, nil, errors.New("mata kuliah ini sedang tidak ditawarkan pada periode aktif")
	}

	class, err := s.krsRepo.FindClassByID(ctx, classID)
	if err != nil || class == nil {
		return nil, nil, nil, errors.New("rombel kelas tidak ditemukan")
	}
	if class.CourseID != course.ID {
		return nil, nil, nil, errors.New("kelas tidak sesuai dengan mata kuliah yang dipilih")
	}

	existingItems, err := s.krsRepo.GetStudentKRSItems(ctx, student.ID)
	if err != nil {
		return nil, nil, nil, err
	}

	if err := s.validateSelection(ctx, student, course, class, existingItems, allowSameCourseSwap); err != nil {
		return nil, nil, nil, err
	}

	return student, course, class, nil
}

func (s *krsService) AddClass(ctx context.Context, userID int, req model.AddKRSItemRequest) (*model.AddKRSResult, error) {
	student, course, class, err := s.loadAndValidateCourseSelection(ctx, userID, req.CourseID, req.ClassID, true, false)
	if err != nil {
		return nil, err
	}

	// Cek kuota tersedia: jika penuh, arahkan otomatis ke Waiting List
	if class.Terisi >= class.Kuota {
		return s.enrollWaitingList(ctx, student.ID, course, class)
	}

	_, err = s.krsRepo.AddKRSItem(ctx, student.ID, course.ID, class.ID)
	if err != nil {
		if err.Error() == "QUOTA_FULL" {
			return s.enrollWaitingList(ctx, student.ID, course, class)
		}
		return nil, err
	}

	return &model.AddKRSResult{
		Enrolled:      true,
		IsWaitingList: false,
		Message:       fmt.Sprintf("Mata kuliah %s (%s) Kelas %s berhasil ditambahkan ke rencana studi.", course.Kode, course.Nama, class.NamaKelas),
	}, nil
}

func (s *krsService) enrollWaitingList(ctx context.Context, studentID int, course *model.CourseOffering, class *model.ClassOffering) (*model.AddKRSResult, error) {
	waitingLists, _ := s.krsRepo.GetStudentWaitingLists(ctx, studentID)
	for _, w := range waitingLists {
		if w.CourseID == course.ID && w.Status == "MENUNGGU_KUOTA" {
			return nil, fmt.Errorf("kelas %s penuh dan Anda sudah terdaftar pada antrean #%d untuk mata kuliah ini", class.NamaKelas, w.NomorAntrean)
		}
	}

	wl, err := s.krsRepo.AddToWaitingList(ctx, studentID, course.ID, class.NamaKelas, "")
	if err != nil {
		return nil, err
	}
	wl.KodeMK = course.Kode
	wl.NamaMK = course.Nama
	wl.SKS = course.SKS

	return &model.AddKRSResult{
		Enrolled:      false,
		IsWaitingList: true,
		Message: fmt.Sprintf("Kuota Kelas %s penuh (%d/%d). Anda otomatis masuk antrean #%d untuk pengajuan pembukaan kelas baru oleh Kaprodi.",
			class.NamaKelas, class.Terisi, class.Kuota, wl.NomorAntrean),
		WaitingList: wl,
	}, nil
}

func (s *krsService) SwapClass(ctx context.Context, userID int, req model.SwapKRSClassRequest) (*model.AddKRSResult, error) {
	student, course, newClass, err := s.loadAndValidateCourseSelection(ctx, userID, req.CourseID, req.NewClassID, false, true)
	if err != nil {
		return nil, err
	}

	if err := s.krsRepo.SwapKRSClass(ctx, student.ID, course.ID, newClass.ID); err != nil {
		if err.Error() == "QUOTA_FULL" {
			return nil, fmt.Errorf("kuota Kelas %s sudah penuh (%d/%d)", newClass.NamaKelas, newClass.Terisi, newClass.Kuota)
		}
		return nil, err
	}

	return &model.AddKRSResult{
		Enrolled: true,
		Message:  fmt.Sprintf("%s berhasil dipindahkan ke Kelas %s (%s, %s).", course.Kode, newClass.NamaKelas, newClass.Hari, newClass.Jam),
	}, nil
}

func (s *krsService) RemoveClass(ctx context.Context, userID int, krsItemID int) error {
	student, err := s.userRepo.FindStudentByUserID(ctx, userID)
	if err != nil || student == nil {
		return errors.New("data mahasiswa tidak ditemukan")
	}

	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil {
		return err
	}
	if err := s.checkModificationAllowed(student, period); err != nil {
		return err
	}

	resetToDraft := student.StatusKRS == "KRS_SAH"
	return s.krsRepo.RemoveKRSItem(ctx, krsItemID, student.ID, resetToDraft)
}

func (s *krsService) JoinWaitingList(ctx context.Context, userID int, req model.AddKRSItemRequest) (*model.AddKRSResult, error) {
	student, course, class, err := s.loadAndValidateCourseSelection(ctx, userID, req.CourseID, req.ClassID, true, false)
	if err != nil {
		return nil, err
	}

	if class.Terisi < class.Kuota {
		return nil, fmt.Errorf("kuota Kelas %s masih tersedia (%d/%d); silakan tambahkan langsung ke rencana studi",
			class.NamaKelas, class.Terisi, class.Kuota)
	}

	return s.enrollWaitingList(ctx, student.ID, course, class)
}

func (s *krsService) RemoveWaitingList(ctx context.Context, userID int, waitingID int) error {
	student, err := s.userRepo.FindStudentByUserID(ctx, userID)
	if err != nil || student == nil {
		return errors.New("data mahasiswa tidak ditemukan")
	}

	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil {
		return err
	}
	if err := s.checkModificationAllowed(student, period); err != nil {
		return err
	}

	return s.krsRepo.RemoveFromWaitingList(ctx, waitingID, student.ID)
}

func (s *krsService) SubmitKRS(ctx context.Context, userID int, req model.SubmitKRSRequest) error {
	student, err := s.userRepo.FindStudentByUserID(ctx, userID)
	if err != nil || student == nil {
		return errors.New("data mahasiswa tidak ditemukan")
	}

	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil {
		return err
	}
	if period == nil || period.Status != "AKTIF" {
		return errors.New("pengajuan KRS hanya dapat dilakukan selama masa KRS & KPRS aktif")
	}

	if student.StatusKRS == "KRS_SAH" {
		return errors.New("KRS Anda sudah disahkan")
	}
	if student.StatusKRS == "ESKALASI_KAPRODI" {
		return errors.New("berkas KRS Anda sedang diproses oleh Kaprodi")
	}

	items, err := s.krsRepo.GetStudentKRSItems(ctx, student.ID)
	if err != nil {
		return err
	}
	if len(items) == 0 {
		return errors.New("pilih minimal 1 mata kuliah ke rencana studi sebelum mengajukan KRS")
	}

	alasan := strings.TrimSpace(req.ConsultationNote)
	if alasan == "" {
		notes := EvaluateDPAReviewNotes(student, items)
		if len(notes) > 0 {
			alasan = strings.Join(notes, "; ")
		} else {
			alasan = "Pengajuan perwalian & validasi rencana studi kepada DPA"
		}
	}

	return s.krsRepo.SubmitStudentKRS(ctx, student.ID, alasan)
}

func (s *krsService) RequestKaprodiBypass(ctx context.Context, userID int, req model.RequestKaprodiRequest) error {
	student, err := s.userRepo.FindStudentByUserID(ctx, userID)
	if err != nil || student == nil {
		return errors.New("data mahasiswa tidak ditemukan")
	}

	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil {
		return err
	}
	if period == nil || period.Status != "DITUTUP" {
		return errors.New("validasi susulan ke Kaprodi hanya dapat diajukan setelah masa KRS & KPRS berakhir serentak")
	}

	if student.StatusKRS == "KRS_SAH" {
		return errors.New("KRS Anda sudah berstatus Sah")
	}
	if student.StatusKRS == "ESKALASI_KAPRODI" {
		return errors.New("berkas KRS Anda sudah dalam status eskalasi Kaprodi")
	}

	items, err := s.krsRepo.GetStudentKRSItems(ctx, student.ID)
	if err != nil {
		return err
	}
	if len(items) == 0 {
		return errors.New("tidak ada mata kuliah pada rencana studi Anda")
	}

	reason := strings.TrimSpace(req.Reason)
	if reason == "" {
		reason = "Permohonan validasi susulan oleh mahasiswa karena masa KRS & KPRS berakhir sebelum KRS disahkan"
	}

	return s.krsRepo.RequestKaprodiBypass(ctx, student.ID, reason)
}

func (s *krsService) RequestKPRSPermission(ctx context.Context, userID int, req model.RequestKPRSPermissionRequest) error {
	student, err := s.userRepo.FindStudentByUserID(ctx, userID)
	if err != nil || student == nil {
		return errors.New("data mahasiswa tidak ditemukan")
	}

	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil {
		return err
	}
	if period == nil || period.Status != "AKTIF" || period.Fase != "KPRS" {
		return errors.New("permohonan izin KPRS hanya dapat diajukan saat Masa Perubahan (KPRS) aktif")
	}

	if student.StatusKRS == "ESKALASI_KAPRODI" {
		return errors.New("berkas KRS Anda sedang diproses oleh Kaprodi")
	}
	if student.StatusKRS != "KRS_SAH" {
		return errors.New("rencana studi Anda sudah terbuka untuk pengubahan/validasi tanpa memerlukan izin KPRS baru")
	}
	if student.KPRSIzinStatus == "MENUNGGU_IZIN" {
		return errors.New("permohonan izin KPRS Anda sudah dikirim dan sedang menunggu persetujuan Dosen Pembimbing")
	}
	if student.KPRSIzinStatus == "DIIZINKAN" {
		return errors.New("Dosen Pembimbing sudah menyetujui izin KPRS Anda; silakan langsung ubah mata kuliah")
	}

	reason := strings.TrimSpace(req.Reason)
	if reason == "" {
		return errors.New("alasan permohonan KPRS wajib diisi sebelum dikirim ke Dosen Pembimbing")
	}

	return s.krsRepo.RequestKPRSPermission(ctx, student.ID, reason)
}
