package service

import (
	"context"
	"strings"
	"testing"

	"github.com/hadinuryani/pemodelan-siakad/internal/model"
	"github.com/hadinuryani/pemodelan-siakad/internal/repository"
)

type stubKaprodiRepo struct {
	repository.KaprodiRepository
	rejectCalled      bool
	rejectCourse      int
	rejectNote        string
	rejectAudit       model.AuditLogItem
	approveCalled     bool
	approveReq        model.ApproveNewClassRequest
	approveEnrolls    []repository.AutoEnrollAction
	approveAudit      model.AuditLogItem
	updateCalled      bool
	autoPlotApplied   bool
	autoPlotUpdates   []model.AutoPlotUpdate
}

func (s *stubKaprodiRepo) ApproveNewClassAndAutoEnroll(_ context.Context, _ int, _ *model.CourseOffering, _ string, req model.ApproveNewClassRequest, enrolls []repository.AutoEnrollAction, _ []repository.ConflictSkipAction, audit model.AuditLogItem) error {
	s.approveCalled = true
	s.approveReq = req
	s.approveEnrolls = enrolls
	s.approveAudit = audit
	return nil
}

func (s *stubKaprodiRepo) RejectNewClassProposal(_ context.Context, courseID int, rejectNote string, audit model.AuditLogItem) (int, error) {
	s.rejectCalled = true
	s.rejectCourse = courseID
	s.rejectNote = rejectNote
	s.rejectAudit = audit
	return 2, nil
}

func (s *stubKaprodiRepo) UpdateClassPlotting(_ context.Context, _ int, _ model.UpdateClassPlottingRequest) error {
	s.updateCalled = true
	return nil
}

func (s *stubKaprodiRepo) ApplyAutoPlotting(_ context.Context, updates []model.AutoPlotUpdate, _ model.AuditLogItem) error {
	s.autoPlotApplied = true
	s.autoPlotUpdates = updates
	return nil
}

func (s *stubKaprodiRepo) AddClassToCourse(_ context.Context, _ int, _ int, _ model.CreateClassRequest) error {
	return nil
}

func (s *stubKaprodiRepo) CreateCourse(_ context.Context, _ int, req model.CreateCourseRequest) (*model.CourseOffering, error) {
	return &model.CourseOffering{ID: 99, Kode: req.Kode, Nama: req.Nama}, nil
}

func (s *stubKaprodiRepo) GetAllActiveWaitingStudents(_ context.Context) (map[int][]model.WaitingStudentItem, error) {
	return map[int][]model.WaitingStudentItem{
		10: {
			{StudentID: 1, NIM: "2401", Nama: "Ayu", NomorAntrean: 1},
			{StudentID: 2, NIM: "2402", Nama: "Budi", NomorAntrean: 2},
		},
	}, nil
}

type stubKRSRepo struct {
	repository.KRSRepository
	period        *model.AcademicPeriod
	courses       []model.CourseOffering
	classByID     map[int]*model.ClassOffering
	courseByID    map[int]*model.CourseOffering
	studentItems  []model.KRSItemDetail
	waitingLists  []model.WaitingListDetail
	addedWL       *model.WaitingListDetail
	removedWL     bool
	bypassCalled   bool
	bypassReason   string
	kprsPermCalled bool
	kprsPermReason string
	addItemCalled  bool
}

func (s *stubKRSRepo) AddKRSItem(_ context.Context, _ int, _ int, _ int) (int, error) {
	s.addItemCalled = true
	return 99, nil
}

func (s *stubKRSRepo) RequestKPRSPermission(_ context.Context, _ int, reason string) error {
	s.kprsPermCalled = true
	s.kprsPermReason = reason
	return nil
}

func (s *stubKRSRepo) GetActivePeriod(_ context.Context) (*model.AcademicPeriod, error) {
	return s.period, nil
}

func (s *stubKRSRepo) GetCourseOfferings(_ context.Context, _ int, _ int, _ bool) ([]model.CourseOffering, error) {
	return s.courses, nil
}

func (s *stubKRSRepo) FindClassByID(_ context.Context, classID int) (*model.ClassOffering, error) {
	return s.classByID[classID], nil
}

func (s *stubKRSRepo) FindCourseByID(_ context.Context, courseID int) (*model.CourseOffering, error) {
	return s.courseByID[courseID], nil
}

func (s *stubKRSRepo) GetStudentKRSItems(_ context.Context, _ int) ([]model.KRSItemDetail, error) {
	return s.studentItems, nil
}

func (s *stubKRSRepo) GetStudentWaitingLists(_ context.Context, _ int) ([]model.WaitingListDetail, error) {
	return s.waitingLists, nil
}

