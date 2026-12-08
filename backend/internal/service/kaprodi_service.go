package service

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"strings"

	"github.com/hadinuryani/pemodelan-siakad/internal/model"
	"github.com/hadinuryani/pemodelan-siakad/internal/repository"
)

type KaprodiService interface {
	GetDashboard(ctx context.Context) (*model.KaprodiDashboardResponse, error)
	GetAllCourses(ctx context.Context) ([]model.CourseOffering, error)
	GetMasterData(ctx context.Context) ([]model.Lecturer, []model.Classroom, error)
	UpdatePeriod(ctx context.Context, req model.UpdatePeriodRequest) (*model.AcademicPeriod, error)
	CreateCourse(ctx context.Context, req model.CreateCourseRequest) (*model.CourseOffering, error)
	UpdateCourse(ctx context.Context, courseID int, req model.UpdateCourseRequest) error
	AddClassToCourse(ctx context.Context, courseID int, req model.CreateClassRequest) error
	UpdateClassPlotting(ctx context.Context, classID int, req model.UpdateClassPlottingRequest) error
	DeleteClass(ctx context.Context, classID int, reallocateToClassID *int) error
	GetProposals(ctx context.Context) ([]model.WaitingListProposal, error)
	ApproveNewClassProposal(ctx context.Context, courseID int, req model.ApproveNewClassRequest) (map[string]any, error)
	RejectNewClassProposal(ctx context.Context, courseID int, req model.RejectNewClassRequest) (map[string]any, error)
	AutoPlotClasses(ctx context.Context, req model.AutoPlotRequest) (*model.AutoPlotResponse, error)
	GetEscalatedStudents(ctx context.Context) ([]model.DosenStudentRecord, error)
	ApproveBypassKRS(ctx context.Context, studentID int, req model.ApproveBypassRequest) error
	GetAuditHistory(ctx context.Context) ([]model.AuditLogItem, error)
}

type kaprodiService struct {
	kaprodiRepo repository.KaprodiRepository
	krsRepo     repository.KRSRepository
	userRepo    repository.UserRepository
}

func NewKaprodiService(
	kaprodiRepo repository.KaprodiRepository,
	krsRepo repository.KRSRepository,
	userRepo repository.UserRepository,
) KaprodiService {
	return &kaprodiService{
		kaprodiRepo: kaprodiRepo,
		krsRepo:     krsRepo,
		userRepo:    userRepo,
	}
}

func (s *kaprodiService) GetMasterData(ctx context.Context) ([]model.Lecturer, []model.Classroom, error) {
	lecturers, err := s.userRepo.GetAllLecturers(ctx)
	if err != nil {
		return nil, nil, err
	}
	classrooms, err := s.userRepo.GetAllClassrooms(ctx)
	if err != nil {
		return nil, nil, err
	}
	return lecturers, classrooms, nil
}

func (s *kaprodiService) GetAllCourses(ctx context.Context) ([]model.CourseOffering, error) {
	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil || period == nil {
		return nil, errors.New("belum ada periode akademik aktif")
	}
	return s.krsRepo.GetCourseOfferings(ctx, period.ID, 0, true)
}

func (s *kaprodiService) buildProposals(ctx context.Context, courses []model.CourseOffering) ([]model.WaitingListProposal, error) {
	waitingMap, err := s.kaprodiRepo.GetAllActiveWaitingStudents(ctx)
	if err != nil {
		return nil, err
	}

	roomCapMap := make(map[int]int)
	if rooms, err := s.userRepo.GetAllClassrooms(ctx); err == nil {
		for _, rm := range rooms {
			roomCapMap[rm.ID] = rm.Kapasitas
		}
	}

	proposals := make([]model.WaitingListProposal, 0)
	for _, c := range courses {
		if c.StatusPenawaran != "DITAWARKAN" || c.TotalAntrean <= 0 {
			continue
		}

		nextLetter := string(rune('A' + len(c.Classes)))
		if len(c.Classes) >= 26 {
			nextLetter = fmt.Sprintf("K%d", len(c.Classes)+1)
		}

		kelasAsal := make([]string, 0, len(c.Classes))
		kapasitasBaru := 40
		maxKapasitasBaru := maxFallbackClassQuota
		var defaultPJMKID, defaultRuangID *int
		defaultPJMK := "Belum Ditetapkan"
		defaultRuang := "Belum Ditetapkan"

		for i, cl := range c.Classes {
			fullTag := ""
			if cl.Terisi >= cl.Kuota {
				fullTag = " Penuh"
			}
			kelasAsal = append(kelasAsal, fmt.Sprintf("%s (%d/%d%s)", cl.NamaKelas, cl.Terisi, cl.Kuota, fullTag))
			if i == 0 {
				if cl.Kuota > 0 {
					kapasitasBaru = cl.Kuota
				}
				defaultPJMKID = cl.PJMKID
				defaultPJMK = cl.NamaPJMK
				defaultRuangID = cl.RuangID
				defaultRuang = cl.NamaRuang
			}
		}
		if defaultRuangID != nil {
			if capVal, ok := roomCapMap[*defaultRuangID]; ok && capVal > 0 {
				maxKapasitasBaru = capVal
			}
		}
		if kapasitasBaru > maxKapasitasBaru {
			kapasitasBaru = maxKapasitasBaru
		}

		waiters := waitingMap[c.ID]
		if waiters == nil {
			waiters = make([]model.WaitingStudentItem, 0)
		}

		proposals = append(proposals, model.WaitingListProposal{
			ID:               fmt.Sprintf("PROP-%d", c.ID),
			CourseID:         c.ID,
			KodeMK:           c.Kode,
			NamaMK:           c.Nama,
			SKS:              c.SKS,
			Semester:         c.Semester,
			KelasAsal:        kelasAsal,
			JumlahAntrean:    c.TotalAntrean,
			AmbangBatas:      c.MinAntreanBaru,
			StatusCukup:      c.TotalAntrean >= c.MinAntreanBaru,
			UsulanKelas:      "Kelas " + nextLetter,
			ClassLetter:      nextLetter,
			KapasitasBaru:    kapasitasBaru,
			MaxKapasitasBaru: maxKapasitasBaru,
			DefaultPJMKID:    defaultPJMKID,
			DefaultPJMK:      defaultPJMK,
			DefaultRuangID:   defaultRuangID,
			DefaultRuang:     defaultRuang,
			WaitingStudents:  waiters,
		})
	}

	sort.Slice(proposals, func(i, j int) bool {
		return proposals[i].JumlahAntrean > proposals[j].JumlahAntrean
	})
	return proposals, nil
}

