import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Form } from 'antd'
import AcademicFields, { InternshipAvailabilityField } from '../../components/AcademicFields'

const requiredLabels = (props) =>
  [...renderToStaticMarkup(<Form><AcademicFields {...props} /></Form>)
    .matchAll(/ant-form-item-required[^>]*title="([^"]*)"/g)].map((m) => m[1])

describe('AcademicFields required marks', () => {
  it('asks candidates for batch, 10th, 12th and CGPA', () => {
    expect(requiredLabels({})).toEqual([
      'Year of Graduation (Batch)', '10th Mark %', '12th Mark %', 'UG CGPA',
    ])
  })

  it('leaves them optional for an admin entering someone', () => {
    expect(requiredLabels({ requireCore: false })).toEqual([])
  })
})

describe('InternshipAvailabilityField', () => {
  it('is a text box with the word-limit comment, not a date picker', () => {
    const html = renderToStaticMarkup(<Form><InternshipAvailabilityField size="middle" /></Form>)

    expect(html).toContain('<textarea')
    expect(html).toContain('Type in under 100 words')
    expect(html).not.toContain('ant-picker')
  })
})
