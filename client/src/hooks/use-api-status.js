import { useEffect, useState } from 'react'
import api from '../services/api.js'

export function useApiStatus() {
  const [status, setStatus] = useState('checking')

  useEffect(() => {
    let active = true

    api.get('/health')
      .then(({ data }) => {
        if (active) setStatus(data.database === 'connected' ? 'online' : 'degraded')
      })
      .catch(() => {
        if (active) setStatus('offline')
      })

    return () => {
      active = false
    }
  }, [])

  return status
}
