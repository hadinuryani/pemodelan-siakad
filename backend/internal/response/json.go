package response

import (
	"encoding/json"
	"net/http"
)

type Response struct {
	OK bool `json:"ok"`
	Data any `json:"data,omitempty"`
}

type ErrorResponse struct {
	OK bool `json:"ok"`
	Message string `json:"message"`
}

func WriteJSON(w http.ResponseWriter,status int,data any)error {
	w.Header().Set("Content-Type","application/json")
	w.WriteHeader(status)

	// encode data ke response
	return json.NewEncoder(w).Encode(Response{
		OK : status >= 200 && status < 300,
		Data: data,
	})
}

func WriteError(w http.ResponseWriter,status int,message string)error{
	w.Header().Set("Content-Type","application/json")
	w.WriteHeader(status)

	return  json.NewEncoder(w).Encode(ErrorResponse{
		OK: false,
		Message: message,
	})
}