package service

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/hadinuryani/pemodelan-siakad/internal/model"
	"github.com/hadinuryani/pemodelan-siakad/internal/repository"
)

type DosenService interface {
	GetAdvisees(ctx context.Context, userID int) ([]model.DosenStudentRecord, error)
	ApproveStudentKRS(ctx context.Context, userID int, studentID int) error
	RequestRevision(ctx context.Context, userID int, studentID int, req model.RevisionRequest) error
	DecideKPRSPermission(ctx context.Context, userID int, studentID int, req model.KPRSPermissionDecisionRequest) error
}

type dosenService struct {
	dosenRepo     repository.DosenRepository
	userRepo      repository.UserRepository
	krsRepo       repository.KRSRepository
	bimbinganRepo repository.BimbinganRepository
}

func NewDosenService(
	dosenRepo repository.DosenRepository,
	userRepo repository.UserRepository,
	krsRepo repository.KRSRepository,
	bimbinganRepo repository.BimbinganRepository,
) DosenService {
	return &dosenService{
		dosenRepo:     dosenRepo,
		userRepo:      userRepo,
		krsRepo:       krsRepo,
		bimbinganRepo: bimbinganRepo,
	}
}

func (s *dosenService) hydrateStudentRecord(
	ctx context.Context,
	st model.Student,
	period *model.AcademicPeriod,
	bookedMap map[string]string,
) (model.DosenStudentRecord, error) {
	items, err := s.krsRepo.GetStudentKRSItems(ctx, st.ID)
	if err != nil {
		return model.DosenStudentRecord{}, err
	}
	waitings, err := s.krsRepo.GetStudentWaitingLists(ctx, st.ID)
	if err != nil {
		return model.DosenStudentRecord{}, err
	}
	pastGrades, err := s.userRepo.GetStudentGrades(ctx, st.ID)
	if err != nil {
		return model.DosenStudentRecord{}, err
	}

	ipsHistory, _, _ := BuildFullIPSHistory(&st, pastGrades, items, period)
	evalNotes := EvaluateDPAReviewNotes(&st, items)

	totalSKS := 0
	for _, it := range items {
		totalSKS += it.SKS
	}

	return model.DosenStudentRecord{
		Student:      st,
		Items:        items,
		WaitingLists: waitings,
		IPSHistory:   ipsHistory,
		TotalSKS:     totalSKS,
		EvalNotes:    evalNotes,
		BookedSlot:   bookedMap[st.NIM],
	}, nil
}

func (s *dosenService) GetAdvisees(ctx context.Context, userID int) ([]model.DosenStudentRecord, error) {
	lecturer, err := s.userRepo.FindLecturerByUserID(ctx, userID)
	if err != nil || lecturer == nil {
		return nil, errors.New("data profil dosen tidak ditemukan")
	}

	period, _ := s.krsRepo.GetActivePeriod(ctx)
	students, err := s.userRepo.FindStudentsByDPAID(ctx, lecturer.ID)
	if err != nil {
		return nil, err
	}

	schedules, _ := s.bimbinganRepo.GetSchedulesByDPAID(ctx, lecturer.ID)
	bookedMap := make(map[string]string)
	for _, sched := range schedules {
		for _, bk := range sched.Terdaftar {
			bookedMap[bk.NIM] = fmt.Sprintf("%s, %s (%s)", sched.Hari, sched.Tanggal, sched.JamMulai)
		}
	}

	result := make([]model.DosenStudentRecord, 0, len(students))
	for _, st := range students {
		rec, err := s.hydrateStudentRecord(ctx, st, period, bookedMap)
		if err != nil {
			return nil, err
		}
		result = append(result, rec)
	}
	return result, nil
}

func (s *dosenService) verifyDPAOwnershipAndPeriod(ctx context.Context, userID int, studentID int) (*model.Student, *model.AcademicPeriod, error) {
	lecturer, err := s.userRepo.FindLecturerByUserID(ctx, userID)
	if err != nil || lecturer == nil {
		return nil, nil, errors.New("data profil dosen tidak ditemukan")
	}

	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil {
		return nil, nil, err
	}
	if period == nil || period.Status == "BELUM_DIBUKA" {
		return nil, nil, errors.New("masa KRS belum dibuka. Validasi baru dapat dilakukan saat periode aktif")
	}
	if period.Status != "AKTIF" {
		return nil, nil, errors.New("masa KRS & KPRS telah berakhir. Dosen Wali tidak dapat lagi memvalidasi KRS; hak validasi diambil alih oleh Kaprodi")
	}

	student, err := s.userRepo.FindStudentByID(ctx, studentID)
	if err != nil || student == nil {
		return nil, nil, errors.New("data mahasiswa tidak ditemukan")
	}
	if student.DPAID == nil || *student.DPAID != lecturer.ID {
		return nil, nil, errors.New("mahasiswa ini bukan mahasiswa perwalian Anda")
	}
	return student, period, nil
}

