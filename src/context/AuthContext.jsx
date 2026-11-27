import { createContext, useContext, useEffect, useState } from 'react'
import { getMe } from '../api/auth'

const AuthContext = createContext(null)

const RETRY_MS = 5000

export function AuthProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem('token'))
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(!!token)

  useEffect(() => {
    if (!token) {
      setAuthLoading(false)
      return undefined
    }
    let stopped = false
    let timer
    const load = () => getMe()
      .then((res) => {
        if (stopped) return
        setUser(res.data.data)
        setAuthLoading(false)
      })
      .catch((err) => {
        if (stopped) return
        // The server being down or failing is not a bad login: keep the session and ask again in a moment.
        if (!err.response || err.response.status >= 500) {
          timer = setTimeout(load, RETRY_MS)
          return
        }
        localStorage.removeItem('token')
        setToken(null)
        setUser(null)
        setAuthLoading(false)
      })
    load()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [token])

  const loginUser = (data) => {
    localStorage.setItem('token', data.token)
    setToken(data.token)
    setUser({ username: data.username, email: data.email, pages: data.pages, canClearData: data.canClearData, canUseTestTools: data.canUseTestTools })
  }

  const logout = () => {
    localStorage.removeItem('token')
    setToken(null)
    setUser(null)
  }

  const hasPage = (key) => !!user?.pages?.includes(key)

  return (
    <AuthContext.Provider value={{ token, user, authLoading, loginUser, logout, hasPage }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