func (s *stubKRSRepo) AddToWaitingList(_ context.Context, _ int, courseID int, kelasDiminta string, _ string) (*model.WaitingListDetail, error) {
	wl := &model.WaitingListDetail{
		ID:           1,
		CourseID:     courseID,
		KelasDiminta: kelasDiminta,
		NomorAntrean: len(s.waitingLists) + 1,
		Status:       "MENUNGGU_KUOTA",
	}
	s.addedWL = wl
	return wl, nil
}

func (s *stubKRSRepo) RemoveFromWaitingList(_ context.Context, _ int, _ int) error {
	s.removedWL = true
	return nil
}

func (s *stubKRSRepo) RequestKaprodiBypass(_ context.Context, _ int, reason string) error {
	s.bypassCalled = true
	s.bypassReason = reason
	return nil
}

type stubUserRepo struct {
	repository.UserRepository
	student     *model.Student
	studentsMap map[int]*model.Student
	grades      []model.IPSHistoryEntry
	lecturers   []model.Lecturer
	classrooms  []model.Classroom
}

func (s *stubUserRepo) FindStudentByID(_ context.Context, studentID int) (*model.Student, error) {
	if s.studentsMap != nil {
		if st, ok := s.studentsMap[studentID]; ok {
			return st, nil
		}
	}
	return s.student, nil
}

func (s *stubUserRepo) FindLecturerByUserID(_ context.Context, userID int) (*model.Lecturer, error) {
	for i := range s.lecturers {
		if s.lecturers[i].UserID == userID || s.lecturers[i].ID == userID {
			return &s.lecturers[i], nil
		}
	}
	return nil, nil
}

func (s *stubUserRepo) FindLecturerByID(_ context.Context, id int) (*model.Lecturer, error) {
	for i := range s.lecturers {
		if s.lecturers[i].ID == id {
			return &s.lecturers[i], nil
		}
	}
	return nil, nil
}

func (s *stubUserRepo) FindStudentByUserID(_ context.Context, _ int) (*model.Student, error) {
	return s.student, nil
}

func (s *stubUserRepo) GetStudentGrades(_ context.Context, _ int) ([]model.IPSHistoryEntry, error) {
	return s.grades, nil
}

func (s *stubUserRepo) GetAllLecturers(_ context.Context) ([]model.Lecturer, error) {
	return s.lecturers, nil
}

func (s *stubUserRepo) GetAllClassrooms(_ context.Context) ([]model.Classroom, error) {
	return s.classrooms, nil
}

type stubBimbinganRepo struct {
	repository.BimbinganRepository
	schedule     *model.BimbinganSchedule
	bookCalled   bool
	cancelCalled bool
}

func (s *stubBimbinganRepo) FindScheduleByID(_ context.Context, _ int) (*model.BimbinganSchedule, error) {
	return s.schedule, nil
}

func (s *stubBimbinganRepo) BookSlot(_ context.Context, _ int, _ int, _ string) error {
	s.bookCalled = true
	return nil
}

func (s *stubBimbinganRepo) CancelBooking(_ context.Context, _ int, _ int) error {
	s.cancelCalled = true
	return nil
}

func intPtr(v int) *int       { return &v }
func strPtr(v string) *string { return &v }

func buildScheduleFixture() (*stubKaprodiRepo, *stubKRSRepo) {
	room1 := 1
	room2 := 2
	lec1 := 11
	lec2 := 12
	cl1 := model.ClassOffering{
		ID:         101,
		CourseID:   10,
		NamaKelas:  "A",
		Kuota:      40,
		Terisi:     15,
		Hari:       "Senin",
		JamMulai:   "08:00",
		JamSelesai: "10:30",
		RuangID:    &room1,
		NamaRuang:  "R-201",
		PJMKID:     &lec1,
		NamaPJMK:   "Dr. Andi",
	}
	cl2 := model.ClassOffering{
		ID:         102,
		CourseID:   20,
		NamaKelas:  "A",
		Kuota:      40,
		Terisi:     10,
		Hari:       "Selasa",
		JamMulai:   "08:00",
		JamSelesai: "10:30",
		RuangID:    &room2,
		NamaRuang:  "R-202",
		PJMKID:     &lec2,
		NamaPJMK:   "Dr. Budi",
	}
	courses := []model.CourseOffering{
		{ID: 10, Kode: "IF2201", Nama: "Basis Data", StatusPenawaran: "DITAWARKAN", Classes: []model.ClassOffering{cl1}},
		{ID: 20, Kode: "IF2202", Nama: "Jaringan Komputer", StatusPenawaran: "DITAWARKAN", Classes: []model.ClassOffering{cl2}},
	}
	kr := &stubKRSRepo{
		period:  &model.AcademicPeriod{ID: 1, Status: "AKTIF", Fase: "KRS"},
		courses: courses,
		classByID: map[int]*model.ClassOffering{
			101: &cl1,
			102: &cl2,
		},
		courseByID: map[int]*model.CourseOffering{
			10: &courses[0],
			20: &courses[1],
		},
	}
	return &stubKaprodiRepo{}, kr
}

