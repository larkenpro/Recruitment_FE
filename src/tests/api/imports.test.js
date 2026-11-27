import { describe, it, expect } from 'vitest'
import { distinctPositions, isBadCell, unmatchedPositions, closestPositions, remapPosition, lowercaseColumn, autoMatchPositions, tidyPositions, rowsUsing, guessMapping, stripNonNumeric } from '../../api/imports'

const row = (positions) => ({ sheet: 'SA+TBA', rowNum: 2, values: ['Asha', 'a@x.com', positions] })

describe('distinctPositions', () => {
  it('collects every title across rows, deduped, trimmed and sorted', () => {
    const rows = [
      row('Technical Business Analyst, Sourcing Analyst'),
      row('Sourcing Analyst'),
      row(' Quality Engineer ,Merchandising Coordinator'),
    ]

    expect(distinctPositions(rows, 2)).toEqual([
      'Merchandising Coordinator',
      'Quality Engineer',
      'Sourcing Analyst',
      'Technical Business Analyst',
    ])
  })

  it('lists a title once however it is capitalised, keeping the first spelling', () => {
    expect(distinctPositions([row('Quality Engineer'), row('quality engineer, QUALITY ENGINEER')], 2)).toEqual(['Quality Engineer'])
  })

  it('ignores blank cells and an unmapped positions column', () => {
    expect(distinctPositions([row(''), row('Sourcing Analyst')], 2)).toEqual(['Sourcing Analyst'])
    expect(distinctPositions([row('Sourcing Analyst')], -1)).toEqual([])
  })
})

describe('isBadCell', () => {
  it('marks the field a reason names', () => {
    expect(isBadCell('tenthMark', 'tenthMark is 101 but must be between 0 and 100')).toBe(true)
    expect(isBadCell('name', 'missing name; missing rollNo')).toBe(true)
    expect(isBadCell('rollNo', 'missing name; missing rollNo')).toBe(true)
  })

  it('leaves other fields alone, including ones that only share a prefix', () => {
    expect(isBadCell('email', 'missing name')).toBe(false)
    expect(isBadCell('ugCgpa', 'pgCgpa is 120 but must be a CGPA of 0-10')).toBe(false)
  })

  it('points position problems at the positions column', () => {
    expect(isBadCell('preferredPositions', "unknown position 'Data Analyst'")).toBe(true)
    expect(isBadCell('preferredPositions', "position 'X' is not part of this event")).toBe(true)
    expect(isBadCell('name', "unknown position 'Data Analyst'")).toBe(false)
  })
})

const positions = [{ title: 'Quality Engineer' }, { title: 'Sourcing Analyst' }, { title: 'Technical Business Analyst' }]

describe('unmatchedPositions', () => {
  it('lists titles no position has, ignoring case and padding, once per spelling', () => {
    const rows = [row('quality engineer, Quality Enginer'), row(' Quality Enginer ,Data Analyst'), row('QUALITY ENGINEER')]

    expect(unmatchedPositions(rows, 2, positions)).toEqual(['Data Analyst', 'Quality Enginer'])
  })

  it('is empty when everything matches', () => {
    expect(unmatchedPositions([row('Sourcing Analyst')], 2, positions)).toEqual([])
  })
})

describe('closestPositions', () => {
  it('puts the nearest spelling first', () => {
    expect(closestPositions('Quality Enginer', positions)[0].position.title).toBe('Quality Engineer')
    expect(closestPositions('Sourcing Analyts', positions)[0].position.title).toBe('Sourcing Analyst')
  })
})

describe('remapPosition', () => {
  it('rewrites the title in every row that lists it, keeping the rest of the list', () => {
    const rows = [row('Quality Enginer, Sourcing Analyst'), row('quality enginer'), row('Sourcing Analyst')]
    const out = remapPosition(rows, 2, 'Quality Enginer', 'Quality Engineer')

    expect(out.map((r) => r.values[2])).toEqual(['Quality Engineer, Sourcing Analyst', 'Quality Engineer', 'Sourcing Analyst'])
    expect(out[2]).toBe(rows[2])
  })

  it('keeps a title once when both spellings were listed', () => {
    const out = remapPosition([row('Quality Engineer, Quality Enginer')], 2, 'Quality Enginer', 'Quality Engineer')

    expect(out[0].values[2]).toBe('Quality Engineer')
  })
})

