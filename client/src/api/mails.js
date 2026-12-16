import { request } from './client.js';

export const analyseMail = (body) => request('/mails/analyse', { method: 'POST', body });
export const listMails = (range) => request(range ? `/mails?${new URLSearchParams(range)}` : '/mails');
export const getInsights = () => request('/mails/insights');
export const getMail = (id) => request(`/mails/${id}`);
export const createMail = (body) => request('/mails', { method: 'POST', body });
export const updateMail = (id, body) => request(`/mails/${id}`, { method: 'PATCH', body });
export const markSeen = (id) => request(`/mails/${id}/seen`, { method: 'PUT' });
export const deleteMail = (id) => request(`/mails/${id}`, { method: 'DELETE' });
export const addItem = (id, text) => request(`/mails/${id}/checklist`, { method: 'POST', body: { text } });
export const setItemDone = (id, itemId, done) =>
  request(`/mails/${id}/checklist/${itemId}`, { method: 'PATCH', body: { done } });