func (s *kaprodiService) GetProposals(ctx context.Context) ([]model.WaitingListProposal, error) {
	courses, err := s.GetAllCourses(ctx)
	if err != nil {
		return nil, err
	}
	return s.buildProposals(ctx, courses)
}

func (s *kaprodiService) GetEscalatedStudents(ctx context.Context) ([]model.DosenStudentRecord, error) {
	period, _ := s.krsRepo.GetActivePeriod(ctx)
	students, err := s.userRepo.FindEscalatedStudents(ctx)
	if err != nil {
		return nil, err
	}

	records := make([]model.DosenStudentRecord, 0, len(students))
	for _, st := range students {
		items, err := s.krsRepo.GetStudentKRSItems(ctx, st.ID)
		if err != nil {
			return nil, err
		}
		waitings, _ := s.krsRepo.GetStudentWaitingLists(ctx, st.ID)
		totalSKS := 0
		for _, it := range items {
			totalSKS += it.SKS
		}
		evalNotes := EvaluateDPAReviewNotes(&st, items)
		pastGrades, _ := s.userRepo.GetStudentGrades(ctx, st.ID)
		ipsHist, _, _ := BuildFullIPSHistory(&st, pastGrades, items, period)

		records = append(records, model.DosenStudentRecord{
			Student:      st,
			Items:        items,
			WaitingLists: waitings,
			IPSHistory:   ipsHist,
			TotalSKS:     totalSKS,
			EvalNotes:    evalNotes,
		})
	}
	return records, nil
}

func (s *kaprodiService) GetDashboard(ctx context.Context) (*model.KaprodiDashboardResponse, error) {
	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil || period == nil {
		return nil, errors.New("periode akademik aktif tidak ditemukan")
	}

	courses, err := s.krsRepo.GetCourseOfferings(ctx, period.ID, 0, true)
	if err != nil {
		return nil, err
	}

	proposals, err := s.buildProposals(ctx, courses)
	if err != nil {
		return nil, err
	}

	escalatedStudents, err := s.GetEscalatedStudents(ctx)
	if err != nil {
		return nil, err
	}

	auditHistory, err := s.kaprodiRepo.GetAuditHistory(ctx)
	if err != nil {
		return nil, err
	}

	totalMhs, sahCount, dpaApproved, waitingDPA, escalatedCount, err := s.userRepo.GetStudentStatsSummary(ctx)
	if err != nil {
		return nil, err
	}

	lecturers, _ := s.userRepo.GetAllLecturers(ctx)

	var totalRombel, totalKapasitas, totalTerisi, totalAntrean int
	criticalClasses := make([]model.CriticalClassItem, 0)

	for _, c := range courses {
		if c.StatusPenawaran != "DITAWARKAN" {
			continue
		}
		for _, cl := range c.Classes {
			totalRombel++
			totalKapasitas += cl.Kuota
			totalTerisi += cl.Terisi
			totalAntrean += cl.Antrean

			pct := 0
			if cl.Kuota > 0 {
				pct = (cl.Terisi * 100) / cl.Kuota
			}
			if pct >= 80 || cl.Antrean > 0 {
				criticalClasses = append(criticalClasses, model.CriticalClassItem{
					CourseID:   c.ID,
					ClassID:    cl.ID,
					Kode:       c.Kode,
					Nama:       c.Nama,
					SKS:        c.SKS,
					Kelas:      cl.NamaKelas,
					Kuota:      cl.Kuota,
					Terisi:     cl.Terisi,
					Antrean:    cl.Antrean,
					Percentage: pct,
					PJMK:       cl.NamaPJMK,
					Ruang:      cl.NamaRuang,
				})
			}
		}
	}

	sort.Slice(criticalClasses, func(i, j int) bool {
		if criticalClasses[i].Antrean != criticalClasses[j].Antrean {
			return criticalClasses[i].Antrean > criticalClasses[j].Antrean
		}
		return criticalClasses[i].Percentage > criticalClasses[j].Percentage
	})

	proposalsReady := 0
	for _, p := range proposals {
		if p.StatusCukup {
			proposalsReady++
		}
	}

	keterisianPersen := 0
	if totalKapasitas > 0 {
		keterisianPersen = (totalTerisi * 100) / totalKapasitas
	}

	return &model.KaprodiDashboardResponse{
		Periode: period,
		Summary: model.KaprodiSummaryMetrics{
			TotalMK:          len(courses),
			TotalRombel:      totalRombel,
			TotalKapasitas:   totalKapasitas,
			TotalTerisi:      totalTerisi,
			TotalAntrean:     totalAntrean,
			KeterisianPersen: keterisianPersen,
			ProposalsReady:   proposalsReady,
			EscalatedCount:   escalatedCount,
			SahCount:         sahCount,
			DPAApprovedCount: dpaApproved,
			WaitingDPACount:  waitingDPA,
			TotalMahasiswa:   totalMhs,
			TotalDosen:       len(lecturers),
		},
		CriticalClasses:   criticalClasses,
		Proposals:         proposals,
		EscalatedStudents: escalatedStudents,
		AuditHistory:      auditHistory,
	}, nil
}

func (s *kaprodiService) UpdatePeriod(ctx context.Context, req model.UpdatePeriodRequest) (*model.AcademicPeriod, error) {
	current, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil || current == nil {
		return nil, errors.New("periode akademik aktif tidak ditemukan")
	}

	if req.Status == "" {
		req.Status = current.Status
	}
	if req.Status == "DITUTUP" {
		req.Fase = "DITUTUP"
	} else if req.Status == "BELUM_DIBUKA" {
		req.Fase = "PRA_KRS"
	} else if req.Fase == "" || req.Fase == "DITUTUP" || req.Fase == "PRA_KRS" {
		req.Fase = "KRS"
	}

	if req.TahunAkademik == "" {
		req.TahunAkademik = current.TahunAkademik
	}
	if req.Semester == "" {
		req.Semester = current.Semester
	}
	if req.TanggalMulai == "" {
		req.TanggalMulai = current.TanggalMulai
	}
	if req.TanggalSelesaiKRS == "" {
		req.TanggalSelesaiKRS = current.TanggalSelesaiKRS
	}
	if req.TanggalMulaiKPRS == "" {
		req.TanggalMulaiKPRS = current.TanggalMulaiKPRS
	}
	if req.TanggalSelesai == "" {
		req.TanggalSelesai = current.TanggalSelesai
	}

	if err := s.kaprodiRepo.UpdatePeriod(ctx, current.ID, req, current.Status); err != nil {
		return nil, err
	}
	return s.krsRepo.GetActivePeriod(ctx)
}

