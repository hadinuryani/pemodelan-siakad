package handler

import (
	"encoding/json"
	"io"
	"net/http"
	"strconv"

	"github.com/hadinuryani/pemodelan-siakad/internal/middleware"
	"github.com/hadinuryani/pemodelan-siakad/internal/model"
	"github.com/hadinuryani/pemodelan-siakad/internal/response"
)

func requireClaims(w http.ResponseWriter, r *http.Request) (*model.JWTClaims, bool) {
	claims, ok := middleware.GetUserClaims(r.Context())
	if !ok || claims == nil {
		response.WriteError(w, http.StatusUnauthorized, "Sesi autentikasi tidak valid")
		return nil, false
	}
	return claims, true
}

func parsePathID(w http.ResponseWriter, r *http.Request, name string, label string) (int, bool) {
	val, err := strconv.Atoi(r.PathValue(name))
	if err != nil || val <= 0 {
		response.WriteError(w, http.StatusBadRequest, label+" tidak valid")
		return 0, false
	}
	return val, true
}

func decodeJSONBody(w http.ResponseWriter, r *http.Request, dst any, allowEmpty bool) bool {
	if r.Body == nil {
		if allowEmpty {
			return true
		}
		response.WriteError(w, http.StatusBadRequest, "Request body tidak boleh kosong")
		return false
	}
	err := json.NewDecoder(r.Body).Decode(dst)
	if err != nil {
		if allowEmpty && err == io.EOF {
			return true
		}
		response.WriteError(w, http.StatusBadRequest, "Format JSON tidak valid")
		return false
	}
	return true
}
