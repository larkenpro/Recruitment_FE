import { describe, it, expect } from 'vitest'
import { academicPayload, academicFormValues } from '../../utils/academic'

describe('academicPayload', () => {
  it('turns number inputs (strings) into numbers, including the graduation year', () => {
    const payload = academicPayload({ graduationYear: '2026', ugCgpa: '8.5', tenthMark: '92', branch: 'CSE' })
    expect(payload).toMatchObject({ graduationYear: 2026, ugCgpa: 8.5, tenthMark: 92, branch: 'CSE' })
  })

  it('sends blank backlog counts as 0 and other blank numbers as null', () => {
    const payload = academicPayload({ graduationYear: '', arrears: '', backlogs: undefined, keamRank: null })
    expect(payload).toMatchObject({ graduationYear: null, arrears: 0, backlogs: 0, keamRank: null })
  })

  it('sends internship availability as trimmed text, or null when blank', () => {
    expect(academicPayload({ internshipAvailability: '  June to August 2026  ' }).internshipAvailability).toBe('June to August 2026')
    expect(academicPayload({ internshipAvailability: '   ' }).internshipAvailability).toBeNull()
    expect(academicPayload({}).internshipAvailability).toBeNull()
  })
})

describe('academicFormValues', () => {
  it('keeps the API fields, availability text included', () => {
    const values = academicFormValues({ graduationYear: 2025, internshipAvailability: 'June-2026 to August-2026' })
    expect(values).toMatchObject({ graduationYear: 2025, internshipAvailability: 'June-2026 to August-2026' })
  })
})
