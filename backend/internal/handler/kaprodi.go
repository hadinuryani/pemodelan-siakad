package handler

import (
	"net/http"
	"strconv"

	"github.com/hadinuryani/pemodelan-siakad/internal/model"
	"github.com/hadinuryani/pemodelan-siakad/internal/response"
	"github.com/hadinuryani/pemodelan-siakad/internal/service"
)

type KaprodiHandler struct {
	kaprodiService service.KaprodiService
}

func NewKaprodiHandler(kaprodiService service.KaprodiService) *KaprodiHandler {
	return &KaprodiHandler{kaprodiService: kaprodiService}
}

func (h *KaprodiHandler) GetMasterData(w http.ResponseWriter, r *http.Request) {
	lecturers, classrooms, err := h.kaprodiService.GetMasterData(r.Context())
	if err != nil {
		response.WriteError(w, http.StatusInternalServerError, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]any{
		"lecturers":  lecturers,
		"classrooms": classrooms,
	})
}

func (h *KaprodiHandler) GetDashboard(w http.ResponseWriter, r *http.Request) {
	data, err := h.kaprodiService.GetDashboard(r.Context())
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, data)
}

func (h *KaprodiHandler) UpdatePeriod(w http.ResponseWriter, r *http.Request) {
	var req model.UpdatePeriodRequest
	if !decodeJSONBody(w, r, &req, false) {
		return
	}
	updated, err := h.kaprodiService.UpdatePeriod(r.Context(), req)
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, updated)
}

func (h *KaprodiHandler) GetAllCourses(w http.ResponseWriter, r *http.Request) {
	courses, err := h.kaprodiService.GetAllCourses(r.Context())
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, courses)
}

func (h *KaprodiHandler) CreateCourse(w http.ResponseWriter, r *http.Request) {
	var req model.CreateCourseRequest
	if !decodeJSONBody(w, r, &req, false) {
		return
	}
	created, err := h.kaprodiService.CreateCourse(r.Context(), req)
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusCreated, created)
}

func (h *KaprodiHandler) UpdateCourse(w http.ResponseWriter, r *http.Request) {
	courseID, ok := parsePathID(w, r, "id", "ID mata kuliah")
	if !ok {
		return
	}
	var req model.UpdateCourseRequest
	if !decodeJSONBody(w, r, &req, false) {
		return
	}
	if err := h.kaprodiService.UpdateCourse(r.Context(), courseID, req); err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "Mata kuliah berhasil diperbarui",
	})
}

func (h *KaprodiHandler) AddClassToCourse(w http.ResponseWriter, r *http.Request) {
	courseID, ok := parsePathID(w, r, "id", "ID mata kuliah")
	if !ok {
		return
	}
	var req model.CreateClassRequest
	if !decodeJSONBody(w, r, &req, true) {
		return
	}
	if err := h.kaprodiService.AddClassToCourse(r.Context(), courseID, req); err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusCreated, map[string]string{
		"message": "Rombel kelas baru berhasil ditambahkan",
	})
}

func (h *KaprodiHandler) UpdateClassPlotting(w http.ResponseWriter, r *http.Request) {
	classID, ok := parsePathID(w, r, "id", "ID kelas")
	if !ok {
		return
	}
	var req model.UpdateClassPlottingRequest
	if !decodeJSONBody(w, r, &req, false) {
		return
	}
	if err := h.kaprodiService.UpdateClassPlotting(r.Context(), classID, req); err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "Plotting jadwal, ruang, kuota & PJMK kelas berhasil diperbarui",
	})
}

func (h *KaprodiHandler) DeleteClass(w http.ResponseWriter, r *http.Request) {
	classID, ok := parsePathID(w, r, "id", "ID kelas")
	if !ok {
		return
	}
	var reallocatePtr *int
	if reallocStr := r.URL.Query().Get("reallocate_to"); reallocStr != "" {
		if id, err := strconv.Atoi(reallocStr); err == nil && id > 0 {
			reallocatePtr = &id
		}
	}
	if err := h.kaprodiService.DeleteClass(r.Context(), classID, reallocatePtr); err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "Rombel kelas berhasil dihapus",
	})
}

func (h *KaprodiHandler) GetProposals(w http.ResponseWriter, r *http.Request) {
	list, err := h.kaprodiService.GetProposals(r.Context())
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, list)
}

func (h *KaprodiHandler) ApproveNewClassProposal(w http.ResponseWriter, r *http.Request) {
	courseID, ok := parsePathID(w, r, "id", "ID mata kuliah")
	if !ok {
		return
	}
	var req model.ApproveNewClassRequest
	if !decodeJSONBody(w, r, &req, true) {
		return
	}
	res, err := h.kaprodiService.ApproveNewClassProposal(r.Context(), courseID, req)
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, res)
}

func (h *KaprodiHandler) RejectNewClassProposal(w http.ResponseWriter, r *http.Request) {
	courseID, ok := parsePathID(w, r, "id", "ID mata kuliah")
	if !ok {
		return
	}
	var req model.RejectNewClassRequest
	if !decodeJSONBody(w, r, &req, true) {
		return
	}
	res, err := h.kaprodiService.RejectNewClassProposal(r.Context(), courseID, req)
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, res)
}

func (h *KaprodiHandler) GetEscalatedStudents(w http.ResponseWriter, r *http.Request) {
	list, err := h.kaprodiService.GetEscalatedStudents(r.Context())
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, list)
}

func (h *KaprodiHandler) ApproveBypassKRS(w http.ResponseWriter, r *http.Request) {
	studentID, ok := parsePathID(w, r, "id", "ID mahasiswa")
	if !ok {
		return
	}
	var req model.ApproveBypassRequest
	if !decodeJSONBody(w, r, &req, true) {
		return
	}
	if err := h.kaprodiService.ApproveBypassKRS(r.Context(), studentID, req); err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "KRS berhasil disahkan langsung oleh Kaprodi dan dokumen KRS Sah telah terbit.",
	})
}

func (h *KaprodiHandler) GetAuditHistory(w http.ResponseWriter, r *http.Request) {
	list, err := h.kaprodiService.GetAuditHistory(r.Context())
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, list)
}

func (h *KaprodiHandler) AutoPlot(w http.ResponseWriter, r *http.Request) {
	var req model.AutoPlotRequest
	if !decodeJSONBody(w, r, &req, true) {
		return
	}
	res, err := h.kaprodiService.AutoPlotClasses(r.Context(), req)
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, res)
}
