import api from './axios'

export const getEvents = () => api.get('/events')
export const getEvent = (id) => api.get(`/events/${id}`)
export const createEvent = (data) => api.post('/events', data)
export const updateEventStatus = (id, status) => api.put(`/events/${id}/status?status=${status}`)
export const updateEventMode = (id, mode) => api.put(`/events/${id}/mode`, null, { params: { mode } })
// { minTenth, minTwelfth, minCgpa, maxActiveBacklogs, maxTotalBacklogs, batch, allowedBranches, weightTenth, weightTwelfth, weightCgpa }; null = off
export const updateEventScreening = (id, screening) => api.put(`/events/${id}/screening`, screening)
// expiresOn: 'YYYY-MM-DD', the last day the link accepts applications; omit for 30 days.
export const generateLink = (eventId, expiresOn) => api.post(`/links/generate`, { eventId, expiresOn })
// The event's round graph: { pairs: [{ key, positionId, typeId, positionTitle, typeName }], rounds: [{ id, key, name, roundType, x, y, order }], edges: [{ from, to }] }, where `from` may be a pair key.
export const getRoundGraph = (eventId) => api.get(`/events/${eventId}/round-graph`)
// Replaces the whole graph; new rounds carry a temporary `key` that edges refer to.
export const saveRoundGraph = (eventId, graph) => api.put(`/events/${eventId}/round-graph`, graph)
// Round graphs saved by name, shared by everyone: [{ id, name, graph: { rounds, edges } }]. Fit one to an event with fitTemplate.
export const getRoundGraphTemplates = () => api.get('/round-graph-templates')
export const createRoundGraphTemplate = (name, graph) => api.post('/round-graph-templates', { name, graph })
export const deleteRoundGraphTemplate = (id) => api.delete(`/round-graph-templates/${id}`)
// Renames the template and replaces its rounds and arrows.
export const updateRoundGraphTemplate = (id, name, graph) => api.put(`/round-graph-templates/${id}`, { name, graph })
// Per candidate: { candidateId, outcome, rounds: { [roundId]: 'NOT_APPLICABLE' | 'LOCKED' | 'OPEN' | 'PASS' | 'FAIL' | 'ON_HOLD' },
// tracks: { [splitRoundId]: { track, options, picked } } } — pair keys; options best preference first.
export const getRoundProgress = (eventId) => api.get(`/events/${eventId}/round-progress`)
export const getCandidatesByEvent = (eventId) => api.get(`/events/${eventId}/candidates`)
export const addEventApplication = (eventId, data) => api.post(`/events/${eventId}/applications`, data)
// Testing tool: needs a role that can use testing tools (the "Testing" role); 403 otherwise.
export const addDummyCandidates = (eventId) => api.post(`/events/${eventId}/dummy-candidates`)
export const updateEventApplication =(eventId, candidateId, data) => api.put(`/events/${eventId}/applications/${candidateId}`, data)
export const getEventPositions = (eventId) => api.get(`/events/${eventId}/positions`)
// positions: [{ positionId, typeIds }] — every position needs at least one type
export const addEventPositions = (eventId, positions) => api.post(`/events/${eventId}/positions`, positions)
// deleteCandidates: also delete the candidates whose only event this was.
export const deleteEvent = (id, deleteCandidates = false) => api.delete(`/events/${id}`, { params: { deleteCandidates } })
export const removeEventPosition = (eventId, positionId) => api.delete(`/events/${eventId}/positions/${positionId}`)
export const setEventPositionTypes = (eventId, positionId, typeIds) => api.put(`/events/${eventId}/positions/${positionId}/types`, typeIds)
export const getEventStageSummary = (eventId, stageName = 'Resume') =>
  api.get(`/events/${eventId}/candidates/stage-summary?stageName=${encodeURIComponent(stageName)}`)
export const getEventRoundResults = (eventId) => api.get(`/events/${eventId}/round-results`)
// The Offer table's rows (candidate ids, in table order) as the team's offer-status .xlsx.
// The candidates at the pipeline's selected stage (best fit first) as the team's student sheet .xlsx.
export const exportStudentSheet = (eventId, candidateIds, stage) =>
  api.post(`/events/${eventId}/student-sheet/xlsx`, { candidateIds, stage }, { responseType: 'blob' })
// Fail everyone pending (Open or On hold) in a round; reject everyone still pending across the event.
export const rejectPendingInRound = (eventId, roundId) => api.post(`/events/${eventId}/rounds/${roundId}/reject-pending`)
export const rejectPendingInEvent = (eventId) => api.post(`/events/${eventId}/reject-pending`)
// The same decision ('PASS' | 'FAIL' | 'ON_HOLD') for everyone ticked in a round; scores and comments stay.
export const setRoundDecisions = (eventId, roundId, candidateIds, result) =>
  api.post(`/events/${eventId}/rounds/${roundId}/decisions`, { candidateIds, result })
// The same grade ('EXCELLENT' | 'VERY_GOOD' | 'GOOD' | 'NOT_BAD' | 'OUT') for everyone ticked in a round; Out fails them, any other grade passes them.
export const setRoundGrades = (eventId, roundId, candidateIds, grade) =>
  api.post(`/events/${eventId}/rounds/${roundId}/grades`, { candidateIds, grade })
export const exportOfferStatus = (eventId, candidateIds) =>
  api.post(`/events/${eventId}/offer-status/xlsx`, { candidateIds }, { responseType: 'blob' })
// Groups belong to one Group Discussion round of the event.
const G = (eventId, roundId, path = '') => `/events/${eventId}/rounds/${roundId}/groups${path}`
export const getGroups = (eventId, roundId) => api.get(G(eventId, roundId))
// { strategy, count } — or { strategy, maxSize } for SAME_PREFERENCES / SAME_BRANCH; see GROUP_STRATEGIES
export const generateGroups = (eventId, roundId, request) => api.post(G(eventId, roundId), request)
export const updateGroup = (eventId, roundId, groupId, data) => api.put(G(eventId, roundId, `/${groupId}`), data)
export const moveGroupMember = (eventId, roundId, groupId, candidateId) => api.put(G(eventId, roundId, `/${groupId}/members/${candidateId}`))
export const deleteAllGroups = (eventId, roundId) => api.delete(G(eventId, roundId))
// { interviewer, groupId? } — everyone who reached a Group Discussion / Interview round, or one of its groups.
export const setRoundInterviewer = (eventId, roundId, body) => api.put(`/events/${eventId}/rounds/${roundId}/interviewer`, body)
