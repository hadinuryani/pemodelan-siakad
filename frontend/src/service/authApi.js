const API_BASE_URL = 'http://localhost:8080/api';

export const authApi = {
    async login(identifier,password){
        const response = await fetch(`${API_BASE_URL}/auth/login`,{
            method: 'POST',
            headers: {
                'Content-Type' : 'application/json',
            },
            body: JSON.stringify({
                identifier:identifier.trim(),
                password:password,
            }),
        });
        const result = await response.json();

        if(!response.ok || !result.ok) {
            throw new Error(result.message || "login gagal periksa kembali NIM/NIp dan passsword anda");
        }
        return result.data
    },
    
    async getMe() {
        const token = this.getToken();
        if (!token) throw new Error('Token tidak ditemukan');

        const response = await fetch(`${API_BASE_URL}/auth/me`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
            },
        });

        const result = await response.json();
        if (!response.ok || !result.ok) {
        throw new Error(result.message || 'Sesi telah kedaluwarsa');
        }

        return result.data;
    },

  saveSession(token, user) {
    localStorage.setItem('siakad_token', token);
    localStorage.setItem('siakad_auth_role', user.role);
    localStorage.setItem(
      'siakad_user',
      JSON.stringify({
        id: user.id,
        role: user.role,
        identifier: user.username,
        name: user.student?.nama || user.lecturer?.nama || user.username,
        student: user.student,
        lecturer: user.lecturer,
      })
    );
  },

  getToken() {
    return localStorage.getItem('siakad_token');
  },

  getUser() {
    const userStr = localStorage.getItem('siakad_user');
    return userStr ? JSON.parse(userStr) : null;
  },

  logout() {
    localStorage.removeItem('siakad_token');
    localStorage.removeItem('siakad_auth_role');
    localStorage.removeItem('siakad_user');
    window.location.href = '/login';
  },
};