func (s *dosenService) ApproveStudentKRS(ctx context.Context, userID int, studentID int) error {
	student, period, err := s.verifyDPAOwnershipAndPeriod(ctx, userID, studentID)
	if err != nil {
		return err
	}

	if student.StatusKRS != "MENUNGGU_DPA" {
		if student.StatusKRS == "KRS_SAH" {
			return errors.New("KRS mahasiswa ini sudah disahkan")
		}
		if student.StatusKRS == "DRAFT" {
			return errors.New("mahasiswa belum mengajukan berkas KRS (masih berstatus Draft)")
		}
		if student.StatusKRS == "REVISI_DPA" {
			return errors.New("mahasiswa sedang dalam proses perbaikan revisi KRS")
		}
		if student.StatusKRS == "ESKALASI_KAPRODI" {
			return errors.New("berkas KRS mahasiswa sedang dalam proses eskalasi ke Kaprodi")
		}
		return errors.New("hanya berkas KRS dengan status Menunggu Validasi DPA yang dapat disahkan")
	}

	items, err := s.krsRepo.GetStudentKRSItems(ctx, student.ID)
	if err != nil {
		return err
	}
	if len(items) == 0 {
		return errors.New("mahasiswa belum memilih mata kuliah pada KRS-nya")
	}

	krsNumber := GenerateKRSNumber(period, student.NIM)
	return s.dosenRepo.ApproveKRS(ctx, student.ID, "Pengesahan KRS oleh Dosen Wali", krsNumber)
}

func (s *dosenService) RequestRevision(ctx context.Context, userID int, studentID int, req model.RevisionRequest) error {
	student, _, err := s.verifyDPAOwnershipAndPeriod(ctx, userID, studentID)
	if err != nil {
		return err
	}

	if student.StatusKRS != "MENUNGGU_DPA" {
		if student.StatusKRS == "DRAFT" {
			return errors.New("mahasiswa belum mengajukan berkas KRS")
		}
		if student.StatusKRS == "KRS_SAH" {
			return errors.New("KRS mahasiswa sudah disahkan. Perubahan rencana studi hanya dapat dilakukan saat masa KPRS")
		}
		return errors.New("hanya berkas KRS dengan status Menunggu Validasi DPA yang dapat diminta revisi")
	}

	catatan := strings.TrimSpace(req.CatatanRevisi)
	if catatan == "" {
		return errors.New("catatan revisi untuk mahasiswa wajib diisi")
	}

	return s.dosenRepo.RequestRevision(ctx, student.ID, catatan, req.RevisiCourses)
}

func (s *dosenService) DecideKPRSPermission(ctx context.Context, userID int, studentID int, req model.KPRSPermissionDecisionRequest) error {
	student, period, err := s.verifyDPAOwnershipAndPeriod(ctx, userID, studentID)
	if err != nil {
		return err
	}
	if period.Fase != "KPRS" {
		return errors.New("persetujuan izin KPRS hanya dapat diproses pada Masa Perubahan (KPRS)")
	}
	if student.StatusKRS != "KRS_SAH" || student.KPRSIzinStatus != "MENUNGGU_IZIN" {
		return errors.New("mahasiswa ini tidak memiliki permohonan izin KPRS yang sedang menunggu persetujuan")
	}

	catatan := strings.TrimSpace(req.Catatan)
	if !req.Approved && catatan == "" {
		return errors.New("catatan alasan penolakan izin KPRS wajib diisi")
	}
	if req.Approved && catatan == "" {
		catatan = "Izin perubahan rencana studi (KPRS) disetujui oleh Dosen Wali"
	}

	return s.dosenRepo.DecideKPRSPermission(ctx, student.ID, req.Approved, catatan)
}