func TestRejectNewClassProposal(t *testing.T) {
	ctx := context.Background()
	kRepo, krsRepo := buildScheduleFixture()
	svc := NewKaprodiService(kRepo, krsRepo, &stubUserRepo{})

	res, err := svc.RejectNewClassProposal(ctx, 10, model.RejectNewClassRequest{
		AlasanPenolakan: "Ruang laboratorium penuh pada jam reguler",
	})
	if err != nil {
		t.Fatalf("expected reject to succeed, got error: %v", err)
	}
	if !kRepo.rejectCalled || kRepo.rejectCourse != 10 {
		t.Fatalf("expected RejectNewClassProposal repo call for course 10")
	}
	if kRepo.rejectAudit.Tipe != "Penolakan Kelas Baru" {
		t.Fatalf("unexpected audit tipe: %s", kRepo.rejectAudit.Tipe)
	}
	if res["rejected_count"] != 2 {
		t.Fatalf("expected rejected_count=2, got %v", res["rejected_count"])
	}

	if _, err := svc.RejectNewClassProposal(ctx, 20, model.RejectNewClassRequest{}); err == nil {
		t.Fatalf("expected error when no active queue exists for course 20")
	}
}

func TestManualPlottingConflictChecks(t *testing.T) {
	ctx := context.Background()
	kRepo, krsRepo := buildScheduleFixture()
	svc := NewKaprodiService(kRepo, krsRepo, &stubUserRepo{})

	// 1. Bentrok ruangan (partial time overlap di Senin dengan cl1)
	err := svc.UpdateClassPlotting(ctx, 102, model.UpdateClassPlottingRequest{
		Hari:       strPtr("Senin"),
		JamMulai:   strPtr("09:00"),
		JamSelesai: strPtr("11:30"),
		RuangID:    intPtr(1),
		PJMKID:     intPtr(12),
	})
	if err == nil || !strings.Contains(err.Error(), "bentrok jadwal ruangan") {
		t.Fatalf("expected room conflict error, got: %v", err)
	}

	// 2. Bentrok dosen PJMK (ruangan beda R-202, tapi dosen lec1 sama & jam irisan di Senin)
	err = svc.UpdateClassPlotting(ctx, 102, model.UpdateClassPlottingRequest{
		Hari:       strPtr("Senin"),
		JamMulai:   strPtr("09:30"),
		JamSelesai: strPtr("11:30"),
		RuangID:    intPtr(2),
		PJMKID:     intPtr(11),
	})
	if err == nil || !strings.Contains(err.Error(), "bentrok jadwal dosen") {
		t.Fatalf("expected lecturer conflict error, got: %v", err)
	}

	// 3. Kuota < terisi
	err = svc.UpdateClassPlotting(ctx, 102, model.UpdateClassPlottingRequest{
		Kuota: intPtr(5),
	})
	if err == nil || !strings.Contains(err.Error(), "kapasitas kuota") {
		t.Fatalf("expected quota validation error, got: %v", err)
	}

	// 4. Slot aman setelah 10:30 di hari Senin (tanpa irisan) harus berhasil
	err = svc.UpdateClassPlotting(ctx, 102, model.UpdateClassPlottingRequest{
		Hari:       strPtr("Senin"),
		JamMulai:   strPtr("10:30"),
		JamSelesai: strPtr("13:00"),
		RuangID:    intPtr(1),
		PJMKID:     intPtr(11),
	})
	if err != nil || !kRepo.updateCalled {
		t.Fatalf("expected non-overlapping update to succeed, got err=%v", err)
	}

	// 5. AddClassToCourse bentrok dosen ditolak
	err = svc.AddClassToCourse(ctx, 10, model.CreateClassRequest{
		NamaKelas:  "B",
		Kuota:      40,
		Hari:       "Senin",
		JamMulai:   "08:00",
		JamSelesai: "10:00",
		RuangID:    intPtr(2),
		PJMKID:     intPtr(11),
	})
	if err == nil || !strings.Contains(err.Error(), "bentrok jadwal dosen") {
		t.Fatalf("expected AddClassToCourse lecturer conflict error, got: %v", err)
	}

	// 6. CreateCourse intra-batch conflict antar rombel A & B juga tertangkap
	_, err = svc.CreateCourse(ctx, model.CreateCourseRequest{
		Kode:            "IF9999",
		Nama:            "Test Course",
		StatusPenawaran: "DITAWARKAN",
		RombelConfigs: []model.RombelConfigInput{
			{NamaKelas: "A", Kuota: 40, Hari: "Rabu", JamMulai: "08:00", JamSelesai: "10:30", RuangID: intPtr(2), PJMKID: intPtr(12)},
			{NamaKelas: "B", Kuota: 40, Hari: "Rabu", JamMulai: "09:30", JamSelesai: "11:30", RuangID: intPtr(3), PJMKID: intPtr(12)},
		},
	})
	if err == nil || !strings.Contains(err.Error(), "bentrok jadwal dosen") {
		t.Fatalf("expected intra-batch lecturer conflict in CreateCourse, got: %v", err)
	}
}

