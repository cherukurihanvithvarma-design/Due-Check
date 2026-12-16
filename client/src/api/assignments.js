import { request } from './client.js';

export const listAssignments = (params) => request(`/assignments?${new URLSearchParams(params)}`);
export const getAssignment = (id) => request(`/assignments/${id}`);
export const createAssignment = (body) => request('/assignments', { method: 'POST', body });
export const updateAssignment = (id, body) => request(`/assignments/${id}`, { method: 'PATCH', body });
export const deleteAssignment = (id) => request(`/assignments/${id}`, { method: 'DELETE' });
export const parseEmail = (body) => request('/assignments/parse', { method: 'POST', body });
export const addItem = (id, text) => request(`/assignments/${id}/checklist`, { method: 'POST', body: { text } });
export const setItemDone = (id, itemId, done) =>
  request(`/assignments/${id}/checklist/${itemId}`, { method: 'PATCH', body: { done } });
