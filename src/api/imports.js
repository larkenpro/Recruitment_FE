import api from './axios'
import { similarity } from '../utils/similarity'

export const getImportFields = () => api.get('/imports/fields')

export const parseWorkbook = (file) => {
  const form = new FormData()
  form.append('file', file)
  return api.post('/imports/parse', form)
}

export const validateImport = (data) => api.post('/imports/validate', data)
// All rows in one transaction on the server: every one is written or none is.
export const runImport = (data) => api.post('/imports/run', data)
export const downloadFailures = (data) =>
  api.post('/imports/failures/xlsx', data, { responseType: 'blob' })


/**
 * Every position title in the workbook, sorted. This is the ranking universe: titles a
 * candidate didn't list get appended to their preferences as least-preferred.
 */
export const distinctPositions = (rows, columnIndex) => {
  if (columnIndex == null || columnIndex < 0) return []
  const titles = new Map()
  rows.forEach((row) => {
    String(row.values[columnIndex] ?? '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .forEach((t) => { if (!titles.has(t.toLowerCase())) titles.set(t.toLowerCase(), t) })
  })
  return [...titles.values()].sort()
}

// Reasons name the field ("tenthMark is 101 …", "missing name"); position problems name the title.
export const isBadCell = (target, reason) =>
  new RegExp(`\\b${target}\\b`).test(reason) || (target === 'preferredPositions' && /position/i.test(reason))

// The backend matches titles on trim + lowercase only, so the panel does too.
export const titleKey = (title) => title.trim().toLowerCase()

/** Titles the sheet uses that no existing position has: one per case-insensitive spelling, first one kept. */
export const unmatchedPositions = (rows, columnIndex, positions) => {
  const known = new Set(positions.map((p) => titleKey(p.title)))
  const unmatched = new Map()
  distinctPositions(rows, columnIndex).forEach((t) => {
    if (!known.has(titleKey(t)) && !unmatched.has(titleKey(t))) unmatched.set(titleKey(t), t)
  })
  return [...unmatched.values()]
}

/** Existing positions, closest spelling to `title` first. */
export const closestPositions = (title, positions) =>
  positions
    .map((position) => ({ position, score: similarity(title, position.title) }))
    .sort((a, b) => b.score - a.score)

/** Rewrites `from` to `to` in every row's positions cell; a title then listed twice is kept once. Other rows stay the same objects. */
export const remapPosition = (rows, columnIndex, from, to) => rows.map((row) => {
  const titles = String(row.values[columnIndex] ?? '').split(',').map((t) => t.trim()).filter(Boolean)
  if (!titles.some((t) => titleKey(t) === titleKey(from))) return row
  const seen = new Set()
  const mapped = titles
    .map((t) => (titleKey(t) === titleKey(from) ? to : t))
    .filter((t) => !seen.has(titleKey(t)) && seen.add(titleKey(t)))
  const values = [...row.values]
  values[columnIndex] = mapped.join(', ')
  return { ...row, values }
})

/** Trims and lowercases one column. Returns the same array when nothing changes, so callers can tell. */
export const lowercaseColumn = (rows, columnIndex) => {
  if (columnIndex < 0) return rows
  let changed = false
  const out = rows.map((row) => {
    const value = row.values[columnIndex]
    const lowered = typeof value === 'string' ? value.trim().toLowerCase() : value
    if (lowered === value) return row
    changed = true
    const values = [...row.values]
    values[columnIndex] = lowered
    return { ...row, values }
  })
  return changed ? out : rows
}

const squash = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '')

// A title is applied without asking only when it is close to exactly one position: a typo, spacing or
// punctuation. One title inside another ("Senior Data Analyst" / "Data Analyst") differs in level or
// scope, so that is left for a person to decide.
const AUTO_SCORE = 0.85
const AUTO_MARGIN = 0.1

export const rowsUsing = (rows, columnIndex, title) =>
  rows.filter((r) => String(r.values[columnIndex] ?? '').split(',').some((t) => titleKey(t) === titleKey(title))).length

/** Cleans the positions cell: `;` and line breaks separate titles too, and a title listed twice is kept once. */
export const tidyPositions = (rows, columnIndex) => {
  if (columnIndex < 0) return rows
  return rows.map((row) => {
    const cell = row.values[columnIndex]
    if (typeof cell !== 'string') return row
    const seen = new Set()
    const titles = cell.split(/[,;\n]+/).map((t) => t.trim()).filter((t) => t && !seen.has(titleKey(t)) && seen.add(titleKey(t)))
    const tidy = titles.join(', ')
    if (tidy === cell) return row
    const values = [...row.values]
    values[columnIndex] = tidy
    return { ...row, values }
  })
}

/** Rewrites every unmatched title that is confidently one existing position; returns the rows and what changed. */
export const autoMatchPositions = (rows, columnIndex, positions) => {
  let out = rows
  const applied = []
  unmatchedPositions(rows, columnIndex, positions).forEach((title) => {
    const [best, next] = closestPositions(title, positions)
    if (!best || best.score < AUTO_SCORE || (next && best.score - next.score < AUTO_MARGIN)) return
    const a = squash(title)
    const b = squash(best.position.title)
    if (a !== b && (a.includes(b) || b.includes(a))) return
    applied.push({ from: title, to: best.position.title, rows: rowsUsing(out, columnIndex, title) })
    out = remapPosition(out, columnIndex, title, best.position.title)
  })
  return { rows: out, applied }
}

