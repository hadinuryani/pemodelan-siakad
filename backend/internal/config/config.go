package config

import (
	"log"
	"os"
	"strconv"

	"github.com/joho/godotenv"
)

type Config struct {
	AppPort    int
	AppEnv     string
	DBHost     string
	DBPort     int
	DBUser     string
	DBPassword string
	DBName     string
	JWTSecret  string
}

func Load() *Config {
	if err := godotenv.Load();err != nil{
		log.Println("Info : file.env tidak di temukan,, membacadari environtment sistem")
	}

	return  &Config{
		AppPort: getEnvAsInt("APP_PORT",8080),
		AppEnv: getEnv("APP_ENV","development"),
		DBHost: getEnv("DB_HOST","127.0.0.1"),
		DBPort:     getEnvAsInt("DB_PORT", 3306),
		DBUser:     getEnv("DB_USER", "root"),
		DBPassword: getEnv("DB_PASSWORD", ""),
		DBName:     getEnv("DB_NAME", "siakad_db"),
		JWTSecret:  getEnv("JWT_SECRET", "rahasia_siakad_super_aman_jwt_secret_key_2024"),
	}
}

func getEnv(key,defaultValue string)string{
	if value,exists := os.LookupEnv(key);exists && value != ""{
		return value
	}
	return defaultValue
}


func getEnvAsInt(key string, defaultValue int) int {
	valStr := getEnv(key, "")
	if valStr == "" {
		return defaultValue
	}

	val, err := strconv.Atoi(valStr)
	if err != nil {
		log.Printf("Peringatan: Nilai %s='%s' bukan angka valid, menggunakan default %d\n", key, valStr, defaultValue)
		return defaultValue
	}
	return val
}