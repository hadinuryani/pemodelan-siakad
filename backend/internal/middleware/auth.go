package middleware

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"github.com/golang-jwt/jwt/v5"
	"github.com/hadinuryani/pemodelan-siakad/internal/model"
	"github.com/hadinuryani/pemodelan-siakad/internal/response"
)

type contextKey string

const (
	// UserContextKey adalah key khusus untuk menyimpan claims user di r.Context()
	UserContextKey contextKey = "siakad_user_claims"
)

// Authenticate adalah middleware yang memvalidasi token JWT dari header Authorization
func Authenticate(jwtSecret string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			authHeader := r.Header.Get("Authorization")
			if authHeader == "" {
				response.WriteError(w, http.StatusUnauthorized, "Token autentikasi tidak ditemukan")
				return
			}

			// Format header harus: "Bearer <token>"
			parts := strings.SplitN(authHeader, " ", 2)
			if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
				response.WriteError(w, http.StatusUnauthorized, "Format token tidak valid (harus: Bearer <token>)")
				return
			}

			tokenString := parts[1]

			// Parse dan verifikasi JWT token
			claims := &model.JWTClaims{}
			token, err := jwt.ParseWithClaims(tokenString, claims, func(t *jwt.Token) (any, error) {
				if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
					return nil, errors.New("metode signing token tidak valid")
				}
				return []byte(jwtSecret), nil
			})

			if err != nil || !token.Valid {
				response.WriteError(w, http.StatusUnauthorized, "Token tidak valid atau telah kedaluwarsa")
				return
			}

			// Simpan claims user ke dalam context request agar bisa dibaca oleh Handler
			ctx := context.WithValue(r.Context(), UserContextKey, claims)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

// GetUserClaims adalah helper untuk mengambil data claims user dari r.Context()
func GetUserClaims(ctx context.Context) (*model.JWTClaims, bool) {
	claims, ok := ctx.Value(UserContextKey).(*model.JWTClaims)
	return claims, ok
}

// RequireRoles adalah middleware pembatasan akses berbasis role (RBAC)
func RequireRoles(roles ...string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			claims, ok := GetUserClaims(r.Context())
			if !ok {
				response.WriteError(w, http.StatusUnauthorized, "Pengguna tidak terautentikasi")
				return
			}

			allowed := false
			for _, role := range roles {
				if strings.EqualFold(claims.Role, role) {
					allowed = true
					break
				}
			}

			if !allowed {
				response.WriteError(w, http.StatusForbidden, "Akses ditolak: Anda tidak memiliki izin untuk resource ini")
				return
			}

			next.ServeHTTP(w, r)
		})
	}
}