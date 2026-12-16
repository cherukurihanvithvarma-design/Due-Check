import { request } from './client.js';

export const listFlagged = () => request('/flagged');
export const removeFlagged = (id) => request(`/flagged/${id}`, { method: 'DELETE' });
export const listScanLogs = () => request('/scan-logs');
export const getKeywords = () => request('/keywords');
export const saveKeywords = (body) => request('/keywords', { method: 'PUT', body });