func (s *kaprodiService) CreateCourse(ctx context.Context, req model.CreateCourseRequest) (*model.CourseOffering, error) {
	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil || period == nil {
		return nil, errors.New("periode akademik aktif tidak ditemukan")
	}
	if strings.TrimSpace(req.Kode) == "" || strings.TrimSpace(req.Nama) == "" {
		return nil, errors.New("kode dan nama mata kuliah wajib diisi")
	}
	if req.SKS <= 0 {
		req.SKS = 3
	}
	if req.SKSTeori <= 0 {
		req.SKSTeori = req.SKS
	}
	if req.Semester <= 0 {
		req.Semester = 1
	}
	if req.Sifat == "" {
		req.Sifat = "Wajib"
	}
	if req.Kurikulum == "" {
		req.Kurikulum = "Kurikulum 2022 (OBE)"
	}
	if req.Prasyarat == "" {
		req.Prasyarat = "-"
	}
	if req.MinAntreanBaru <= 0 {
		req.MinAntreanBaru = 20
	}
	if req.StatusPenawaran == "" {
		req.StatusPenawaran = "DITAWARKAN"
	}

	if req.StatusPenawaran == "DITAWARKAN" {
		cands := make([]scheduleSlotCandidate, 0)
		if len(req.RombelConfigs) > 0 {
			for idx, rc := range req.RombelConfigs {
				hari := rc.Hari
				if hari == "" {
					hari = req.Hari
				}
				jm := normalizeHHMM(rc.JamMulai)
				if jm == "" {
					jm = normalizeHHMM(req.JamMulai)
				}
				js := normalizeHHMM(rc.JamSelesai)
				if js == "" {
					js = normalizeHHMM(req.JamSelesai)
				}
				rID := rc.RuangID
				if rID == nil {
					rID = req.RuangID
				}
				pID := rc.PJMKID
				if pID == nil {
					pID = req.PJMKID
				}
				lbl := rc.NamaKelas
				if lbl == "" {
					lbl = string(rune('A' + idx))
				}
				cands = append(cands, scheduleSlotCandidate{
					Hari:       hari,
					JamMulai:   jm,
					JamSelesai: js,
					RuangID:    rID,
					PJMKID:     pID,
					Label:      fmt.Sprintf("%s Kelas %s", strings.ToUpper(strings.TrimSpace(req.Kode)), lbl),
				})
				q := rc.Kuota
				if q <= 0 {
					q = req.KuotaPerKelas
				}
				if q > 0 {
					if _, err := s.validateQuotaAgainstRoom(ctx, rID, q, "rombel mata kuliah baru"); err != nil {
						return nil, err
					}
				}
			}
		} else if req.JumlahKelas <= 1 {
			cands = append(cands, scheduleSlotCandidate{
				Hari:       req.Hari,
				JamMulai:   normalizeHHMM(req.JamMulai),
				JamSelesai: normalizeHHMM(req.JamSelesai),
				RuangID:    req.RuangID,
				PJMKID:     req.PJMKID,
				Label:      fmt.Sprintf("%s Kelas A", strings.ToUpper(strings.TrimSpace(req.Kode))),
			})
			if req.KuotaPerKelas > 0 {
				if _, err := s.validateQuotaAgainstRoom(ctx, req.RuangID, req.KuotaPerKelas, "rombel mata kuliah baru"); err != nil {
					return nil, err
				}
			}
		}
		if err := s.validateScheduleCandidates(ctx, period.ID, 0, cands); err != nil {
			return nil, err
		}
	}

	return s.kaprodiRepo.CreateCourse(ctx, period.ID, req)
}

func (s *kaprodiService) UpdateCourse(ctx context.Context, courseID int, req model.UpdateCourseRequest) error {
	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil || period == nil {
		return errors.New("periode akademik aktif tidak ditemukan")
	}

	if req.StatusPenawaran != nil && *req.StatusPenawaran == "DITAWARKAN" {
		courses, err := s.krsRepo.GetCourseOfferings(ctx, period.ID, 0, true)
		if err != nil {
			return err
		}
		for _, c := range courses {
			if c.ID == courseID && c.StatusPenawaran != "DITAWARKAN" && len(c.Classes) > 0 {
				cands := make([]scheduleSlotCandidate, 0, len(c.Classes))
				for _, cl := range c.Classes {
					jm, js := resolveClassSlotTimes(cl)
					cands = append(cands, scheduleSlotCandidate{
						Hari:       cl.Hari,
						JamMulai:   jm,
						JamSelesai: js,
						RuangID:    cl.RuangID,
						PJMKID:     cl.PJMKID,
						Label:      fmt.Sprintf("%s Kelas %s", c.Kode, cl.NamaKelas),
					})
				}
				if err := s.validateScheduleCandidates(ctx, period.ID, 0, cands); err != nil {
					return err
				}
				break
			}
		}
	}

	return s.kaprodiRepo.UpdateCourse(ctx, period.ID, courseID, req)
}

func (s *kaprodiService) AddClassToCourse(ctx context.Context, courseID int, req model.CreateClassRequest) error {
	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil || period == nil {
		return errors.New("periode akademik aktif tidak ditemukan")
	}

	courses, err := s.krsRepo.GetCourseOfferings(ctx, period.ID, 0, true)
	if err != nil {
		return err
	}
	var target *model.CourseOffering
	for i := range courses {
		if courses[i].ID == courseID {
			target = &courses[i]
			break
		}
	}
	if target == nil {
		return errors.New("mata kuliah tidak ditemukan")
	}

	if strings.TrimSpace(req.NamaKelas) == "" {
		req.NamaKelas = string(rune('A' + len(target.Classes)))
	}
	if req.Kuota <= 0 {
		req.Kuota = 40
	}
	if _, err := s.validateQuotaAgainstRoom(ctx, req.RuangID, req.Kuota, "rombel baru"); err != nil {
		return err
	}
	if req.Hari == "" {
		req.Hari = "Kamis"
	}
	if req.JamMulai == "" {
		req.JamMulai = "13:00"
	}
	if req.JamSelesai == "" {
		req.JamSelesai = "15:30"
	}
	req.JamMulai = normalizeHHMM(req.JamMulai)
	req.JamSelesai = normalizeHHMM(req.JamSelesai)

	if err := s.validateScheduleCandidates(ctx, period.ID, 0, []scheduleSlotCandidate{{
		Hari:       req.Hari,
		JamMulai:   req.JamMulai,
		JamSelesai: req.JamSelesai,
		RuangID:    req.RuangID,
		PJMKID:     req.PJMKID,
		Label:      fmt.Sprintf("%s Kelas %s", target.Kode, req.NamaKelas),
	}}); err != nil {
		return err
	}

	return s.kaprodiRepo.AddClassToCourse(ctx, period.ID, courseID, req)
}