func TestRequestKaprodiBypassPeriodGuard(t *testing.T) {
	ctx := context.Background()
	krsRepo := &stubKRSRepo{
		period:       &model.AcademicPeriod{ID: 1, Status: "AKTIF", Fase: "KPRS"},
		studentItems: []model.KRSItemDetail{{ID: 1, CourseID: 10, SKS: 3}},
	}
	uRepo := &stubUserRepo{
		student: &model.Student{ID: 5, StatusKRS: "DRAFT"},
	}
	svc := NewKRSService(krsRepo, uRepo)

	if err := svc.RequestKaprodiBypass(ctx, 5, model.RequestKaprodiRequest{}); err == nil {
		t.Fatalf("expected error requesting kaprodi bypass while period is still AKTIF")
	}

	krsRepo.period.Status = "DITUTUP"
	if err := svc.RequestKaprodiBypass(ctx, 5, model.RequestKaprodiRequest{Reason: "Terlambat revisi"}); err != nil {
		t.Fatalf("expected bypass request to succeed once period is DITUTUP, got: %v", err)
	}
	if !krsRepo.bypassCalled || krsRepo.bypassReason != "Terlambat revisi" {
		t.Fatalf("expected RequestKaprodiBypass repo call with custom reason")
	}
}

func TestJoinWaitingListValidation(t *testing.T) {
	ctx := context.Background()
	courseFull := &model.CourseOffering{
		ID:              30,
		Kode:            "IF3301",
		Nama:            "Pemodelan Proses Bisnis",
		SKS:             3,
		Prasyarat:       "IF1101",
		StatusPenawaran: "DITAWARKAN",
	}
	classFull := &model.ClassOffering{
		ID:         301,
		CourseID:   30,
		NamaKelas:  "A",
		Kuota:      40,
		Terisi:     40,
		Hari:       "Senin",
		JamMulai:   "09:00",
		JamSelesai: "11:00",
	}
	classOpen := &model.ClassOffering{
		ID:         302,
		CourseID:   30,
		NamaKelas:  "B",
		Kuota:      40,
		Terisi:     25,
		Hari:       "Selasa",
		JamMulai:   "09:00",
		JamSelesai: "11:00",
	}

	krsRepo := &stubKRSRepo{
		period: &model.AcademicPeriod{ID: 1, Status: "AKTIF", Fase: "KRS", TanggalMulaiKPRS: "2026-02-23"},
		courseByID: map[int]*model.CourseOffering{
			30: courseFull,
		},
		classByID: map[int]*model.ClassOffering{
			301: classFull,
			302: classOpen,
		},
	}
	uRepo := &stubUserRepo{
		student: &model.Student{ID: 7, Semester: 4, SKSMaks: 24, StatusKRS: "KRS_SAH"},
	}
	svc := NewKRSService(krsRepo, uRepo)

	// 1. KRS sudah sah pada tahap KRS awal -> terkunci tidak boleh masuk antrean
	if _, err := svc.JoinWaitingList(ctx, 7, model.AddKRSItemRequest{CourseID: 30, ClassID: 301}); err == nil {
		t.Fatalf("expected locked KRS_SAH in KRS phase to reject JoinWaitingList")
	}

	// 2. Periode DITUTUP -> ditolak
	krsRepo.period.Status = "DITUTUP"
	krsRepo.period.Fase = "DITUTUP"
	uRepo.student.StatusKRS = "DRAFT"
	if _, err := svc.JoinWaitingList(ctx, 7, model.AddKRSItemRequest{CourseID: 30, ClassID: 301}); err == nil {
		t.Fatalf("expected closed period to reject JoinWaitingList")
	}

	// 3. Prasyarat belum lulus -> ditolak
	krsRepo.period.Status = "AKTIF"
	krsRepo.period.Fase = "KPRS"
	if _, err := svc.JoinWaitingList(ctx, 7, model.AddKRSItemRequest{CourseID: 30, ClassID: 301}); err == nil || !strings.Contains(err.Error(), "prasyarat") {
		t.Fatalf("expected prerequisite error, got: %v", err)
	}

	// 4. Lolos prasyarat, tapi jadwal bentrok dengan KRS existing -> ditolak
	gradeA := "A"
	uRepo.grades = []model.IPSHistoryEntry{
		{
			Semester: 1,
			Status:   "SELESAI",
			MataKuliah: []model.StudentGradeItem{
				{Kode: "IF1101", Nama: "Algoritma", NilaiHuruf: &gradeA},
			},
		},
	}
	krsRepo.studentItems = []model.KRSItemDetail{
		{ID: 1, CourseID: 10, KodeMK: "IF2201", NamaMK: "Basis Data", NamaKelas: "A", SKS: 3, Hari: "Senin", JamMulai: "08:00", JamSelesai: "10:30"},
	}
	if _, err := svc.JoinWaitingList(ctx, 7, model.AddKRSItemRequest{CourseID: 30, ClassID: 301}); err == nil || !strings.Contains(err.Error(), "bentrok jadwal") {
		t.Fatalf("expected schedule clash error, got: %v", err)
	}

	// 5. Batas SKS terlampaui -> ditolak
	uRepo.student.SKSMaks = 4
	krsRepo.studentItems[0].Hari = "Rabu"
	if _, err := svc.JoinWaitingList(ctx, 7, model.AddKRSItemRequest{CourseID: 30, ClassID: 301}); err == nil || !strings.Contains(err.Error(), "batas SKS") {
		t.Fatalf("expected SKS limit error, got: %v", err)
	}
	uRepo.student.SKSMaks = 24

	// 6. Kelas masih ada kuota (302) -> ditolak agar mahasiswa menambahkan langsung
	if _, err := svc.JoinWaitingList(ctx, 7, model.AddKRSItemRequest{CourseID: 30, ClassID: 302}); err == nil || !strings.Contains(err.Error(), "masih tersedia") {
		t.Fatalf("expected open quota rejection, got: %v", err)
	}

	// 7. Tidak bentrok + prasyarat lulus + SKS cukup + kelas penuh -> berhasil masuk antrean
	res, err := svc.JoinWaitingList(ctx, 7, model.AddKRSItemRequest{CourseID: 30, ClassID: 301})
	if err != nil {
		t.Fatalf("expected valid JoinWaitingList to succeed, got: %v", err)
	}
	if krsRepo.addedWL == nil || res == nil || !res.IsWaitingList {
		t.Fatalf("expected AddToWaitingList to be called and IsWaitingList=true")
	}
}

