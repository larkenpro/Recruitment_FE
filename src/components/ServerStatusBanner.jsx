import { useEffect, useState } from 'react'
import { Alert, Button, message } from 'antd'
import { useQueryClient } from '@tanstack/react-query'
import { markServerUp, serverIsUp, useServerDown } from '../api/serverStatus'

const POLL_MS = 5000

// While a request has found the server unreachable, checks its health every few seconds and, once it answers,
// clears itself and refetches what is on screen.
export default function ServerStatusBanner() {
  const down = useServerDown()
  const queryClient = useQueryClient()
  const [checking, setChecking] = useState(false)

  const check = async () => {
    setChecking(true)
    const up = await serverIsUp()
    setChecking(false)
    if (!up) return
    markServerUp()
    queryClient.invalidateQueries()
    message.success('The server is back')
  }

  useEffect(() => {
    if (!down) return undefined
    const timer = setInterval(check, POLL_MS)
    return () => clearInterval(timer)
  }, [down]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!down) return null
  return (
    <Alert
      banner
      type="error"
      showIcon
      style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1100 }}
      message="Can't reach the server. Retrying automatically…"
      description="Your page will refresh by itself once it's back. Anything you were saving did not go through."
      action={<Button size="small" loading={checking} onClick={check}>Retry now</Button>}
    />
  )
}
