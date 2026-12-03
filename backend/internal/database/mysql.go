package database

import (
	"database/sql"
	"fmt"
	"time"

	"github.com/hadinuryani/pemodelan-siakad/internal/config"
	_"github.com/go-sql-driver/mysql"
)


func Connect(cfg *config.Config)(*sql.DB,error){
	dsn := fmt.Sprintf("%s:%s@tcp(%s:%d)/%s?parseTime=true&loc=Local",
		cfg.DBUser,
		cfg.DBPassword,
		cfg.DBHost,
		cfg.DBPort,
		cfg.DBName,
	)
	db,err := sql.Open("mysql",dsn)
	if err != nil{
		return nil,fmt.Errorf("gagal menginisialisasi driver mysql :%w",err)
	}
	db.SetMaxOpenConns(25)
	db.SetMaxIdleConns(25)
	db.SetConnMaxLifetime(5 * time.Minute)

	if err := db.Ping();err != nil{
		return nil,fmt.Errorf("gagal terhubung ke database mysql : %w",err)
	}
	return db,nil
}