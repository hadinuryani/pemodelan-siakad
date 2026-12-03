import { apiFetch, notifyDataChanged } from './apiClient';

export const kaprodiApi = {
  async getMasterData() {
    return apiFetch('/master/lecturers-rooms');
  },

  async getDashboard() {
    return apiFetch('/kaprodi/dashboard');
  },

  async updatePeriod(payload) {
    const data = await apiFetch('/kaprodi/periode', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    notifyDataChanged();
    return data;
  },

  async getCourses() {
    return apiFetch('/kaprodi/courses');
  },

  async createCourse(payload) {
    const data = await apiFetch('/kaprodi/courses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyDataChanged();
    return data;
  },

  async updateCourse(courseId, payload) {
    const data = await apiFetch(`/kaprodi/courses/${courseId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    notifyDataChanged();
    return data;
  },

  async addClass(courseId, payload = {}) {
    const data = await apiFetch(`/kaprodi/courses/${courseId}/classes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyDataChanged();
    return data;
  },

  async updateClassPlotting(classId, payload) {
    const data = await apiFetch(`/kaprodi/classes/${classId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    notifyDataChanged();
    return data;
  },

  async deleteClass(classId, reallocateToClassId = null) {
    const query = reallocateToClassId ? `?reallocate_to=${reallocateToClassId}` : '';
    const data = await apiFetch(`/kaprodi/classes/${classId}${query}`, {
      method: 'DELETE',
    });
    notifyDataChanged();
    return data;
  },

  async getProposals() {
    return apiFetch('/kaprodi/proposals');
  },

  async approveNewClassProposal(courseId, payload) {
    const data = await apiFetch(`/kaprodi/proposals/${courseId}/approve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyDataChanged();
    return data;
  },

  async rejectNewClassProposal(courseId, alasanPenolakan = '') {
    const data = await apiFetch(`/kaprodi/proposals/${courseId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ alasan_penolakan: alasanPenolakan }),
    });
    notifyDataChanged();
    return data;
  },

  async getBypassList() {
    return apiFetch('/kaprodi/bypass');
  },

  async approveBypassKrs(studentId, catatanKaprodi = '') {
    const data = await apiFetch(`/kaprodi/bypass/${studentId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ catatan_kaprodi: catatanKaprodi }),
    });
    notifyDataChanged();
    return data;
  },

  async getAuditHistory() {
    return apiFetch('/kaprodi/audit-history');
  },

  async autoPlot(mode = 'CONFLICTS_AND_UNASSIGNED') {
    const data = await apiFetch('/kaprodi/auto-plot', {
      method: 'POST',
      body: JSON.stringify({ mode }),
    });
    notifyDataChanged();
    return data;
  },
};