func (s *kaprodiService) UpdateClassPlotting(ctx context.Context, classID int, req model.UpdateClassPlottingRequest) error {
	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil || period == nil {
		return errors.New("periode akademik aktif tidak ditemukan")
	}

	existing, err := s.krsRepo.FindClassByID(ctx, classID)
	if err != nil {
		return err
	}
	if existing == nil {
		return errors.New("rombel kelas tidak ditemukan")
	}

	targetQuota := existing.Kuota
	if req.Kuota != nil {
		targetQuota = *req.Kuota
		if targetQuota < existing.Terisi {
			return fmt.Errorf("kapasitas kuota (%d) tidak boleh lebih kecil dari jumlah mahasiswa terdaftar (%d)", targetQuota, existing.Terisi)
		}
	}

	hari := existing.Hari
	if req.Hari != nil {
		hari = strings.TrimSpace(*req.Hari)
		req.Hari = &hari
	}
	jm, js := resolveClassSlotTimes(*existing)
	if req.JamMulai != nil {
		jm = normalizeHHMM(*req.JamMulai)
		req.JamMulai = &jm
	}
	if req.JamSelesai != nil {
		js = normalizeHHMM(*req.JamSelesai)
		req.JamSelesai = &js
	}
	ruangID := existing.RuangID
	if req.RuangID != nil {
		if *req.RuangID > 0 {
			ruangID = req.RuangID
		} else {
			ruangID = nil
		}
	}
	if req.Kuota != nil || req.RuangID != nil {
		if _, err := s.validateQuotaAgainstRoom(ctx, ruangID, targetQuota, "rombel"); err != nil {
			return err
		}
	}
	pjmkID := existing.PJMKID
	if req.PJMKID != nil {
		if *req.PJMKID > 0 {
			pjmkID = req.PJMKID
		} else {
			pjmkID = nil
		}
	}

	if err := s.validateScheduleCandidates(ctx, period.ID, classID, []scheduleSlotCandidate{{
		Hari:       hari,
		JamMulai:   jm,
		JamSelesai: js,
		RuangID:    ruangID,
		PJMKID:     pjmkID,
		Label:      "Kelas " + existing.NamaKelas,
	}}); err != nil {
		return err
	}

	return s.kaprodiRepo.UpdateClassPlotting(ctx, classID, req)
}

func (s *kaprodiService) DeleteClass(ctx context.Context, classID int, reallocateToClassID *int) error {
	return s.kaprodiRepo.DeleteClass(ctx, classID, reallocateToClassID)
}

