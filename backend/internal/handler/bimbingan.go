package handler

import (
	"net/http"

	"github.com/hadinuryani/pemodelan-siakad/internal/model"
	"github.com/hadinuryani/pemodelan-siakad/internal/response"
	"github.com/hadinuryani/pemodelan-siakad/internal/service"
)

type BimbinganHandler struct {
	bimbinganService service.BimbinganService
}

func NewBimbinganHandler(bimbinganService service.BimbinganService) *BimbinganHandler {
	return &BimbinganHandler{bimbinganService: bimbinganService}
}

func (h *BimbinganHandler) GetStudentSchedules(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	list, err := h.bimbinganService.GetStudentSchedules(r.Context(), claims.UserID)
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, list)
}

func (h *BimbinganHandler) BookSlot(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	schedID, ok := parsePathID(w, r, "id", "ID jadwal bimbingan")
	if !ok {
		return
	}
	var req model.BookBimbinganRequest
	if !decodeJSONBody(w, r, &req, true) {
		return
	}
	if err := h.bimbinganService.BookSlot(r.Context(), claims.UserID, schedID, req); err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "Reservasi jadwal bimbingan DPA berhasil dicatat",
	})
}

func (h *BimbinganHandler) CancelBooking(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	schedID, ok := parsePathID(w, r, "id", "ID jadwal bimbingan")
	if !ok {
		return
	}
	if err := h.bimbinganService.CancelBooking(r.Context(), claims.UserID, schedID); err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "Reservasi jadwal bimbingan berhasil dibatalkan",
	})
}

func (h *BimbinganHandler) GetLecturerSchedules(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	list, err := h.bimbinganService.GetLecturerSchedules(r.Context(), claims.UserID)
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, list)
}

func (h *BimbinganHandler) CreateSchedule(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	var req model.CreateBimbinganRequest
	if !decodeJSONBody(w, r, &req, false) {
		return
	}
	created, err := h.bimbinganService.CreateSchedule(r.Context(), claims.UserID, req)
	if err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusCreated, created)
}

func (h *BimbinganHandler) UpdateSchedule(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	schedID, ok := parsePathID(w, r, "id", "ID jadwal bimbingan")
	if !ok {
		return
	}
	var req model.CreateBimbinganRequest
	if !decodeJSONBody(w, r, &req, false) {
		return
	}
	if err := h.bimbinganService.UpdateSchedule(r.Context(), claims.UserID, schedID, req); err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "Jadwal bimbingan berhasil diperbarui dan disinkronkan ke portal mahasiswa",
	})
}

func (h *BimbinganHandler) DeleteSchedule(w http.ResponseWriter, r *http.Request) {
	claims, ok := requireClaims(w, r)
	if !ok {
		return
	}
	schedID, ok := parsePathID(w, r, "id", "ID jadwal bimbingan")
	if !ok {
		return
	}
	if err := h.bimbinganService.DeleteSchedule(r.Context(), claims.UserID, schedID); err != nil {
		response.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "Jadwal bimbingan berhasil dihapus",
	})
}
