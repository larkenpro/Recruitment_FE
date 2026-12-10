// Optional fields the apply form can leave out. Shown ones stay optional. The backend doesn't store
// the choice: the apply link carries it, so only the apply form reads it.
export const OPTIONAL_APPLY_FIELDS = [
  { value: 'phone', label: 'Mobile Number' },
  { value: 'rollNo', label: 'Roll No' },
  { value: 'linkedinLink', label: 'LinkedIn' },
  { value: 'diplomaMark', label: 'Diploma Mark %' },
  { value: 'keamRank', label: 'Entrance Ranking' },
  { value: 'ugDegree', label: 'UG Specialization' },
  { value: 'pgDegree', label: 'PG Degree' },
  { value: 'pgCgpa', label: 'PG CGPA' },
  { value: 'jobLocation', label: 'Preferred Job Location' },
  { value: 'githubLink', label: 'GitHub Link' },
  { value: 'leadershipPositions', label: 'Leadership Positions' },
  { value: 'internshipAvailability', label: 'Internship Availability' },
]

const ALL = OPTIONAL_APPLY_FIELDS.map((f) => f.value)
const PARAM = 'fields'

export const linkShowing = (url, fields) => {
  const u = new URL(url)
  if (ALL.every((f) => fields.includes(f))) u.searchParams.delete(PARAM)
  else u.searchParams.set(PARAM, fields.join(','))
  return u.toString()
}

// No parameter shows every field, as links made before the choice existed did.
export const shownFields = (search) => {
  const value = new URLSearchParams(search).get(PARAM)
  return new Set(value === null ? ALL : value.split(',').filter((f) => ALL.includes(f)))
}