func TestRemoveWaitingListPeriodAndStatusGuard(t *testing.T) {
	ctx := context.Background()
	krsRepo := &stubKRSRepo{
		period: &model.AcademicPeriod{ID: 1, Status: "DITUTUP", Fase: "DITUTUP"},
	}
	uRepo := &stubUserRepo{
		student: &model.Student{ID: 7, StatusKRS: "DRAFT"},
	}
	svc := NewKRSService(krsRepo, uRepo)

	if err := svc.RemoveWaitingList(ctx, 7, 1); err == nil {
		t.Fatalf("expected RemoveWaitingList to reject when period is DITUTUP")
	}

	krsRepo.period = &model.AcademicPeriod{ID: 1, Status: "BELUM_DIBUKA", Fase: "PRA_KRS"}
	if err := svc.RemoveWaitingList(ctx, 7, 1); err == nil {
		t.Fatalf("expected RemoveWaitingList to reject during PRA_KRS")
	}

	krsRepo.period = &model.AcademicPeriod{ID: 1, Status: "AKTIF", Fase: "KRS"}
	uRepo.student.StatusKRS = "KRS_SAH"
	if err := svc.RemoveWaitingList(ctx, 7, 1); err == nil {
		t.Fatalf("expected RemoveWaitingList to reject locked KRS_SAH during KRS phase")
	}

	krsRepo.period.Fase = "KPRS"
	uRepo.student.StatusKRS = "ESKALASI_KAPRODI"
	if err := svc.RemoveWaitingList(ctx, 7, 1); err == nil {
		t.Fatalf("expected RemoveWaitingList to reject ESKALASI_KAPRODI")
	}

	uRepo.student.StatusKRS = "DRAFT"
	if err := svc.RemoveWaitingList(ctx, 7, 1); err != nil || !krsRepo.removedWL {
		t.Fatalf("expected RemoveWaitingList to succeed in active KPRS DRAFT, got err=%v", err)
	}
}

func TestBimbinganGuardWhenKrsSahOrClosed(t *testing.T) {
	ctx := context.Background()
	dpaID := 11
	bRepo := &stubBimbinganRepo{
		schedule: &model.BimbinganSchedule{ID: 1, DPAID: dpaID, Kuota: 5},
	}
	krsRepo := &stubKRSRepo{
		period: &model.AcademicPeriod{ID: 1, Status: "AKTIF", Fase: "KRS"},
	}
	uRepo := &stubUserRepo{
		student: &model.Student{ID: 8, DPAID: &dpaID, StatusKRS: "KRS_SAH"},
	}
	svc := NewBimbinganService(bRepo, uRepo, krsRepo)

	if err := svc.BookSlot(ctx, 8, 1, model.BookBimbinganRequest{Topik: "Konsultasi"}); err == nil || !strings.Contains(err.Error(), "Sah") {
		t.Fatalf("expected BookSlot to reject when KRS_SAH, got: %v", err)
	}
	if err := svc.CancelBooking(ctx, 8, 1); err == nil {
		t.Fatalf("expected CancelBooking to reject when KRS_SAH")
	}

	uRepo.student.StatusKRS = "DRAFT"
	krsRepo.period.Status = "DITUTUP"
	krsRepo.period.Fase = "DITUTUP"
	if err := svc.BookSlot(ctx, 8, 1, model.BookBimbinganRequest{}); err == nil {
		t.Fatalf("expected BookSlot to reject when period DITUTUP")
	}

	krsRepo.period.Status = "AKTIF"
	krsRepo.period.Fase = "KRS"
	if err := svc.BookSlot(ctx, 8, 1, model.BookBimbinganRequest{Topik: "Perwalian Awal"}); err != nil || !bRepo.bookCalled {
		t.Fatalf("expected BookSlot to succeed in active KRS DRAFT, got err=%v", err)
	}
	if err := svc.CancelBooking(ctx, 8, 1); err != nil || !bRepo.cancelCalled {
		t.Fatalf("expected CancelBooking to succeed in active KRS DRAFT, got err=%v", err)
	}
}