// Other ways sheets name each field, beside the field's own name. Matching ignores case and punctuation.
const ALIASES = {
  name: ['full name', 'student name', 'candidate name', 'name of the student', 'name of student'],
  email: ['email id', 'email address', 'personal email', 'mail id', 'mail'],
  phone: ['mobile', 'mobile number', 'mobile no', 'phone number', 'contact number', 'contact no', 'whatsapp number'],
  branch: ['department', 'dept', 'ug programme', 'ug program', 'specialization', 'stream', 'discipline'],
  rollNo: ['roll number', 'roll no', 'ret number', 'registration number', 'register number', 'reg no', 'university register number', 'admission number'],
  graduationYear: ['batch', 'year of graduation', 'year of passing', 'pass out year', 'passing year', 'passout year'],
  keamRank: ['keam', 'rank', 'entrance rank'],
  tenthMark: ['10th', '10th mark', '10th percentage', 'tenth', 'tenth mark', 'sslc'],
  twelfthMark: ['12th', '12th mark', '12th percentage', 'twelfth', 'twelfth mark', 'plus two', 'hsc'],
  diplomaMark: ['diploma', 'diploma mark', 'diploma percentage'],
  ugDegree: ['course', 'degree', 'ug degree', 'ug specialization', 'qualification'],
  ugCgpa: ['cgpa', 'ug cgpa', 'btech cgpa', 'current cgpa', 'overall cgpa'],
  pgDegree: ['pg degree', 'pg course', 'pg specialization'],
  pgCgpa: ['pg cgpa', 'mtech cgpa'],
  arrears: ['existing arrears', 'current backlogs', 'active backlogs', 'current arrears'],
  backlogs: ['total backlogs', 'history of arrears', 'history of backlogs'],
  githubLink: ['github', 'github profile', 'git hub link'],
  linkedinLink: ['linkedin', 'linkedin profile'],
  jobLocation: ['preferred location', 'interested locations', 'preferred job location', 'location preference'],
  leadershipPositions: ['leadership', 'positions held'],
  internshipAvailability: ['availability', 'internship duration'],
  preferredPositions: ['preferred role', 'preferred roles', 'interested positions', 'interested roles', 'applying for', 'applied for', 'role', 'position'],
  resumeLink: ['resume', 'cv link', 'cv', 'resume url'],
  scoreType: ['percentage or cgpa', 'cgpa or percentage'],
}

const MIN_GUESS = 0.8

// 1 for the same words; a header that starts with, or (for 5+ letters) contains, the name scores by how much of
// the header it is, so "Current Backlogs" beats "Backlogs" for "No.of Current Backlogs"; else bigram similarity.
const nameScore = (header, name) => {
  const h = squash(header)
  const a = squash(name)
  if (!h || !a) return 0
  if (h === a) return 1
  if (h.startsWith(a) || (a.length >= 5 && h.includes(a))) return 0.8 + (0.2 * a.length) / h.length
  return a.length >= 5 ? similarity(h, a) : 0
}

/** header -> field ('' when none is close). Each field goes to its best-scoring column, each column to one field. */
export const guessMapping = (headers, fields = Object.keys(ALIASES)) => {
  const pairs = []
  headers.forEach((header, index) => fields.forEach((field) => {
    const score = Math.max(...[field, ...(ALIASES[field] ?? [])].map((name) => nameScore(header, name)))
    if (score >= MIN_GUESS) pairs.push({ header, index, field, score })
  }))
  pairs.sort((x, y) => y.score - x.score)

  const mapping = Object.fromEntries(headers.map((h) => [h, '']))
  const taken = new Set()
  const used = new Set()
  pairs.forEach(({ header, index, field }) => {
    if (taken.has(index) || used.has(field)) return
    taken.add(index)
    used.add(field)
    if (!mapping[header]) mapping[header] = field
  })
  return mapping
}

export const NUMERIC_FIELDS = ['graduationYear', 'keamRank', 'tenthMark', 'twelfthMark', 'diplomaMark', 'ugCgpa', 'pgCgpa', 'arrears', 'backlogs']

/** Keeps only digits and the decimal point in the given columns ("95%" -> "95", "No Diploma" -> ""), plus a leading minus so a negative stays one for the range check. Same array back when nothing changes. */
const keepNumber = (text) => {
  const digits = text.replace(/[^0-9.]/g, '')
  return digits && text.trim().startsWith('-') ? `-${digits}` : digits
}

export const stripNonNumeric = (rows, columnIndexes) => {
  let changed = false
  const out = rows.map((row) => {
    let values = row.values
    columnIndexes.forEach((i) => {
      const value = values[i]
      const stripped = typeof value === 'string' ? keepNumber(value) : value
      if (stripped === value) return
      if (values === row.values) values = [...row.values]
      values[i] = stripped
    })
    if (values === row.values) return row
    changed = true
    return { ...row, values }
  })
  return changed ? out : rows
}
