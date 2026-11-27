import { useSyncExternalStore } from 'react'
import axios from 'axios'

let down = false
const listeners = new Set()

const set = (value) => {
  if (down === value) return
  down = value
  listeners.forEach((notify) => notify())
}

export const isServerDown = () => down
export const markServerUp = () => set(false)
export const useServerDown = () => useSyncExternalStore((notify) => {
  listeners.add(notify)
  return () => listeners.delete(notify)
}, isServerDown)

// No answer at all (network error, server off) or a gateway saying the backend is gone.
const unreachable = (err) => !err.response || [502, 503, 504].includes(err.response.status)

/** A failed request that got no answer marks the server down; any answer marks it up. Add before other response interceptors. */
export const watchServer = (instance) => instance.interceptors.response.use(
  (res) => {
    set(false)
    return res
  },
  (err) => {
    if (!axios.isCancel(err)) set(unreachable(err))
    return Promise.reject(err)
  },
)

watchServer(axios)

export const serverIsUp = () => axios.get(`${import.meta.env.VITE_PUBLIC_API_URL}/actuator/health`, { timeout: 4000 }).then(() => true, () => false)
