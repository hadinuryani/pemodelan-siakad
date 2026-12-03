package handler

import (
	"net/http"
	"time"

	"github.com/hadinuryani/pemodelan-siakad/internal/response"
)

type HealthHandler struct{}

func NewHealthHandler() *HealthHandler{
	return &HealthHandler{}
}

func (h *HealthHandler)Check(w http.ResponseWriter,r *http.Request) {
	data := map[string]any {
		"service" : "siakad-backend",
		"status" : "running",
		"timestamp" : time.Now().Format(time.RFC3339),
	}

	response.WriteJSON(w,http.StatusOK,data)
}
