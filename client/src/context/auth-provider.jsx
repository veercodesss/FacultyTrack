import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthContext } from './auth-context.js'
import api from '../services/api.js'

function getErrorMessage(error) {
  return error.response?.data?.error?.message ?? 'Could not restore the signed-in session.'
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    api.get('/auth/me')
      .then(({ data }) => {
        if (active) setUser(data.user)
      })
      .catch((sessionError) => {
        if (!active) return
        setUser(null)
        if (sessionError.response?.status !== 401) {
          setError(getErrorMessage(sessionError))
        }
      })
      .finally(() => {
        if (active) setStatus('ready')
      })

    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (credentials) => {
    const { data } = await api.post('/auth/login', credentials)
    setUser(data.user)
    setError('')
    setStatus('ready')
    return data.user
  }, [])

  const updateProfile = useCallback(async (changes) => {
    const { data } = await api.patch('/auth/me', changes)
    setUser(data.user)
    return data.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } finally {
      setUser(null)
      setStatus('ready')
    }
  }, [])

  const value = useMemo(() => ({
    user,
    status,
    error,
    login,
    updateProfile,
    logout,
  }), [user, status, error, login, updateProfile, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider
