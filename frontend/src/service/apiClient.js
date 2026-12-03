const API_BASE_URL = 'http://localhost:8080/api';

export function notifyDataChanged() {
  window.dispatchEvent(new CustomEvent('siakad_data_updated'));
}

export async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem('siakad_token');
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  let result = null;
  try {
    result = await response.json();
  } catch {
    throw new Error('Gagal memproses respons dari server');
  }

  if (response.status === 401 && !window.location.pathname.startsWith('/login')) {
    localStorage.removeItem('siakad_token');
    localStorage.removeItem('siakad_auth_role');
    localStorage.removeItem('siakad_user');
    window.history.pushState({}, '', '/login');
    window.dispatchEvent(new PopStateEvent('popstate'));
    throw new Error(result?.message || 'Sesi Anda telah berakhir, silakan masuk kembali');
  }

  if (!response.ok || !result?.ok) {
    throw new Error(result?.message || 'Terjadi kesalahan saat berkomunikasi dengan server');
  }

  return result.data;
}

export { API_BASE_URL };