// ApproveNewClassProposal mengeksekusi BPMN Task: Sahkan Pembukaan Kelas Baru + Auto-Enroll Antrean
func (s *kaprodiService) ApproveNewClassProposal(ctx context.Context, courseID int, req model.ApproveNewClassRequest) (map[string]any, error) {
	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil || period == nil {
		return nil, errors.New("periode akademik aktif tidak ditemukan")
	}

	courses, err := s.krsRepo.GetCourseOfferings(ctx, period.ID, 0, true)
	if err != nil {
		return nil, err
	}
	var course *model.CourseOffering
	for i := range courses {
		if courses[i].ID == courseID {
			course = &courses[i]
			break
		}
	}
	if course == nil {
		return nil, errors.New("mata kuliah tidak ditemukan")
	}

	if req.Hari == "" {
		req.Hari = "Kamis"
	}
	if req.JamMulai == "" {
		req.JamMulai = "10:30"
	}
	if req.JamSelesai == "" {
		req.JamSelesai = "13:00"
	}
	req.JamMulai = normalizeHHMM(req.JamMulai)
	req.JamSelesai = normalizeHHMM(req.JamSelesai)

	nextLetter := string(rune('A' + len(course.Classes)))
	if len(course.Classes) >= 26 {
		nextLetter = fmt.Sprintf("K%d", len(course.Classes)+1)
	}

	var ruangPtr, pjmkPtr *int
	if req.RuangID > 0 {
		ruangPtr = &req.RuangID
	}
	if req.PJMKID > 0 {
		pjmkPtr = &req.PJMKID
	}

	selectedRoom, err := s.validateQuotaAgainstRoom(ctx, ruangPtr, req.KapasitasBaru, "kelas baru")
	if err != nil {
		return nil, err
	}

	if err := s.validateScheduleCandidates(ctx, period.ID, 0, []scheduleSlotCandidate{{
		Hari:       req.Hari,
		JamMulai:   req.JamMulai,
		JamSelesai: req.JamSelesai,
		RuangID:    ruangPtr,
		PJMKID:     pjmkPtr,
		Label:      fmt.Sprintf("%s Kelas %s", course.Kode, nextLetter),
	}}); err != nil {
		return nil, err
	}

	// Cari nama dosen & ruang untuk audit log
	picLecturer := "Dosen Pengampu"
	picRoom := "Ruang Perkuliahan"
	if req.PJMKID > 0 {
		if lec, err := s.userRepo.FindLecturerByID(ctx, req.PJMKID); err == nil && lec != nil {
			picLecturer = lec.Nama
		}
	}
	if selectedRoom != nil {
		picRoom = selectedRoom.Nama
	}

	waitingMap, err := s.kaprodiRepo.GetAllActiveWaitingStudents(ctx)
	if err != nil {
		return nil, err
	}
	waiters := waitingMap[courseID]

	enrolls := make([]repository.AutoEnrollAction, 0)
	conflicts := make([]repository.ConflictSkipAction, 0)

	// Evaluasi setiap mahasiswa antrean (prasyarat, SKS, dan jadwal terhadap kelas baru)
	for _, w := range waiters {
		if len(enrolls) >= req.KapasitasBaru {
			break
		}
		st, err := s.userRepo.FindStudentByID(ctx, w.StudentID)
		if err != nil || st == nil {
			continue
		}
		existingItems, _ := s.krsRepo.GetStudentKRSItems(ctx, st.ID)
		pastGrades, _ := s.userRepo.GetStudentGrades(ctx, st.ID)
		waitListRecords, _ := s.krsRepo.GetStudentWaitingLists(ctx, st.ID)

		var wlID int
		for _, wl := range waitListRecords {
			if wl.CourseID == courseID && wl.Status == "MENUNGGU_KUOTA" {
				wlID = wl.ID
				break
			}
		}
		if wlID == 0 {
			continue
		}

		// Validasi 1: Prasyarat
		history, passedMap, _ := BuildFullIPSHistory(st, pastGrades, existingItems, period)
		passedSKS := CalcPassedSKS(history)
		if ok, missing := CheckCoursePrerequisite(course.Prasyarat, passedMap, passedSKS); !ok {
			conflicts = append(conflicts, repository.ConflictSkipAction{
				WaitingListID: wlID,
				ConflictNote:  fmt.Sprintf("Prasyarat \"%s\" belum terpenuhi", missing),
			})
			continue
		}

		// Validasi 2: Sudah pernah diambil atau melebihi batas SKS
		alreadyTaken := false
		currentSKS := 0
		var clashItem *model.KRSItemDetail
		for idx, it := range existingItems {
			currentSKS += it.SKS
			if it.CourseID == courseID {
				alreadyTaken = true
			}
			if it.CourseID != courseID && IsTimeOverlap(it.Hari, it.JamMulai, it.JamSelesai, req.Hari, req.JamMulai, req.JamSelesai) {
				clashItem = &existingItems[idx]
			}
		}

		if !alreadyTaken && currentSKS+course.SKS > st.SKSMaks {
			conflicts = append(conflicts, repository.ConflictSkipAction{
				WaitingListID: wlID,
				ConflictNote:  fmt.Sprintf("Melebihi batas maksimal %d SKS", st.SKSMaks),
			})
			continue
		}

		if clashItem != nil {
			conflicts = append(conflicts, repository.ConflictSkipAction{
				WaitingListID: wlID,
				ConflictNote:  fmt.Sprintf("Bentrok jadwal %s (%s-%s) dengan %s Kelas %s", req.Hari, req.JamMulai, req.JamSelesai, clashItem.KodeMK, clashItem.NamaKelas),
			})
			continue
		}

		enrolls = append(enrolls, repository.AutoEnrollAction{
			StudentID:       st.ID,
			WaitingListID:   wlID,
			NeedsRevalidate: st.StatusKRS == "KRS_SAH",
			AutoNote:        fmt.Sprintf("Terdaftar otomatis dari antrean ke %s Kelas %s", course.Kode, nextLetter),
		})
	}

	remainingQueue := max(0, len(waiters)-len(enrolls)-len(conflicts))
	volumeNote := fmt.Sprintf("%d Mahasiswa Antrean Terdaftar Otomatis (%d dilewati bentrok)", len(enrolls), len(conflicts))
	if remainingQueue > 0 {
		volumeNote = fmt.Sprintf("%d Mahasiswa Antrean Terdaftar Otomatis (%d dilewati bentrok, %d tertahan batas kuota %d kursi)", len(enrolls), len(conflicts), remainingQueue, req.KapasitasBaru)
	}

	audit := model.AuditLogItem{
		Tipe:   "Pembukaan Kelas Baru",
		Judul:  fmt.Sprintf("%s (Kelas %s • Kuota %d)", course.Nama, nextLetter, req.KapasitasBaru),
		Kode:   course.Kode,
		PIC:    fmt.Sprintf("%s • %s", picLecturer, picRoom),
		Volume: volumeNote,
		Status: "Disahkan & Ter-Enroll",
	}

	if err := s.kaprodiRepo.ApproveNewClassAndAutoEnroll(ctx, period.ID, course, nextLetter, req, enrolls, conflicts, audit); err != nil {
		return nil, err
	}

	msg := fmt.Sprintf("Kelas %s (%s) berhasil dibuka (batas %d kursi)! %d mahasiswa otomatis terdaftar.", nextLetter, course.Nama, req.KapasitasBaru, len(enrolls))
	if remainingQueue > 0 {
		msg += fmt.Sprintf(" %d pengantre tersisa di antrean karena pembatasan kuota kelas baru.", remainingQueue)
	}

	return map[string]any{
		"message":         msg,
		"class_letter":    nextLetter,
		"quota_limit":     req.KapasitasBaru,
		"enrolled_count":  len(enrolls),
		"conflict_count":  len(conflicts),
		"remaining_queue": remainingQueue,
	}, nil
}

const maxFallbackClassQuota = 50

// validateQuotaAgainstRoom memastikan kuota rombel dibatasi agar tidak melebihi daya tampung fisik ruang.
func (s *kaprodiService) validateQuotaAgainstRoom(ctx context.Context, ruangID *int, quota int, contextLabel string) (*model.Classroom, error) {
	if quota <= 0 {
		return nil, fmt.Errorf("pembatasan kuota %s: kapasitas kelas minimal 1 kursi", contextLabel)
	}
	var selectedRoom *model.Classroom
	if ruangID != nil && *ruangID > 0 {
		if rooms, err := s.userRepo.GetAllClassrooms(ctx); err == nil {
			for i := range rooms {
				if rooms[i].ID == *ruangID {
					selectedRoom = &rooms[i]
					break
				}
			}
		}
	}
	if selectedRoom != nil && selectedRoom.Kapasitas > 0 {
		if quota > selectedRoom.Kapasitas {
			return nil, fmt.Errorf(
				"pembatasan kuota %s: kapasitas %d kursi melebihi batas daya tampung ruang %s (%d kursi)",
				contextLabel, quota, selectedRoom.Nama, selectedRoom.Kapasitas,
			)
		}
		return selectedRoom, nil
	}
	if quota > maxFallbackClassQuota {
		return nil, fmt.Errorf(
			"pembatasan kuota %s: kapasitas maksimal adalah %d kursi",
			contextLabel, maxFallbackClassQuota,
		)
	}
	return selectedRoom, nil
}

