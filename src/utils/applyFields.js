// The backend doesn't store which are required: the apply link carries them, so only the apply form checks.
export const OPTIONAL_APPLY_FIELDS = [
  { value: 'phone', label: 'Mobile Number' },
  { value: 'rollNo', label: 'Roll No' },
  { value: 'linkedinLink', label: 'LinkedIn' },
  { value: 'diplomaMark', label: 'Diploma Mark %' },
  { value: 'keamRank', label: 'KEAM Rank' },
  { value: 'ugDegree', label: 'UG Specialization' },
  { value: 'pgDegree', label: 'PG Degree' },
  { value: 'pgCgpa', label: 'PG CGPA' },
  { value: 'jobLocation', label: 'Preferred Job Location' },
  { value: 'githubLink', label: 'GitHub Link' },
  { value: 'leadershipPositions', label: 'Leadership Positions' },
  { value: 'internshipAvailability', label: 'Internship Availability' },
]

const PARAM = 'require'

export const linkRequiring = (url, fields) => {
  const u = new URL(url)
  if (fields.length) u.searchParams.set(PARAM, fields.join(','))
  else u.searchParams.delete(PARAM)
  return u.toString()
}

export const requiredFields = (search) => new Set(
  (new URLSearchParams(search).get(PARAM) ?? '').split(',')
    .filter((f) => OPTIONAL_APPLY_FIELDS.some((o) => o.value === f)),
)
