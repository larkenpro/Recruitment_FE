import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { failedQueryNames, isFailedOnScreen } from '../../components/FailedQueriesBar'

const watch = async (client, key, queryFn) => {
  const observer = new QueryObserver(client, { queryKey: [key], queryFn, retry: false })
  const unsubscribe = observer.subscribe(() => {})
  await new Promise((resolve) => setTimeout(resolve, 20))
  return unsubscribe
}

describe('failedQueryNames', () => {
  it('names the queries on screen that failed, once each and sorted, and leaves the good ones out', async () => {
    const client = new QueryClient()
    const stops = [
      await watch(client, 'events', () => Promise.reject(new Error('down'))),
      await watch(client, 'colleges', () => Promise.reject(new Error('down'))),
      await watch(client, 'positions', () => Promise.resolve([])),
    ]

    expect(failedQueryNames(client.getQueryCache())).toEqual(['colleges', 'events'])
    stops.forEach((stop) => stop())
  })

  it('ignores a failed query nothing on screen is using any more', async () => {
    const client = new QueryClient()
    const stop = await watch(client, 'events', () => Promise.reject(new Error('down')))
    stop()

    expect(failedQueryNames(client.getQueryCache())).toEqual([])
  })

  it('stops listing a query once a retry succeeds', async () => {
    const client = new QueryClient()
    let fail = true
    const stop = await watch(client, 'events', () => (fail ? Promise.reject(new Error('down')) : Promise.resolve([])))
    expect(failedQueryNames(client.getQueryCache())).toEqual(['events'])

    fail = false
    await client.refetchQueries({ predicate: isFailedOnScreen })

    expect(failedQueryNames(client.getQueryCache())).toEqual([])
    stop()
  })
})