describe('lowercaseColumn', () => {
  const withEmail = (email) => ({ sheet: 'S', rowNum: 2, values: ['Asha', email] })

  it('lowercases and trims the column, leaving untouched rows as they were', () => {
    const rows = [withEmail(' Asha.K@Gmail.COM '), withEmail('b@x.com')]
    const out = lowercaseColumn(rows, 1)

    expect(out.map((r) => r.values[1])).toEqual(['asha.k@gmail.com', 'b@x.com'])
    expect(out[0].values[0]).toBe('Asha')
    expect(out[1]).toBe(rows[1])
    expect(rows[0].values[1]).toBe(' Asha.K@Gmail.COM ')
  })

  it('returns the same array when every value is already clean or the column is unmapped', () => {
    const rows = [withEmail('a@x.com')]

    expect(lowercaseColumn(rows, 1)).toBe(rows)
    expect(lowercaseColumn(rows, -1)).toBe(rows)
  })
})

describe('autoMatchPositions', () => {
  const match = (cells, known = positions) => autoMatchPositions(cells.map(row), 2, known)

  it('fixes typos, spacing and punctuation, keeping the rest of each list', () => {
    const { rows, applied } = match(['Quality Enginer, Sourcing Analyst', 'quality-engineer', 'Sourcing Analyts', 'Technical Business Analyst'])

    expect(rows.map((r) => r.values[2])).toEqual(['Quality Engineer, Sourcing Analyst', 'Quality Engineer', 'Sourcing Analyst', 'Technical Business Analyst'])
    expect(applied).toEqual([
      { from: 'Quality Enginer', to: 'Quality Engineer', rows: 1 },
      { from: 'Sourcing Analyts', to: 'Sourcing Analyst', rows: 1 },
      { from: 'quality-engineer', to: 'Quality Engineer', rows: 1 },
    ])
  })

  it('leaves titles that are unrelated, or that only contain a position, for a person', () => {
    const known = [...positions, { title: 'Data Analyst' }]
    const { rows, applied } = match(['Senior Data Analyst', 'Brand Manager', 'Engineer'], known)

    expect(applied).toEqual([])
    expect(rows.map((r) => r.values[2])).toEqual(['Senior Data Analyst', 'Brand Manager', 'Engineer'])
  })

  it('does not guess between two positions that are equally close', () => {
    const { applied } = match(['Software Enginer'], [{ title: 'Software Engineer' }, { title: 'Software Engineers' }])

    expect(applied).toEqual([])
  })

  it('changes nothing when every title already matches', () => {
    const rows = [row('Quality Engineer')]
    const result = autoMatchPositions(rows, 2, positions)

    expect(result.rows).toBe(rows)
    expect(result.applied).toEqual([])
  })
})

describe('tidyPositions', () => {
  it('splits on ; and line breaks too, trims, and keeps a repeated title once', () => {
    const rows = [row('Quality Engineer; Sourcing Analyst\nquality engineer , '), row('Sourcing Analyst')]
    const out = tidyPositions(rows, 2)

    expect(out[0].values[2]).toBe('Quality Engineer, Sourcing Analyst')
    expect(out[1]).toBe(rows[1])
  })

  it('returns untouched rows as the same objects, and ignores an unmapped column', () => {
    const rows = [row('Quality Engineer, Sourcing Analyst')]

    expect(tidyPositions(rows, 2)[0]).toBe(rows[0])
    expect(tidyPositions(rows, -1)).toBe(rows)
  })
})

describe('rowsUsing', () => {
  it('counts rows listing a title, ignoring case and padding', () => {
    expect(rowsUsing([row('Quality Engineer, X'), row(' quality engineer '), row('Y')], 2, 'QUALITY ENGINEER')).toBe(2)
  })
})