func TestAutoPlotResolvesOrRejectsConflicts(t *testing.T) {
	ctx := context.Background()
	r1, r2 := 1, 2
	l1, l2 := 11, 12

	// 1. Konflik dua kelas pada ruang & dosen sama berhasil dipetakan bebas bentrok
	kRepo := &stubKaprodiRepo{}
	krsRepo := &stubKRSRepo{
		period: &model.AcademicPeriod{ID: 1, Status: "BELUM_DIBUKA", Fase: "PRA_KRS", Semester: "Ganjil"},
		courses: []model.CourseOffering{
			{
				ID: 10, Kode: "IF101", Nama: "Dasar Pemrograman", SKS: 3, StatusPenawaran: "DITAWARKAN",
				Classes: []model.ClassOffering{
					{ID: 1, CourseID: 10, NamaKelas: "A", Kuota: 40, Hari: "Senin", JamMulai: "07:30", JamSelesai: "09:30", RuangID: &r1, PJMKID: &l1},
					{ID: 2, CourseID: 10, NamaKelas: "B", Kuota: 40, Hari: "Senin", JamMulai: "07:30", JamSelesai: "09:30", RuangID: &r1, PJMKID: &l1},
				},
			},
		},
	}
	uRepo := &stubUserRepo{
		lecturers:  []model.Lecturer{{ID: l1, Nama: "Dr. A"}, {ID: l2, Nama: "Dr. B"}},
		classrooms: []model.Classroom{{ID: r1, Kode: "R-201", Kapasitas: 50}, {ID: r2, Kode: "R-202", Kapasitas: 50}},
	}
	svc := NewKaprodiService(kRepo, krsRepo, uRepo)

	res, err := svc.AutoPlotClasses(ctx, model.AutoPlotRequest{Mode: "CONFLICTS_AND_UNASSIGNED"})
	if err != nil {
		t.Fatalf("expected AutoPlotClasses to resolve conflict cleanly, got: %v", err)
	}
	if res.ConflictRemaining != 0 || !kRepo.autoPlotApplied || len(kRepo.autoPlotUpdates) == 0 {
		t.Fatalf("expected 0 remaining conflicts and applied update, got: %+v", res)
	}

	// 2. Kapasitas mustahil (>25 kelas hanya dengan 1 dosen & 1 ruang) wajib ditolak & tidak disimpan
	manyClasses := make([]model.ClassOffering, 0, 26)
	for i := 1; i <= 26; i++ {
		manyClasses = append(manyClasses, model.ClassOffering{
			ID: i, CourseID: 10, NamaKelas: "K", Kuota: 40, Hari: "Senin", JamMulai: "07:30", JamSelesai: "09:30", RuangID: &r1, PJMKID: &l1,
		})
	}
	kRepo2 := &stubKaprodiRepo{}
	krsRepo2 := &stubKRSRepo{
		period:  &model.AcademicPeriod{ID: 1, Status: "BELUM_DIBUKA", Fase: "PRA_KRS", Semester: "Ganjil"},
		courses: []model.CourseOffering{{ID: 10, Kode: "IF101", Nama: "Dasar Pemrograman", SKS: 3, StatusPenawaran: "DITAWARKAN", Classes: manyClasses}},
	}
	uRepo2 := &stubUserRepo{
		lecturers:  []model.Lecturer{{ID: l1, Nama: "Dr. Tunggal"}},
		classrooms: []model.Classroom{{ID: r1, Kode: "R-201", Kapasitas: 50}},
	}
	svc2 := NewKaprodiService(kRepo2, krsRepo2, uRepo2)

	if _, err := svc2.AutoPlotClasses(ctx, model.AutoPlotRequest{Mode: "CONFLICTS_AND_UNASSIGNED"}); err == nil || !strings.Contains(err.Error(), "bentrok") {
		t.Fatalf("expected error rejecting unresolvable schedule conflict, got: %v", err)
	}
	if kRepo2.autoPlotApplied {
		t.Fatalf("expected ApplyAutoPlotting NOT to be called when conflicts remain")
	}
}

