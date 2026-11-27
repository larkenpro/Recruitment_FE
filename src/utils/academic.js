const NUMBER_FIELDS = ['graduationYear', 'tenthMark', 'twelfthMark', 'diplomaMark', 'keamRank', 'ugCgpa', 'pgCgpa', 'arrears', 'backlogs']
const COUNT_FIELDS = ['arrears', 'backlogs']

// Form values -> API body. <Input type="number"> yields strings, and an empty backlog count means none.
export const academicPayload = (values) => ({
  ...values,
  ...Object.fromEntries(NUMBER_FIELDS.map((field) => {
    const raw = values[field]
    const empty = raw === undefined || raw === null || raw === ''
    return [field, empty ? (COUNT_FIELDS.includes(field) ? 0 : null) : Number(raw)]
  })),
  internshipAvailability: values.internshipAvailability?.trim() || null,
})

// API details -> form values.
export const academicFormValues = (details) => ({ ...details })
