/** The parts of a query this reads (a useQuery result, or one of a useQueries list). */
type QueryState = { isLoading: boolean; isFetching: boolean; isPlaceholderData: boolean }

/**
 * Whether a list should show its skeleton: the first load, or a changed filter, date range, search or page whose
 * result is still on its way. Lists keep the previous result meanwhile (keepPreviousData), so without this nothing
 * moves after picking dates, and an empty list goes on saying "Nothing found" while it is in fact loading.
 * False for a background refresh of the same list, and while a search is too short to send.
 */
export const isReloading = (query: QueryState) => query.isLoading || (query.isPlaceholderData && query.isFetching)