func TestCheckCoursePrerequisiteWithSKS(t *testing.T) {
	cGrade := "B"
	dGrade := "D"
	history := []model.IPSHistoryEntry{
		{
			Semester: 1,
			Status:   "SELESAI",
			MataKuliah: []model.StudentGradeItem{
				{Kode: "IF2211", SKS: 3, NilaiHuruf: &cGrade},
				{Kode: "IF2214", SKS: 4, NilaiHuruf: &dGrade}, // Tidak lulus (D) -> SKS tidak dihitung
			},
		},
		{
			Semester: 2,
			Status:   "SELESAI",
			MataKuliah: []model.StudentGradeItem{
				{Kode: "IF2220", SKS: 48, NilaiHuruf: &cGrade},
			},
		},
	}
	_, passedMap, _ := BuildFullIPSHistory(&model.Student{Semester: 3}, history, nil, nil)
	passedSKS := CalcPassedSKS(history)
	if passedSKS != 51 {
		t.Fatalf("expected passedSKS=51 (excluding D), got %d", passedSKS)
	}
	if ok, _ := CheckCoursePrerequisite("50 SKS", passedMap, passedSKS); !ok {
		t.Fatalf("expected 50 SKS prerequisite to pass with 51 passed SKS")
	}
	if ok, missing := CheckCoursePrerequisite("70 SKS", passedMap, passedSKS); ok || missing != "70 SKS" {
		t.Fatalf("expected 70 SKS prerequisite to reject with 51 passed SKS, got ok=%v missing=%q", ok, missing)
	}
	if ok, _ := CheckCoursePrerequisite("IF2214", passedMap, passedSKS); ok {
		t.Fatalf("expected IF2214 (grade D) NOT to satisfy prerequisite")
	}
}

type stubDosenRepo struct {
	repository.DosenRepository
	kprsDecided  bool
	kprsApproved bool
	kprsCatatan  string
}

func (s *stubDosenRepo) DecideKPRSPermission(_ context.Context, _ int, approved bool, catatan string) error {
	s.kprsDecided = true
	s.kprsApproved = approved
	s.kprsCatatan = catatan
	return nil
}

func TestApproveNewClassQuotaRestriction(t *testing.T) {
	ctx := context.Background()
	kRepo, krsRepo := buildScheduleFixture()
	krsRepo.waitingLists = []model.WaitingListDetail{
		{ID: 501, CourseID: 10, Status: "MENUNGGU_KUOTA"},
	}
	uRepo := &stubUserRepo{
		classrooms: []model.Classroom{{ID: 1, Kode: "R-201", Nama: "Ruang Kuliah 201", Kapasitas: 40}},
		lecturers:  []model.Lecturer{{ID: 11, UserID: 11, Nama: "Dr. Andi"}},
		studentsMap: map[int]*model.Student{
			1: {ID: 1, NIM: "2401", SKSMaks: 24, StatusKRS: "DRAFT"},
			2: {ID: 2, NIM: "2402", SKSMaks: 24, StatusKRS: "DRAFT"},
		},
	}
	svc := NewKaprodiService(kRepo, krsRepo, uRepo)

	// 1. Kapasitas <= 0 wajib ditolak
	if _, err := svc.ApproveNewClassProposal(ctx, 10, model.ApproveNewClassRequest{
		PJMKID: 11, RuangID: 1, Hari: "Kamis", JamMulai: "10:30", JamSelesai: "13:00", KapasitasBaru: 0,
	}); err == nil || !strings.Contains(err.Error(), "pembatasan kuota") {
		t.Fatalf("expected error for zero capacity, got: %v", err)
	}

	// 2. Kapasitas melebihi daya tampung ruang (45 > 40) wajib ditolak
	if _, err := svc.ApproveNewClassProposal(ctx, 10, model.ApproveNewClassRequest{
		PJMKID: 11, RuangID: 1, Hari: "Kamis", JamMulai: "10:30", JamSelesai: "13:00", KapasitasBaru: 45,
	}); err == nil || !strings.Contains(err.Error(), "melebihi batas daya tampung ruang") {
		t.Fatalf("expected room capacity restriction error, got: %v", err)
	}

	// 3. Pembatasan kuota kelas baru menjadi 1 kursi dari 2 pengantre -> hanya 1 ter-enroll FIFO, 1 tersisa di antrean
	res, err := svc.ApproveNewClassProposal(ctx, 10, model.ApproveNewClassRequest{
		PJMKID: 11, RuangID: 1, Hari: "Kamis", JamMulai: "10:30", JamSelesai: "13:00", KapasitasBaru: 1,
	})
	if err != nil {
		t.Fatalf("expected capped new class approval to succeed, got: %v", err)
	}
	if !kRepo.approveCalled || len(kRepo.approveEnrolls) != 1 || res["enrolled_count"] != 1 || res["remaining_queue"] != 1 {
		t.Fatalf("expected 1 enrolled and 1 remaining queue, got res=%v enrolls=%d", res, len(kRepo.approveEnrolls))
	}
}

