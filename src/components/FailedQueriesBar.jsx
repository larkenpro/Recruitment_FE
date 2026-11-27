import { useSyncExternalStore } from 'react'
import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import { useServerDown } from '../api/serverStatus'
import RetryAlert from './RetryAlert'

// A query that failed (after its retries) and is on screen right now.
export const isFailedOnScreen = (query) => query.state.status === 'error' && query.getObserversCount() > 0

export const failedQueryNames = (cache) =>
  [...new Set(cache.findAll({ predicate: isFailedOnScreen }).map((q) => String(q.queryKey[0])))].sort()

// One bar for every page: whatever failed to load is named, with a button that fetches just those again.
export default function FailedQueriesBar() {
  const queryClient = useQueryClient()
  const cache = queryClient.getQueryCache()
  const failed = useSyncExternalStore(cache.subscribe.bind(cache), () => failedQueryNames(cache).join(', '))
  const serverDown = useServerDown()
  const fetching = useIsFetching() > 0

  // The server banner already says why; this is for a request that failed while the server answered.
  if (!failed || serverDown) return null
  return (
    <RetryAlert
      message={`Couldn't load: ${failed}`}
      loading={fetching}
      onRetry={() => queryClient.refetchQueries({ predicate: isFailedOnScreen })}
    />
  )
}