describe('guessMapping', () => {
  const FIELDS = ['name', 'email', 'phone', 'branch', 'rollNo', 'graduationYear', 'keamRank', 'tenthMark', 'twelfthMark', 'diplomaMark',
    'ugDegree', 'ugCgpa', 'pgDegree', 'pgCgpa', 'arrears', 'backlogs', 'githubLink', 'linkedinLink', 'jobLocation', 'leadershipPositions',
    'internshipAvailability', 'preferredPositions', 'resumeLink', 'scoreType']

  it('maps the headers of a real student sheet', () => {
    const headers = ['S.No', 'Roll No', 'Full Name', 'Mobile Number', 'Email', 'Course', 'Department', 'graduation year', 'KEAM Rank',
      '10th Mark %', '12th Mark %', 'Diploma Mark % (If Applicable)', 'CGPA (till latest completed Semester)', 'No.of Current Backlogs',
      'Internship Availability', 'Slot to list out leadership positions held or anything that the student wishes to call out.', 'Resume Link', 'Preferred Role']

    expect(guessMapping(headers, FIELDS)).toEqual({
      'S.No': '', 'Roll No': 'rollNo', 'Full Name': 'name', 'Mobile Number': 'phone', Email: 'email', Course: 'ugDegree', Department: 'branch',
      'graduation year': 'graduationYear', 'KEAM Rank': 'keamRank', '10th Mark %': 'tenthMark', '12th Mark %': 'twelfthMark',
      'Diploma Mark % (If Applicable)': 'diplomaMark', 'CGPA (till latest completed Semester)': 'ugCgpa', 'No.of Current Backlogs': 'arrears',
      'Internship Availability': 'internshipAvailability',
      'Slot to list out leadership positions held or anything that the student wishes to call out.': 'leadershipPositions',
      'Resume Link': 'resumeLink', 'Preferred Role': 'preferredPositions',
    })
  })

  it('maps other spellings and leaves unrelated columns alone', () => {
    const out = guessMapping(['Student Name', 'E-mail ID', 'Reg. No.', 'Year of Passing', 'GitHub Profile', 'Git Hub link ( if applicable)', 'Group', 'Remarks'], FIELDS)

    expect(out).toMatchObject({ 'Student Name': 'name', 'E-mail ID': 'email', 'Reg. No.': 'rollNo', 'Year of Passing': 'graduationYear', Group: '', Remarks: '' })
    expect(out['GitHub Profile']).not.toBe(out['Git Hub link ( if applicable)'])
  })

  it('gives each field to one column only, the closest one, and a plain name does not claim "Parent Name"', () => {
    const out = guessMapping(['Parent Name', 'Name', 'Interested positions 1', 'Interested positions 2'], FIELDS)

    expect(out).toMatchObject({ 'Parent Name': '', Name: 'name', 'Interested positions 1': 'preferredPositions', 'Interested positions 2': '' })
  })

  it('only offers the fields it is given', () => {
    expect(guessMapping(['Full Name', 'Email'], ['email'])).toEqual({ 'Full Name': '', Email: 'email' })
  })
})

describe('stripNonNumeric', () => {
  const numbers = (...values) => ({ sheet: 'S', rowNum: 2, values })

  it('keeps digits and the decimal point in the given columns only', () => {
    const rows = [numbers('Asha 1', '95%', ' 7.5 CGPA', 'No Diploma', '1,234')]
    const out = stripNonNumeric(rows, [1, 2, 3, 4])

    expect(out[0].values).toEqual(['Asha 1', '95', '7.5', '', '1234'])
    expect(rows[0].values[1]).toBe('95%')
  })

  it('keeps a leading minus so a negative still fails its range check', () => {
    expect(stripNonNumeric([numbers('a', '-2', ' -1.5 pts', '2-3', '-')], [1, 2, 3, 4])[0].values).toEqual(['a', '-2', '-1.5', '23', ''])
  })

  it('returns the same rows when nothing needs stripping or no column is numeric', () => {
    const rows = [numbers('Asha', '95', '7.5')]

    expect(stripNonNumeric(rows, [1, 2])).toBe(rows)
    expect(stripNonNumeric(rows, [])).toBe(rows)
  })

  it('leaves untouched rows as the same objects', () => {
    const rows = [numbers('a', '9%'), numbers('b', '8')]
    const out = stripNonNumeric(rows, [1])

    expect(out[0]).not.toBe(rows[0])
    expect(out[1]).toBe(rows[1])
  })
})
