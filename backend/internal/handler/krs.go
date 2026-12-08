package handler

import (
	"net/http"
	"strconv"

	"github.com/hadinuryani/pemodelan-siakad/internal/model"
	"github.com/hadinuryani/pemodelan-siakad/internal/response"
	"github.com/hadinuryani/pemodelan-siakad/internal/service"
)

type KRSHandler struct {
	krsService service.KRSService
}

func NewKRSHandler(krsService service.KRSService) *KRSHandler {
	return &KRSHandler{krsService: krsService}
}

func (h *KRSHandler) GetActivePeriod(w http.ResponseWriter, r *http.Request) {
	period, err := h.krsService.GetActivePeriod(r.Context())
	if err != nil {
		response.WriteError(w, http.StatusNotFound, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, period)
}

func (h *KRSHandler) GetOfferings(w http.ResponseWriter, r *http.Request) {
	semStr := r.URL.Query().Get("semester")
	semester := 0
	if semStr != "" {
		if s, err := strconv.Atoi(semStr); err == nil && s > 0 {
			semester = s
		}
	}

	offerings, err := h.krsService.GetOfferings(r.Context(), semester)
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, offerings)
}

func (h *KRSHandler) GetDraft(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	draft, err := h.krsService.GetDraft(r.Context(), claims.UserID)
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, draft)
}

func (h *KRSHandler) AddClass(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	var req model.AddKRSItemRequest
	if !decodeJSONBody(w, r, &req, false) {
		return
	}
	if req.CourseID <= 0 || req.ClassID <= 0 {
		response.WriteError(w, http.StatusBadRequest, "course_id dan class_id wajib diisi dengan benar")
		return
	}
	res, err := h.krsService.AddClass(r.Context(), claims.UserID, req)
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, res)
}

func (h *KRSHandler) SwapClass(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	var req model.SwapKRSClassRequest
	if !decodeJSONBody(w, r, &req, false) {
		return
	}
	if req.CourseID <= 0 || req.NewClassID <= 0 {
		response.WriteError(w, http.StatusBadRequest, "course_id dan new_class_id wajib diisi")
		return
	}
	res, err := h.krsService.SwapClass(r.Context(), claims.UserID, req)
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, res)
}

func (h *KRSHandler) RemoveClass(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	itemID, ok := parsePathID(w, r, "id", "ID item KRS")
	if !ok {
		return
	}
	if err := h.krsService.RemoveClass(r.Context(), claims.UserID, itemID); err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "Mata kuliah berhasil dihapus dari daftar rencana studi",
	})
}

func (h *KRSHandler) JoinWaitingList(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	var req model.AddKRSItemRequest
	if !decodeJSONBody(w, r, &req, false) {
		return
	}
	if req.CourseID <= 0 || req.ClassID <= 0 {
		response.WriteError(w, http.StatusBadRequest, "course_id dan class_id wajib diisi")
		return
	}
	res, err := h.krsService.JoinWaitingList(r.Context(), claims.UserID, req)
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, res)
}

func (h *KRSHandler) RemoveWaitingList(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	waitingID, ok := parsePathID(w, r, "id", "ID antrean")
	if !ok {
		return
	}
	if err := h.krsService.RemoveWaitingList(r.Context(), claims.UserID, waitingID); err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "Pendaftaran antrean kuota berhasil dibatalkan",
	})
}

func (h *KRSHandler) SubmitKRS(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	var req model.SubmitKRSRequest
	if !decodeJSONBody(w, r, &req, true) {
		return
	}
	if err := h.krsService.SubmitKRS(r.Context(), claims.UserID, req); err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "KRS berhasil diajukan ke Dosen DPA untuk evaluasi dan validasi perwalian.",
	})
}

func (h *KRSHandler) RequestKaprodiBypass(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	var req model.RequestKaprodiRequest
	if !decodeJSONBody(w, r, &req, true) {
		return
	}
	if err := h.krsService.RequestKaprodiBypass(r.Context(), claims.UserID, req); err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "Permohonan validasi susulan berhasil diteruskan ke antrean Kaprodi.",
	})
}

func (h *KRSHandler) RequestKPRSPermission(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	var req model.RequestKPRSPermissionRequest
	if !decodeJSONBody(w, r, &req, false) {
		return
	}
	if err := h.krsService.RequestKPRSPermission(r.Context(), claims.UserID, req); err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "Permohonan izin KPRS berhasil dikirimkan kepada Dosen Pembimbing Akademik.",
	})
}
