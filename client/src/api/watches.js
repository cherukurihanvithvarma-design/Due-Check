import { request } from './client.js';

export const listWatches = () => request('/watches');
export const createWatch = (sentence) => request('/watches', { method: 'POST', body: { sentence } });
export const deleteWatch = (id) => request(`/watches/${id}`, { method: 'DELETE' });
