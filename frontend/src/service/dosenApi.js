import { apiFetch, notifyDataChanged } from './apiClient';

export const dosenApi = {
  async getStudents() {
    return apiFetch('/dosen/students');
  },

  async approveKrs(studentId) {
    const data = await apiFetch(`/dosen/krs/${studentId}/approve`, {
      method: 'POST',
    });
    notifyDataChanged();
    return data;
  },

  async requestRevision(studentId, catatanRevisi, revisiCourses = []) {
    const data = await apiFetch(`/dosen/krs/${studentId}/revision`, {
      method: 'POST',
      body: JSON.stringify({
        catatan_revisi: catatanRevisi,
        revisi_courses: revisiCourses,
      }),
    });
    notifyDataChanged();
    return data;
  },

  async decideKprsPermission(studentId, approved, catatan = '') {
    const data = await apiFetch(`/dosen/krs/${studentId}/kprs-permission`, {
      method: 'POST',
      body: JSON.stringify({
        approved: Boolean(approved),
        catatan,
      }),
    });
    notifyDataChanged();
    return data;
  },

  async getBimbinganSchedules() {
    return apiFetch('/dosen/bimbingan');
  },

  async createBimbingan(payload) {
    const data = await apiFetch('/dosen/bimbingan', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyDataChanged();
    return data;
  },

  async updateBimbingan(scheduleId, payload) {
    const data = await apiFetch(`/dosen/bimbingan/${scheduleId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    notifyDataChanged();
    return data;
  },

  async deleteBimbingan(scheduleId) {
    const data = await apiFetch(`/dosen/bimbingan/${scheduleId}`, {
      method: 'DELETE',
    });
    notifyDataChanged();
    return data;
  },
};