// RejectNewClassProposal mengeksekusi BPMN Task: Menolak Pembukaan Kelas Baru & Mengirim Info ke Mahasiswa
func (s *kaprodiService) RejectNewClassProposal(ctx context.Context, courseID int, req model.RejectNewClassRequest) (map[string]any, error) {
	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil || period == nil {
		return nil, errors.New("periode akademik aktif tidak ditemukan")
	}

	course, err := s.krsRepo.FindCourseByID(ctx, courseID)
	if err != nil {
		return nil, err
	}
	if course == nil {
		return nil, errors.New("mata kuliah tidak ditemukan")
	}

	waitingMap, err := s.kaprodiRepo.GetAllActiveWaitingStudents(ctx)
	if err != nil {
		return nil, err
	}
	waiters := waitingMap[courseID]
	if len(waiters) == 0 {
		return nil, errors.New("tidak ada antrean aktif yang menunggu untuk mata kuliah ini")
	}

	reason := strings.TrimSpace(req.AlasanPenolakan)
	if reason == "" {
		reason = "Kapasitas ruang atau ketersediaan dosen pengampu belum memungkinkan pembukaan kelas baru saat ini."
	}

	audit := model.AuditLogItem{
		Tipe:   "Penolakan Kelas Baru",
		Judul:  fmt.Sprintf("%s (%d Antrean)", course.Nama, len(waiters)),
		Kode:   course.Kode,
		PIC:    "Kaprodi",
		Volume: fmt.Sprintf("%d Mahasiswa Antrean Diberitahu • %s", len(waiters), reason),
		Status: "Belum Dapat Dibuka",
	}

	rejectedCount, err := s.kaprodiRepo.RejectNewClassProposal(ctx, courseID, reason, audit)
	if err != nil {
		return nil, err
	}

	return map[string]any{
		"message":        fmt.Sprintf("Usulan kelas baru untuk %s ditolak. %d mahasiswa antrean telah diberi notifikasi.", course.Nama, rejectedCount),
		"rejected_count": rejectedCount,
	}, nil
}

type scheduleSlotCandidate struct {
	Hari       string
	JamMulai   string
	JamSelesai string
	RuangID    *int
	PJMKID     *int
	Label      string
}

func normalizeHHMM(raw string) string {
	t := strings.TrimSpace(raw)
	if len(t) >= 5 {
		return t[:5]
	}
	return t
}

func resolveClassSlotTimes(cl model.ClassOffering) (string, string) {
	jm, js := normalizeHHMM(cl.JamMulai), normalizeHHMM(cl.JamSelesai)
	if (jm == "" || js == "") && cl.Jam != "" {
		parts := strings.Split(cl.Jam, "-")
		if len(parts) == 2 {
			jm = normalizeHHMM(parts[0])
			js = normalizeHHMM(parts[1])
		}
	}
	return jm, js
}

func (s *kaprodiService) validateScheduleCandidates(
	ctx context.Context,
	periodID int,
	excludeClassID int,
	candidates []scheduleSlotCandidate,
) error {
	if len(candidates) == 0 {
		return nil
	}

	courses, err := s.krsRepo.GetCourseOfferings(ctx, periodID, 0, true)
	if err != nil {
		return err
	}

	type activeSlot struct {
		ClassID    int
		CourseCode string
		CourseName string
		ClassName  string
		Hari       string
		JamMulai   string
		JamSelesai string
		RuangID    *int
		RoomName   string
		PJMKID     *int
		LectName   string
	}

	activeSlots := make([]activeSlot, 0)
	for _, c := range courses {
		if c.StatusPenawaran != "DITAWARKAN" {
			continue
		}
		for _, cl := range c.Classes {
			if cl.ID == excludeClassID {
				continue
			}
			jm, js := resolveClassSlotTimes(cl)
			if cl.Hari == "" || strings.EqualFold(cl.Hari, "Belum Ditentukan") || jm == "" || js == "" {
				continue
			}
			activeSlots = append(activeSlots, activeSlot{
				ClassID:    cl.ID,
				CourseCode: c.Kode,
				CourseName: c.Nama,
				ClassName:  cl.NamaKelas,
				Hari:       cl.Hari,
				JamMulai:   jm,
				JamSelesai: js,
				RuangID:    cl.RuangID,
				RoomName:   cl.NamaRuang,
				PJMKID:     cl.PJMKID,
				LectName:   cl.NamaPJMK,
			})
		}
	}

	for _, cand := range candidates {
		hari := strings.TrimSpace(cand.Hari)
		jm, js := normalizeHHMM(cand.JamMulai), normalizeHHMM(cand.JamSelesai)
		if jm != "" && js != "" && jm >= js {
			return fmt.Errorf("jadwal tidak valid (%s): jam selesai (%s) harus lebih akhir dari jam mulai (%s)", cand.Label, js, jm)
		}
		if hari == "" || strings.EqualFold(hari, "Belum Ditentukan") || jm == "" || js == "" {
			continue
		}

		for _, other := range activeSlots {
			if !IsTimeOverlap(hari, jm, js, other.Hari, other.JamMulai, other.JamSelesai) {
				continue
			}
			targetLabel := other.CourseCode
			if other.ClassName != "" {
				targetLabel = fmt.Sprintf("%s (%s - Kelas %s)", other.CourseCode, other.CourseName, other.ClassName)
			}
			if cand.RuangID != nil && *cand.RuangID > 0 && other.RuangID != nil && *other.RuangID == *cand.RuangID {
				roomLabel := other.RoomName
				if roomLabel == "" || roomLabel == "Belum Ditetapkan" {
					roomLabel = fmt.Sprintf("Ruang #%d", *cand.RuangID)
				}
				return fmt.Errorf(
					"bentrok jadwal ruangan: %s sudah digunakan untuk %s pada hari %s (%s - %s)",
					roomLabel, targetLabel, other.Hari, other.JamMulai, other.JamSelesai,
				)
			}
			if cand.PJMKID != nil && *cand.PJMKID > 0 && other.PJMKID != nil && *other.PJMKID == *cand.PJMKID {
				lecLabel := other.LectName
				if lecLabel == "" || lecLabel == "Belum Ditetapkan" {
					lecLabel = fmt.Sprintf("Dosen #%d", *cand.PJMKID)
				}
				return fmt.Errorf(
					"bentrok jadwal dosen (PJMK): %s sudah dijadwalkan mengajar %s pada hari %s (%s - %s)",
					lecLabel, targetLabel, other.Hari, other.JamMulai, other.JamSelesai,
				)
			}
		}

		activeSlots = append(activeSlots, activeSlot{
			CourseCode: cand.Label,
			CourseName: cand.Label,
			ClassName:  "",
			Hari:       hari,
			JamMulai:   jm,
			JamSelesai: js,
			RuangID:    cand.RuangID,
			PJMKID:     cand.PJMKID,
		})
	}

	return nil
}

