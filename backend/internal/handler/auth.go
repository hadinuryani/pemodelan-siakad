package handler

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"github.com/hadinuryani/pemodelan-siakad/internal/middleware"
	"github.com/hadinuryani/pemodelan-siakad/internal/model"
	"github.com/hadinuryani/pemodelan-siakad/internal/response"
	"github.com/hadinuryani/pemodelan-siakad/internal/service"
)

type AuthHandler struct {
	authService service.AuthService
}

func NewAuthHandler(authService service.AuthService) *AuthHandler{
	return &AuthHandler{authService:authService}
}

func(h *AuthHandler)Login(w http.ResponseWriter,r *http.Request) {
	var req model.LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req);err != nil{
		response.WriteError(w,http.StatusBadRequest,"Format json tidak valid")
		return
	}

	req.Identifier = strings.TrimSpace(req.Identifier)
	req.Password = strings.TrimSpace(req.Password)

	if req.Identifier == "" || req.Password == "" {
		response.WriteError(w,http.StatusBadRequest,"NIM/NIP dan password wajib diisi")
		return
	}

	// 3. Panggil service login
	loginRes, err := h.authService.Login(r.Context(), req)
	if err != nil {
		if errors.Is(err, service.ErrInvalidCredentials) {
			response.WriteError(w, http.StatusUnauthorized, err.Error())
			return
		}
		response.WriteError(w, http.StatusInternalServerError, "Terjadi kesalahan internal pada server")
		return
	}
	response.WriteJSON(w, http.StatusOK, loginRes)
}

func(h *AuthHandler)Me(w http.ResponseWriter,r *http.Request){
	claims,ok := middleware.GetUserClaims(r.Context())
	if !ok{
		response.WriteError(w,http.StatusUnauthorized,"pengguna tidak terautentikasi")
		return
	}
	profile, err := h.authService.GetProfile(r.Context(), claims.UserID)
	if err != nil {
		response.WriteError(w, http.StatusInternalServerError, "Gagal mengambil data profil pengguna")
		return
	}

	response.WriteJSON(w, http.StatusOK, profile)
}