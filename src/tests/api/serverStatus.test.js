import axios from 'axios'
import { afterEach, describe, expect, it } from 'vitest'
import { isServerDown, markServerUp, watchServer } from '../../api/serverStatus'

const reply = (status) => (config) => {
  const response = { data: {}, status, statusText: '', headers: {}, config }
  return status < 400 ? Promise.resolve(response) : Promise.reject(Object.assign(new Error(`HTTP ${status}`), { isAxiosError: true, response }))
}
const noAnswer = () => Promise.reject(Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK' }))

const client = (adapter) => {
  const instance = axios.create({ adapter })
  watchServer(instance)
  return instance
}

describe('server status', () => {
  afterEach(markServerUp)

  it('marks the server down when a request gets no answer', async () => {
    await expect(client(noAnswer).get('/x')).rejects.toThrow('Network Error')

    expect(isServerDown()).toBe(true)
  })

  it('marks it down for a gateway error (502, 503, 504)', async () => {
    for (const status of [502, 503, 504]) {
      markServerUp()
      await expect(client(reply(status)).get('/x')).rejects.toThrow()
      expect(isServerDown()).toBe(true)
    }
  })

  it('does not treat the server\'s own errors as it being down', async () => {
    for (const status of [400, 401, 404, 409, 500]) {
      markServerUp()
      await expect(client(reply(status)).get('/x')).rejects.toThrow()
      expect(isServerDown()).toBe(false)
    }
  })

  it('marks it up again as soon as a request is answered', async () => {
    await expect(client(noAnswer).get('/x')).rejects.toThrow()
    expect(isServerDown()).toBe(true)

    await client(reply(200)).get('/x')

    expect(isServerDown()).toBe(false)
  })

  it('ignores a cancelled request', async () => {
    const cancelled = () => Promise.reject(new axios.CanceledError('cancelled'))

    await expect(client(cancelled).get('/x')).rejects.toThrow()

    expect(isServerDown()).toBe(false)
  })
})
