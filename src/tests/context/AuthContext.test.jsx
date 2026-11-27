// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider, useAuth } from '../../context/AuthContext'
import { getMe } from '../../api/auth'

vi.mock('../../api/auth', () => ({ getMe: vi.fn() }))

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const serverTrouble = (status) => Object.assign(new Error('failed'), status ? { response: { status } } : {})

describe('AuthProvider start-up', () => {
  let auth
  let root

  const Probe = () => {
    auth = useAuth()
    return null
  }
  const start = () => act(async () => root.render(createElement(AuthProvider, null, createElement(Probe))))
  const wait = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    localStorage.setItem('token', 'abc')
    getMe.mockReset()
    root = createRoot(document.createElement('div'))
  })

  afterEach(() => {
    act(() => root.unmount())
    vi.useRealTimers()
  })

  it('loads the signed-in user', async () => {
    getMe.mockResolvedValue({ data: { data: { username: 'admin', pages: ['EVENTS'] } } })
    await start()

    expect(auth.user.username).toBe('admin')
    expect(auth.authLoading).toBe(false)
  })

  it('ends the session when the server rejects the token', async () => {
    getMe.mockRejectedValue(serverTrouble(401))
    await start()

    expect(localStorage.getItem('token')).toBeNull()
    expect(auth.token).toBeNull()
    expect(auth.authLoading).toBe(false)
  })

  it('keeps the session while the server is unreachable or failing, and signs in once it answers', async () => {
    getMe.mockRejectedValueOnce(serverTrouble()).mockRejectedValueOnce(serverTrouble(503))
      .mockResolvedValue({ data: { data: { username: 'admin', pages: ['EVENTS'] } } })
    await start()

    expect(localStorage.getItem('token')).toBe('abc')
    expect(auth.user).toBeNull()
    expect(auth.authLoading).toBe(true)

    await wait(5000)
    expect(localStorage.getItem('token')).toBe('abc')
    expect(auth.authLoading).toBe(true)

    await wait(5000)
    expect(auth.user.username).toBe('admin')
    expect(auth.authLoading).toBe(false)
    expect(getMe).toHaveBeenCalledTimes(3)
  })

  it('stops asking once it is unmounted', async () => {
    getMe.mockRejectedValue(serverTrouble())
    await start()
    act(() => root.unmount())
    await wait(20000)

    expect(getMe).toHaveBeenCalledTimes(1)
    root = createRoot(document.createElement('div'))
  })
})