func (s *kaprodiService) ApproveBypassKRS(ctx context.Context, studentID int, req model.ApproveBypassRequest) error {
	period, _ := s.krsRepo.GetActivePeriod(ctx)
	st, err := s.userRepo.FindStudentByID(ctx, studentID)
	if err != nil || st == nil {
		return errors.New("data mahasiswa tidak ditemukan")
	}

	if st.StatusKRS == "KRS_SAH" {
		return errors.New("KRS mahasiswa ini sudah berstatus Sah")
	}

	items, err := s.krsRepo.GetStudentKRSItems(ctx, st.ID)
	if err != nil {
		return err
	}
	if len(items) == 0 {
		return errors.New("mahasiswa belum memilih mata kuliah pada KRS-nya")
	}
	totalSKS := 0
	for _, it := range items {
		totalSKS += it.SKS
	}

	catatan := strings.TrimSpace(req.CatatanKaprodi)
	if catatan == "" {
		catatan = "Pengesahan langsung oleh Kaprodi (hak validasi diambil alih setelah masa KRS & KPRS berakhir)"
	}

	audit := model.AuditLogItem{
		Tipe:   "Pengesahan Pasca-KPRS",
		Judul:  fmt.Sprintf("%s (%s)", st.Nama, st.NIM),
		Kode:   fmt.Sprintf("%d SKS", totalSKS),
		PIC:    fmt.Sprintf("DPA: %s", st.DPANama),
		Volume: catatan,
		Status: "Dokumen Sah Diterbitkan",
	}

	krsNumber := GenerateKRSNumber(period, st.NIM)
	return s.kaprodiRepo.ApproveBypassKRS(ctx, st.ID, krsNumber, audit)
}

func (s *kaprodiService) GetAuditHistory(ctx context.Context) ([]model.AuditLogItem, error) {
	return s.kaprodiRepo.GetAuditHistory(ctx)
}

// AutoPlotClasses menjalankan penjadwalan & plotting dosen/ruang otomatis berbasis constraint anti-bentrok dan pemerataan beban SKS
type autoPlotSlot struct {
	classID    int
	courseID   int
	sks        int
	isPrak     bool
	kuota      int
	hari       string
	jamMulai   string
	jamSelesai string
	pjmkID     int
	ruangID    int
	needsPlot  bool
}

func runAutoPlotPass(
	base []autoPlotSlot,
	lecturers []model.Lecturer,
	classrooms []model.Classroom,
	rebalanceAll bool,
	timeBands [][2]string,
) ([]autoPlotSlot, int) {
	slots := make([]autoPlotSlot, len(base))
	copy(slots, base)

	// Tandai kelas yang belum lengkap, perlu penyeimbangan ulang, atau bentrok
	for i := range slots {
		if rebalanceAll || slots[i].pjmkID == 0 || slots[i].ruangID == 0 || slots[i].hari == "" || slots[i].jamMulai == "" {
			slots[i].needsPlot = true
			continue
		}
		for j := 0; j < i; j++ {
			if slots[j].needsPlot {
				continue
			}
			if IsTimeOverlap(slots[i].hari, slots[i].jamMulai, slots[i].jamSelesai, slots[j].hari, slots[j].jamMulai, slots[j].jamSelesai) {
				if slots[i].pjmkID == slots[j].pjmkID || slots[i].ruangID == slots[j].ruangID {
					slots[i].needsPlot = true
					break
				}
			}
		}
	}

	lecturerSKS := make(map[int]int)
	lecturerCourses := make(map[int]map[int]bool)
	for _, sl := range slots {
		if !sl.needsPlot && sl.pjmkID > 0 {
			lecturerSKS[sl.pjmkID] += sl.sks
			if lecturerCourses[sl.pjmkID] == nil {
				lecturerCourses[sl.pjmkID] = make(map[int]bool)
			}
			lecturerCourses[sl.pjmkID][sl.courseID] = true
		}
	}

	days := []string{"Senin", "Selasa", "Rabu", "Kamis", "Jumat"}

	isLecturerFree := func(lecID int, day, jm, js string, selfID int) bool {
		for _, other := range slots {
			if other.classID == selfID || other.needsPlot || other.pjmkID != lecID {
				continue
			}
			if IsTimeOverlap(day, jm, js, other.hari, other.jamMulai, other.jamSelesai) {
				return false
			}
		}
		return true
	}

	isRoomFree := func(roomID int, day, jm, js string, selfID int) bool {
		for _, other := range slots {
			if other.classID == selfID || other.needsPlot || other.ruangID != roomID {
				continue
			}
			if IsTimeOverlap(day, jm, js, other.hari, other.jamMulai, other.jamSelesai) {
				return false
			}
		}
		return true
	}

	for i := range slots {
		target := &slots[i]
		if !target.needsPlot {
			continue
		}

		type candidateTime struct {
			hari, jm, js string
		}
		var candTimes []candidateTime
		if target.hari != "" && target.jamMulai != "" && target.jamSelesai != "" {
			candTimes = append(candTimes, candidateTime{target.hari, target.jamMulai, target.jamSelesai})
		}
		for _, d := range days {
			for _, tb := range timeBands {
				if d == target.hari && tb[0] == target.jamMulai && tb[1] == target.jamSelesai {
					continue
				}
				candTimes = append(candTimes, candidateTime{d, tb[0], tb[1]})
			}
		}

		sortedLec := make([]model.Lecturer, len(lecturers))
		copy(sortedLec, lecturers)
		sort.SliceStable(sortedLec, func(a, b int) bool {
			la, lb := sortedLec[a].ID, sortedLec[b].ID
			if lecturerSKS[la] != lecturerSKS[lb] {
				return lecturerSKS[la] < lecturerSKS[lb]
			}
			return len(lecturerCourses[la]) < len(lecturerCourses[lb])
		})

		sortedRooms := make([]model.Classroom, len(classrooms))
		copy(sortedRooms, classrooms)
		sort.SliceStable(sortedRooms, func(a, b int) bool {
			ra, rb := sortedRooms[a], sortedRooms[b]
			labA := strings.HasPrefix(strings.ToUpper(ra.Kode), "LAB")
			labB := strings.HasPrefix(strings.ToUpper(rb.Kode), "LAB")
			if target.isPrak && labA != labB {
				return labA
			}
			if !target.isPrak && labA != labB {
				return !labA
			}
			fitA := ra.Kapasitas >= target.kuota
			fitB := rb.Kapasitas >= target.kuota
			if fitA != fitB {
				return fitA
			}
			return ra.Kapasitas < rb.Kapasitas
		})

		for _, ct := range candTimes {
			chosenRoom := 0
			for _, rm := range sortedRooms {
				if isRoomFree(rm.ID, ct.hari, ct.jm, ct.js, target.classID) {
					chosenRoom = rm.ID
					break
				}
			}
			if chosenRoom == 0 {
				continue
			}

			chosenLec := 0
			for _, lc := range sortedLec {
				if isLecturerFree(lc.ID, ct.hari, ct.jm, ct.js, target.classID) {
					chosenLec = lc.ID
					break
				}
			}
			if chosenLec == 0 {
				continue
			}

			target.hari = ct.hari
			target.jamMulai = ct.jm
			target.jamSelesai = ct.js
			target.ruangID = chosenRoom
			target.pjmkID = chosenLec
			target.needsPlot = false

			lecturerSKS[chosenLec] += target.sks
			if lecturerCourses[chosenLec] == nil {
				lecturerCourses[chosenLec] = make(map[int]bool)
			}
			lecturerCourses[chosenLec][target.courseID] = true
			break
		}
		target.needsPlot = false
	}

	remainingConflicts := 0
	for i := 0; i < len(slots); i++ {
		if slots[i].pjmkID == 0 || slots[i].ruangID == 0 || slots[i].hari == "" || slots[i].jamMulai == "" {
			remainingConflicts++
		}
		for j := i + 1; j < len(slots); j++ {
			if IsTimeOverlap(slots[i].hari, slots[i].jamMulai, slots[i].jamSelesai, slots[j].hari, slots[j].jamMulai, slots[j].jamSelesai) {
				if (slots[i].pjmkID > 0 && slots[i].pjmkID == slots[j].pjmkID) || (slots[i].ruangID > 0 && slots[i].ruangID == slots[j].ruangID) {
					remainingConflicts++
				}
			}
		}
	}

	return slots, remainingConflicts
}

