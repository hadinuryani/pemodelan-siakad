package main

import (
	"fmt"
	"log"
	"net/http"
	"time"

	"github.com/hadinuryani/pemodelan-siakad/internal/config"
	"github.com/hadinuryani/pemodelan-siakad/internal/database"
	"github.com/hadinuryani/pemodelan-siakad/internal/handler"
	"github.com/hadinuryani/pemodelan-siakad/internal/middleware"
	"github.com/hadinuryani/pemodelan-siakad/internal/repository"
	"github.com/hadinuryani/pemodelan-siakad/internal/service"
)

func main() {
	cfg := config.Load()

	db, err := database.Connect(cfg)
	if err != nil {
		log.Fatalf("Gagal inisialisasi database: %v\n", err)
	}
	defer db.Close()
	log.Println("Berhasil terhubung ke database MySQL")

	// 1. Repositories
	userRepo := repository.NewUserRepository(db)
	krsRepo := repository.NewKRSRepository(db)
	bimbinganRepo := repository.NewBimbinganRepository(db)
	dosenRepo := repository.NewDosenRepository(db)
	kaprodiRepo := repository.NewKaprodiRepository(db)

	// 2. Services
	authService := service.NewAuthService(userRepo, cfg.JWTSecret)
	krsService := service.NewKRSService(krsRepo, userRepo)
	bimbinganService := service.NewBimbinganService(bimbinganRepo, userRepo, krsRepo)
	dosenService := service.NewDosenService(dosenRepo, userRepo, krsRepo, bimbinganRepo)
	kaprodiService := service.NewKaprodiService(kaprodiRepo, krsRepo, userRepo)

	// 3. Handlers
	healthHandler := handler.NewHealthHandler()
	authHandler := handler.NewAuthHandler(authService)
	krsHandler := handler.NewKRSHandler(krsService)
	bimbinganHandler := handler.NewBimbinganHandler(bimbinganService)
	dosenHandler := handler.NewDosenHandler(dosenService)
	kaprodiHandler := handler.NewKaprodiHandler(kaprodiService)

	mux := http.NewServeMux()

	// Middleware Guards
	authMiddleware := middleware.Authenticate(cfg.JWTSecret)
	mahasiswaOnly := middleware.RequireRoles("mahasiswa")
	dosenOnly := middleware.RequireRoles("dosen", "kaprodi")
	kaprodiOnly := middleware.RequireRoles("kaprodi")

	guard := func(rolesGuard func(http.Handler) http.Handler, fn http.HandlerFunc) http.Handler {
		if rolesGuard == nil {
			return authMiddleware(fn)
		}
		return authMiddleware(rolesGuard(fn))
	}

	// 4. Rute Publik
	mux.HandleFunc("GET /api/health", healthHandler.Check)
	mux.HandleFunc("POST /api/auth/login", authHandler.Login)

	// 5. Rute Autentikasi & Info Umum Terproteksi
	mux.Handle("GET /api/auth/me", guard(nil, authHandler.Me))
	mux.Handle("GET /api/period", guard(nil, krsHandler.GetActivePeriod))
	mux.Handle("GET /api/master/lecturers-rooms", guard(nil, kaprodiHandler.GetMasterData))

	// 6. Rute Mahasiswa: KRS, Waiting List, Dokumen & Bimbingan
	mux.Handle("GET /api/krs/offerings", guard(nil, krsHandler.GetOfferings))
	mux.Handle("GET /api/krs/draft", guard(mahasiswaOnly, krsHandler.GetDraft))
	mux.Handle("POST /api/krs/items", guard(mahasiswaOnly, krsHandler.AddClass))
	mux.Handle("PUT /api/krs/items/swap", guard(mahasiswaOnly, krsHandler.SwapClass))
	mux.Handle("DELETE /api/krs/items/{id}", guard(mahasiswaOnly, krsHandler.RemoveClass))
	mux.Handle("POST /api/krs/waiting-list", guard(mahasiswaOnly, krsHandler.JoinWaitingList))
	mux.Handle("DELETE /api/krs/waiting-list/{id}", guard(mahasiswaOnly, krsHandler.RemoveWaitingList))
	mux.Handle("POST /api/krs/submit", guard(mahasiswaOnly, krsHandler.SubmitKRS))
	mux.Handle("POST /api/krs/request-kaprodi", guard(mahasiswaOnly, krsHandler.RequestKaprodiBypass))
	mux.Handle("POST /api/krs/kprs-permission", guard(mahasiswaOnly, krsHandler.RequestKPRSPermission))

	mux.Handle("GET /api/mahasiswa/bimbingan", guard(mahasiswaOnly, bimbinganHandler.GetStudentSchedules))
	mux.Handle("POST /api/mahasiswa/bimbingan/{id}/book", guard(mahasiswaOnly, bimbinganHandler.BookSlot))
	mux.Handle("DELETE /api/mahasiswa/bimbingan/{id}/book", guard(mahasiswaOnly, bimbinganHandler.CancelBooking))

	// 7. Rute Dosen DPA: Evaluasi KRS, Approval, Revisi & Jadwal Bimbingan
	mux.Handle("GET /api/dosen/students", guard(dosenOnly, dosenHandler.GetAdvisees))
	mux.Handle("POST /api/dosen/krs/{id}/approve", guard(dosenOnly, dosenHandler.ApproveStudentKRS))
	mux.Handle("POST /api/dosen/krs/{id}/revision", guard(dosenOnly, dosenHandler.RequestRevision))
	mux.Handle("POST /api/dosen/krs/{id}/kprs-permission", guard(dosenOnly, dosenHandler.DecideKPRSPermission))
	mux.Handle("GET /api/dosen/bimbingan", guard(dosenOnly, bimbinganHandler.GetLecturerSchedules))
	mux.Handle("POST /api/dosen/bimbingan", guard(dosenOnly, bimbinganHandler.CreateSchedule))
	mux.Handle("PUT /api/dosen/bimbingan/{id}", guard(dosenOnly, bimbinganHandler.UpdateSchedule))
	mux.Handle("DELETE /api/dosen/bimbingan/{id}", guard(dosenOnly, bimbinganHandler.DeleteSchedule))

	// 8. Rute Kaprodi: Kontrol Periode, MK/Kuota/Plotting, Kelas Baru Auto-Enroll & Pengesahan Bypass
	mux.Handle("GET /api/kaprodi/dashboard", guard(kaprodiOnly, kaprodiHandler.GetDashboard))
	mux.Handle("PUT /api/kaprodi/periode", guard(kaprodiOnly, kaprodiHandler.UpdatePeriod))
	mux.Handle("GET /api/kaprodi/courses", guard(kaprodiOnly, kaprodiHandler.GetAllCourses))
	mux.Handle("POST /api/kaprodi/courses", guard(kaprodiOnly, kaprodiHandler.CreateCourse))
	mux.Handle("PUT /api/kaprodi/courses/{id}", guard(kaprodiOnly, kaprodiHandler.UpdateCourse))
	mux.Handle("POST /api/kaprodi/courses/{id}/classes", guard(kaprodiOnly, kaprodiHandler.AddClassToCourse))
	mux.Handle("PUT /api/kaprodi/classes/{id}", guard(kaprodiOnly, kaprodiHandler.UpdateClassPlotting))
	mux.Handle("DELETE /api/kaprodi/classes/{id}", guard(kaprodiOnly, kaprodiHandler.DeleteClass))
	mux.Handle("GET /api/kaprodi/proposals", guard(kaprodiOnly, kaprodiHandler.GetProposals))
	mux.Handle("POST /api/kaprodi/proposals/{id}/approve", guard(kaprodiOnly, kaprodiHandler.ApproveNewClassProposal))
	mux.Handle("POST /api/kaprodi/proposals/{id}/reject", guard(kaprodiOnly, kaprodiHandler.RejectNewClassProposal))
	mux.Handle("POST /api/kaprodi/auto-plot", guard(kaprodiOnly, kaprodiHandler.AutoPlot))
	mux.Handle("GET /api/kaprodi/bypass", guard(kaprodiOnly, kaprodiHandler.GetEscalatedStudents))
	mux.Handle("POST /api/kaprodi/bypass/{id}/approve", guard(kaprodiOnly, kaprodiHandler.ApproveBypassKRS))
	mux.Handle("GET /api/kaprodi/audit-history", guard(kaprodiOnly, kaprodiHandler.GetAuditHistory))

	wrappedHandler := middleware.EnableCORS(mux)

	server := &http.Server{
		Addr:         fmt.Sprintf(":%d", cfg.AppPort),
		Handler:      wrappedHandler,
		ReadTimeout:  10 * time.Second,
		WriteTimeout: 10 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	log.Printf("Server berjalan di http://localhost%s (mode: %s)\n", server.Addr, cfg.AppEnv)
	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatalf("Server berhenti karena error: %v\n", err)
	}
}
