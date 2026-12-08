package handler

import (
	"net/http"

	"github.com/hadinuryani/pemodelan-siakad/internal/model"
	"github.com/hadinuryani/pemodelan-siakad/internal/response"
	"github.com/hadinuryani/pemodelan-siakad/internal/service"
)

type DosenHandler struct {
	dosenService service.DosenService
}

func NewDosenHandler(dosenService service.DosenService) *DosenHandler {
	return &DosenHandler{dosenService: dosenService}
}

func (h *DosenHandler) GetAdvisees(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	list, err := h.dosenService.GetAdvisees(r.Context(), claims.UserID)
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, list)
}

func (h *DosenHandler) ApproveStudentKRS(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	studentID, ok := parsePathID(w, r, "id", "ID mahasiswa")
	if !ok {
		return
	}
	if err := h.dosenService.ApproveStudentKRS(r.Context(), claims.UserID, studentID); err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "KRS mahasiswa disahkan. Dokumen KRS Sah telah diterbitkan.",
	})
}

func (h *DosenHandler) RequestRevision(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	studentID, ok := parsePathID(w, r, "id", "ID mahasiswa")
	if !ok {
		return
	}
	var req model.RevisionRequest
	if !decodeJSONBody(w, r, &req, false) {
		return
	}
	if err := h.dosenService.RequestRevision(r.Context(), claims.UserID, studentID, req); err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "Catatan revisi KRS telah dikirimkan ke mahasiswa.",
	})
}

func (h *DosenHandler) DecideKPRSPermission(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	studentID, ok := parsePathID(w, r, "id", "ID mahasiswa")
	if !ok {
		return
	}
	var req model.KPRSPermissionDecisionRequest
	if !decodeJSONBody(w, r, &req, false) {
		return
	}
	if err := h.dosenService.DecideKPRSPermission(r.Context(), claims.UserID, studentID, req); err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	msg := "Permohonan izin KPRS ditolak dan catatan telah dikirimkan ke mahasiswa."
	if req.Approved {
		msg = "Izin perubahan KPRS mahasiswa telah disetujui."
	}
	response.WriteJSON(w, http.StatusOK, map[string]string{
		"message": msg,
	})
}
