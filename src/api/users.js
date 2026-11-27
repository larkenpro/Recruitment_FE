import api from './axios'

export const getUsers = () => api.get('/users')
export const createUser = (data) => api.post('/users', data)
export const updateUser = (id, data) => api.put(`/users/${id}`, data)
export const setUserEnabled = (id, enabled) => api.put(`/users/${id}/status?enabled=${enabled}`)
export const deleteUser = (id) => api.delete(`/users/${id}`)
export const resetUserPassword = (id, newPassword) => api.post(`/users/${id}/reset-password`, { newPassword })
export const clearAllData = () => api.delete('/admin/data')
export const clearAllCandidates = () => api.delete('/admin/candidates')
export const clearAllEvents = () => api.delete('/admin/events')
