package service

import (
	"context"
	"errors"
	"strings"

	"github.com/hadinuryani/pemodelan-siakad/internal/model"
	"github.com/hadinuryani/pemodelan-siakad/internal/repository"
)

type BimbinganService interface {
	// Mahasiswa
	GetStudentSchedules(ctx context.Context, userID int) ([]model.BimbinganSchedule, error)
	BookSlot(ctx context.Context, userID int, scheduleID int, req model.BookBimbinganRequest) error
	CancelBooking(ctx context.Context, userID int, scheduleID int) error

	// Dosen DPA
	GetLecturerSchedules(ctx context.Context, userID int) ([]model.BimbinganSchedule, error)
	CreateSchedule(ctx context.Context, userID int, req model.CreateBimbinganRequest) (*model.BimbinganSchedule, error)
	UpdateSchedule(ctx context.Context, userID int, scheduleID int, req model.CreateBimbinganRequest) error
	DeleteSchedule(ctx context.Context, userID int, scheduleID int) error
}

type bimbinganService struct {
	bimbinganRepo repository.BimbinganRepository
	userRepo      repository.UserRepository
	krsRepo       repository.KRSRepository
}

func NewBimbinganService(bimbinganRepo repository.BimbinganRepository, userRepo repository.UserRepository, krsRepo repository.KRSRepository) BimbinganService {
	return &bimbinganService{
		bimbinganRepo: bimbinganRepo,
		userRepo:      userRepo,
		krsRepo:       krsRepo,
	}
}

func (s *bimbinganService) validateStudentBimbinganAccess(ctx context.Context, userID int) (*model.Student, error) {
	student, err := s.userRepo.FindStudentByUserID(ctx, userID)
	if err != nil || student == nil {
		return nil, errors.New("data mahasiswa tidak ditemukan")
	}
	if s.krsRepo != nil {
		period, err := s.krsRepo.GetActivePeriod(ctx)
		if err != nil {
			return nil, err
		}
		if period == nil || period.Status == "BELUM_DIBUKA" || period.Fase == "PRA_KRS" {
			return nil, errors.New("masa pengisian KRS belum dibuka; pemesanan jadwal bimbingan PA baru aktif saat periode KRS dibuka")
		}
		if period.Status == "DITUTUP" {
			return nil, errors.New("masa KRS & KPRS telah berakhir; layanan reservasi bimbingan PA telah ditutup")
		}
	}
	if student.StatusKRS == "ESKALASI_KAPRODI" {
		return nil, errors.New("berkas KRS Anda sedang dalam proses pengesahan Kaprodi; reservasi bimbingan PA tidak tersedia")
	}
	if student.StatusKRS == "KRS_SAH" && student.KPRSIzinStatus != "MENUNGGU_IZIN" && student.KPRSIzinStatus != "DIIZINKAN" {
		return nil, errors.New("KRS Anda sudah berstatus Sah; tidak perlu melakukan bimbingan PA lagi")
	}
	return student, nil
}

func (s *bimbinganService) GetStudentSchedules(ctx context.Context, userID int) ([]model.BimbinganSchedule, error) {
	student, err := s.userRepo.FindStudentByUserID(ctx, userID)
	if err != nil || student == nil {
		return nil, errors.New("data mahasiswa tidak ditemukan")
	}
	if student.DPAID == nil || *student.DPAID == 0 {
		return make([]model.BimbinganSchedule, 0), nil
	}
	return s.bimbinganRepo.GetSchedulesByDPAID(ctx, *student.DPAID)
}

func (s *bimbinganService) BookSlot(ctx context.Context, userID int, scheduleID int, req model.BookBimbinganRequest) error {
	student, err := s.validateStudentBimbinganAccess(ctx, userID)
	if err != nil {
		return err
	}

	sched, err := s.bimbinganRepo.FindScheduleByID(ctx, scheduleID)
	if err != nil || sched == nil {
		return errors.New("jadwal bimbingan tidak ditemukan")
	}
	if student.DPAID != nil && sched.DPAID != *student.DPAID {
		return errors.New("jadwal ini bukan milik Dosen Pembimbing Akademik Anda")
	}

	topik := strings.TrimSpace(req.Topik)
	if topik == "" {
		topik = "Konsultasi pengisian KRS & validasi rencana studi"
	}

	return s.bimbinganRepo.BookSlot(ctx, scheduleID, student.ID, topik)
}