func TestKPRSPermissionBeforeModification(t *testing.T) {
	ctx := context.Background()
	dpaID := 11
	course := &model.CourseOffering{ID: 30, Kode: "IF3301", Nama: "PPL", SKS: 3, StatusPenawaran: "DITAWARKAN"}
	cls := &model.ClassOffering{ID: 301, CourseID: 30, NamaKelas: "A", Kuota: 40, Terisi: 10, Hari: "Selasa", JamMulai: "08:00", JamSelesai: "10:30"}
	krsRepo := &stubKRSRepo{
		period:     &model.AcademicPeriod{ID: 1, Status: "AKTIF", Fase: "KPRS"},
		courseByID: map[int]*model.CourseOffering{30: course},
		classByID:  map[int]*model.ClassOffering{301: cls},
	}
	st := &model.Student{ID: 7, DPAID: &dpaID, Semester: 4, SKSMaks: 24, StatusKRS: "KRS_SAH", KPRSIzinStatus: "NONE"}
	uRepo := &stubUserRepo{
		student:   st,
		lecturers: []model.Lecturer{{ID: dpaID, UserID: 99, Nama: "Dr. Rika"}},
	}
	dRepo := &stubDosenRepo{}
	krsSvc := NewKRSService(krsRepo, uRepo)
	dosenSvc := NewDosenService(dRepo, uRepo, krsRepo, &stubBimbinganRepo{})

	// 1. Belum minta izin DPA di masa KPRS -> ubah/drop/antre wajib ditolak
	if _, err := krsSvc.AddClass(ctx, 7, model.AddKRSItemRequest{CourseID: 30, ClassID: 301}); err == nil || !strings.Contains(err.Error(), "perizinan terlebih dahulu") {
		t.Fatalf("expected KPRS permission required error on AddClass, got: %v", err)
	}
	if err := krsSvc.RemoveClass(ctx, 7, 1); err == nil || !strings.Contains(err.Error(), "perizinan terlebih dahulu") {
		t.Fatalf("expected KPRS permission required error on RemoveClass, got: %v", err)
	}

	// 2. Mahasiswa mengajukan izin KPRS tanpa alasan -> ditolak; dengan alasan -> berhasil
	if err := krsSvc.RequestKPRSPermission(ctx, 7, model.RequestKPRSPermissionRequest{Reason: "   "}); err == nil {
		t.Fatalf("expected empty KPRS permission reason to be rejected")
	}
	if err := krsSvc.RequestKPRSPermission(ctx, 7, model.RequestKPRSPermissionRequest{Reason: "Ingin menukar kelas praktikum"}); err != nil || !krsRepo.kprsPermCalled {
		t.Fatalf("expected RequestKPRSPermission to succeed, got: %v", err)
	}

	st.KPRSIzinStatus = "MENUNGGU_IZIN"
	// Saat masih menunggu izin -> ubah MK tetap ditolak
	if _, err := krsSvc.AddClass(ctx, 7, model.AddKRSItemRequest{CourseID: 30, ClassID: 301}); err == nil || !strings.Contains(err.Error(), "menunggu persetujuan") {
		t.Fatalf("expected pending KPRS permission error, got: %v", err)
	}

	// 3. DPA menolak tanpa catatan -> ditolak; dengan catatan -> DITOLAK
	if err := dosenSvc.DecideKPRSPermission(ctx, 99, 7, model.KPRSPermissionDecisionRequest{Approved: false, Catatan: ""}); err == nil {
		t.Fatalf("expected reject without note to fail")
	}
	if err := dosenSvc.DecideKPRSPermission(ctx, 99, 7, model.KPRSPermissionDecisionRequest{Approved: false, Catatan: "SKS sudah optimal"}); err != nil || dRepo.kprsApproved {
		t.Fatalf("expected reject decision to succeed, got: %v", err)
	}

	// 4. Mahasiswa ajukan ulang -> DPA menyetujui -> akses KPRS terbuka
	st.KPRSIzinStatus = "MENUNGGU_IZIN"
	if err := dosenSvc.DecideKPRSPermission(ctx, 99, 7, model.KPRSPermissionDecisionRequest{Approved: true, Catatan: "Silakan ubah kelas"}); err != nil || !dRepo.kprsApproved {
		t.Fatalf("expected approve decision to succeed, got: %v", err)
	}
	st.KPRSIzinStatus = "DIIZINKAN"
	addRes, err := krsSvc.AddClass(ctx, 7, model.AddKRSItemRequest{CourseID: 30, ClassID: 301})
	if err != nil || !addRes.Enrolled || !krsRepo.addItemCalled {
		t.Fatalf("expected AddClass in KPRS to succeed after DPA permission approval, got err=%v res=%+v", err, addRes)
	}
}