func (s *kaprodiService) AutoPlotClasses(ctx context.Context, req model.AutoPlotRequest) (*model.AutoPlotResponse, error) {
	period, err := s.krsRepo.GetActivePeriod(ctx)
	if err != nil || period == nil {
		return nil, errors.New("periode akademik aktif tidak ditemukan")
	}
	courses, err := s.krsRepo.GetCourseOfferings(ctx, period.ID, 0, true)
	if err != nil {
		return nil, err
	}
	lecturers, err := s.userRepo.GetAllLecturers(ctx)
	if err != nil {
		return nil, err
	}
	classrooms, err := s.userRepo.GetAllClassrooms(ctx)
	if err != nil {
		return nil, err
	}
	if len(lecturers) == 0 || len(classrooms) == 0 {
		return nil, errors.New("data master dosen atau ruang kelas belum tersedia")
	}

	var baseSlots []autoPlotSlot
	for _, c := range courses {
		if c.StatusPenawaran != "DITAWARKAN" {
			continue
		}
		isPrak := c.SKSPraktikum > 0 || strings.Contains(strings.ToUpper(c.Nama), "(P)")
		for _, cl := range c.Classes {
			jm, js := resolveClassSlotTimes(cl)
			var pid, rid int
			if cl.PJMKID != nil {
				pid = *cl.PJMKID
			}
			if cl.RuangID != nil {
				rid = *cl.RuangID
			}
			baseSlots = append(baseSlots, autoPlotSlot{
				classID:    cl.ID,
				courseID:   c.ID,
				sks:        c.SKS,
				isPrak:     isPrak,
				kuota:      cl.Kuota,
				hari:       cl.Hari,
				jamMulai:   jm,
				jamSelesai: js,
				pjmkID:     pid,
				ruangID:    rid,
			})
		}
	}

	rebalanceAll := strings.EqualFold(strings.TrimSpace(req.Mode), "REBALANCE_ALL")
	regularBands := [][2]string{
		{"07:30", "09:30"},
		{"09:30", "11:30"},
		{"13:00", "15:00"},
		{"15:30", "17:30"},
	}
	extendedBands := append(append([][2]string{}, regularBands...), [2]string{"17:30", "19:30"})

	resolved, remainingConflicts := runAutoPlotPass(baseSlots, lecturers, classrooms, rebalanceAll, regularBands)
	if remainingConflicts > 0 {
		resolved, remainingConflicts = runAutoPlotPass(baseSlots, lecturers, classrooms, rebalanceAll, extendedBands)
	}
	if remainingConflicts > 0 && !rebalanceAll {
		resolved, remainingConflicts = runAutoPlotPass(baseSlots, lecturers, classrooms, true, extendedBands)
	}

	if remainingConflicts > 0 {
		return nil, fmt.Errorf(
			"jadwal tidak boleh bentrok: masih tersisa %d bentrok ruang atau dosen yang belum terpecahkan. Tambah ruang/dosen atau sesuaikan jumlah rombel terlebih dahulu",
			remainingConflicts,
		)
	}

	var updates []model.AutoPlotUpdate
	for i := range resolved {
		before, after := baseSlots[i], resolved[i]
		if before.pjmkID != after.pjmkID || before.ruangID != after.ruangID ||
			before.hari != after.hari || before.jamMulai != after.jamMulai || before.jamSelesai != after.jamSelesai {
			updates = append(updates, model.AutoPlotUpdate{
				ClassID:    after.classID,
				PJMKID:     after.pjmkID,
				RuangID:    after.ruangID,
				Hari:       after.hari,
				JamMulai:   after.jamMulai,
				JamSelesai: after.jamSelesai,
			})
		}
	}

	if len(updates) > 0 {
		audit := model.AuditLogItem{
			Tipe:   "Auto-Plot Jadwal & Dosen",
			Judul:  fmt.Sprintf("%d Rombel Dioptimalkan (%s)", len(updates), period.Semester),
			Kode:   "AUTO-PLOT",
			PIC:    "Kaprodi (Algoritma Anti-Bentrok)",
			Volume: fmt.Sprintf("%d rombel disesuaikan dari %d rombel dievaluasi (0 bentrok)", len(updates), len(resolved)),
			Status: "Selesai Tanpa Bentrok",
		}
		if err := s.kaprodiRepo.ApplyAutoPlotting(ctx, updates, audit); err != nil {
			return nil, err
		}
	}

	msg := fmt.Sprintf("Tidak ada bentrok jadwal atau rombel kosong dari %d rombel aktif.", len(resolved))
	if len(updates) > 0 {
		msg = fmt.Sprintf("Auto-Plot berhasil menjadwalkan %d rombel (beban SKS dosen diratakan, 0 bentrok tersisa).", len(updates))
	}
	return &model.AutoPlotResponse{
		UpdatedCount:      len(updates),
		TotalEvaluated:    len(resolved),
		ConflictRemaining: 0,
		Message:           msg,
	}, nil
}