func (s *bimbinganService) CancelBooking(ctx context.Context, userID int, scheduleID int) error {
	student, err := s.validateStudentBimbinganAccess(ctx, userID)
	if err != nil {
		return err
	}
	return s.bimbinganRepo.CancelBooking(ctx, scheduleID, student.ID)
}

func (s *bimbinganService) GetLecturerSchedules(ctx context.Context, userID int) ([]model.BimbinganSchedule, error) {
	lecturer, err := s.userRepo.FindLecturerByUserID(ctx, userID)
	if err != nil || lecturer == nil {
		return nil, errors.New("data profil dosen tidak ditemukan")
	}
	return s.bimbinganRepo.GetSchedulesByDPAID(ctx, lecturer.ID)
}

func normalizeScheduleInput(req model.CreateBimbinganRequest) (model.CreateBimbinganRequest, error) {
	req.Hari = strings.TrimSpace(req.Hari)
	req.Tanggal = strings.TrimSpace(req.Tanggal)
	req.JamMulai = strings.TrimSpace(req.JamMulai)
	req.JamSelesai = strings.TrimSpace(req.JamSelesai)
	req.Mode = strings.TrimSpace(req.Mode)
	req.Lokasi = strings.TrimSpace(req.Lokasi)
	req.LinkMeet = strings.TrimSpace(req.LinkMeet)

	if req.Hari == "" || req.Tanggal == "" || req.JamMulai == "" || req.JamSelesai == "" {
		return req, errors.New("hari, tanggal, jam mulai, dan jam selesai wajib diisi")
	}
	if req.JamMulai >= req.JamSelesai {
		return req, errors.New("jam mulai harus lebih awal dari jam selesai")
	}
	if req.Mode == "" {
		req.Mode = "Tatap Muka"
	}
	if strings.Contains(strings.ToLower(req.Mode), "online") && req.LinkMeet == "" && strings.HasPrefix(req.Lokasi, "http") {
		req.LinkMeet = req.Lokasi
	}
	if req.Lokasi == "" {
		return req, errors.New("lokasi ruangan atau tautan meeting wajib diisi")
	}
	if req.Kuota <= 0 {
		req.Kuota = 5
	}
	return req, nil
}

func (s *bimbinganService) CreateSchedule(ctx context.Context, userID int, req model.CreateBimbinganRequest) (*model.BimbinganSchedule, error) {
	lecturer, err := s.userRepo.FindLecturerByUserID(ctx, userID)
	if err != nil || lecturer == nil {
		return nil, errors.New("data profil dosen tidak ditemukan")
	}

	normalized, err := normalizeScheduleInput(req)
	if err != nil {
		return nil, err
	}

	return s.bimbinganRepo.CreateSchedule(ctx, lecturer.ID, normalized)
}

func (s *bimbinganService) UpdateSchedule(ctx context.Context, userID int, scheduleID int, req model.CreateBimbinganRequest) error {
	lecturer, err := s.userRepo.FindLecturerByUserID(ctx, userID)
	if err != nil || lecturer == nil {
		return errors.New("data profil dosen tidak ditemukan")
	}

	normalized, err := normalizeScheduleInput(req)
	if err != nil {
		return err
	}

	return s.bimbinganRepo.UpdateSchedule(ctx, scheduleID, lecturer.ID, normalized)
}

func (s *bimbinganService) DeleteSchedule(ctx context.Context, userID int, scheduleID int) error {
	lecturer, err := s.userRepo.FindLecturerByUserID(ctx, userID)
	if err != nil || lecturer == nil {
		return errors.New("data profil dosen tidak ditemukan")
	}
	return s.bimbinganRepo.DeleteSchedule(ctx, scheduleID, lecturer.ID)
}
