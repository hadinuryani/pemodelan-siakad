import { apiFetch, notifyDataChanged } from './apiClient';

export const krsApi = {
  async getPeriod() {
    return apiFetch('/period');
  },

  async getOfferings(semester = 0) {
    const query = semester > 0 ? `?semester=${semester}` : '';
    return apiFetch(`/krs/offerings${query}`);
  },

  async getDraft() {
    return apiFetch('/krs/draft');
  },

  async addClass(courseId, classId) {
    const data = await apiFetch('/krs/items', {
      method: 'POST',
      body: JSON.stringify({ course_id: courseId, class_id: classId }),
    });
    notifyDataChanged();
    return data;
  },

  async swapClass(courseId, newClassId) {
    const data = await apiFetch('/krs/items/swap', {
      method: 'PUT',
      body: JSON.stringify({ course_id: courseId, new_class_id: newClassId }),
    });
    notifyDataChanged();
    return data;
  },

  async removeClass(krsItemId) {
    const data = await apiFetch(`/krs/items/${krsItemId}`, {
      method: 'DELETE',
    });
    notifyDataChanged();
    return data;
  },

  async joinWaitingList(courseId, classId) {
    const data = await apiFetch('/krs/waiting-list', {
      method: 'POST',
      body: JSON.stringify({ course_id: courseId, class_id: classId }),
    });
    notifyDataChanged();
    return data;
  },

  async removeWaitingList(waitingId) {
    const data = await apiFetch(`/krs/waiting-list/${waitingId}`, {
      method: 'DELETE',
    });
    notifyDataChanged();
    return data;
  },

  async submitKRS(consultationNote = '') {
    const data = await apiFetch('/krs/submit', {
      method: 'POST',
      body: JSON.stringify({ consultation_note: consultationNote }),
    });
    notifyDataChanged();
    return data;
  },

  async requestKaprodiBypass(reason = '') {
    const data = await apiFetch('/krs/request-kaprodi', {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
    notifyDataChanged();
    return data;
  },

  async requestKprsPermission(reason = '') {
    const data = await apiFetch('/krs/kprs-permission', {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
    notifyDataChanged();
    return data;
  },

  async getBimbinganSchedules() {
    return apiFetch('/mahasiswa/bimbingan');
  },

  async bookBimbingan(scheduleId, topik = '') {
    const data = await apiFetch(`/mahasiswa/bimbingan/${scheduleId}/book`, {
      method: 'POST',
      body: JSON.stringify({ topik }),
    });
    notifyDataChanged();
    return data;
  },

  async cancelBimbingan(scheduleId) {
    const data = await apiFetch(`/mahasiswa/bimbingan/${scheduleId}/book`, {
      method: 'DELETE',
    });
    notifyDataChanged();
    return data;
  },
};
