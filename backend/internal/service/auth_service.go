package service

import (
	"context"
	"errors"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/hadinuryani/pemodelan-siakad/internal/model"
	"github.com/hadinuryani/pemodelan-siakad/internal/repository"
	"golang.org/x/crypto/bcrypt"
)

var (
	ErrInvalidCredentials = errors.New("NIM/NIP atau password salah")
	ErrUserNotFound = errors.New("pengguna tidak di temukan")
)

type AuthService interface {
	Login(ctx context.Context,req model.LoginRequest)(*model.LoginResponse,error)
	GetProfile(ctx context.Context,userID int)(*model.UserProfile,error)
}

type authService struct{
	userRepo repository.UserRepository
	jwtSecret string
}

func NewAuthService(userRepo repository.UserRepository, jwtSecret string) AuthService {
	return &authService{
		userRepo:  userRepo,
		jwtSecret: jwtSecret,
	}
}

func (s *authService)Login(ctx context.Context,req model.LoginRequest)(*model.LoginResponse,error){
	user,err := s.userRepo.FindByUsername(ctx,req.Identifier)

	if err != nil{
		return nil,err
	}

	if user == nil{
		return nil,ErrInvalidCredentials
	}

	err = bcrypt.CompareHashAndPassword([]byte(user.PasswordHash),[]byte(req.Password))
	if err != nil {
		return nil,ErrInvalidCredentials
	}

	token,err := s.generateToken(user)
	if err != nil{
		return nil,err
	}

	profile,err := s.GetProfile(ctx,user.ID)
	if err != nil{
		return nil,err
	}

	return &model.LoginResponse{
		Token: token,
		User: *profile,
	},nil
}

func(s *authService)GetProfile(ctx context.Context,userID int)(*model.UserProfile,error){
	student,err := s.userRepo.FindStudentByUserID(ctx,userID)
	if err != nil{
		return nil,err
	}
	if student != nil{
		return &model.UserProfile{
			ID: student.UserID,
			Username: student.NIM,
			Role: "mahasiswa",
			Student: student,
		},nil
	}

	lecture,err := s.userRepo.FindLecturerByUserID(ctx,userID)
	if err != nil {
		return nil,err
	}
	if lecture != nil{
		role := "dosen"
		if lecture.Jabatan == "Koordinator Program Studi" {
			role = "kaprodi"
		}
		return &model.UserProfile{
			ID: lecture.UserID,
			Username: lecture.NIDN,
			Role: role,
			Lecturer: lecture,
		},nil

	}
	return nil,ErrUserNotFound
}

func(s *authService)generateToken(user *model.User)(string,error){
	expirationTime := time.Now().Add(24 * time.Hour)

	claims := &model.JWTClaims{
		UserID: user.ID,
		Username: user.Username,
		Role: user.Role,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(expirationTime),
			IssuedAt: jwt.NewNumericDate(time.Now()),
			Issuer: "siakad-api",
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256,claims)
	tokenString ,err := token.SignedString([]byte(s.jwtSecret))
	if err != nil{
		return "",err
	}
	return tokenString,nil
}