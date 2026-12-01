import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest, mockDelay } from '@/lib/api-client'
import { requireBusinessId, useCurrentBusiness, useCurrentBusinessId } from './business'
import { asRecord, at, isLive, listFrom, num, str } from './http'

export type CampaignChannel = 'SMS' | 'EMAIL'
export type CampaignAudience = {
  channel: CampaignChannel
  send_to_all: boolean
  customer_ids: string[]
  group_ids: string[]
  segment_ids: string[]
}
export type Campaign = {
  id: string
  name: string
  title: string
  channel: CampaignChannel
  message: string
  recipients: number
  status: string
  createdAt: string
}
export type CampaignGroup = { id: string; name: string; recipients: number; customerIds: string[] }
export type CustomerSegment = { id: string; name: string; recipients: number }
export type CampaignEstimate = {
  total: number
  reachable: number
  unreachable: number
  unitCost: string
  required: string
  balance: string
  remaining: string
  sufficient: boolean
}
export type CampaignCreditEntry = { id: string; type: string; title: string; channel: string; recipients: string; units: string; balance: string; createdAt: string }
export type CampaignCreditUsage = { rows: CampaignCreditEntry[]; total: number; pages: number; messagesSent: number | null; smsSent: number; emailSent: number; creditsUsed: string; balance: string }
export type CampaignSettings = { senderId: string }

const campaignRoot = 'campaign/'
const campaignKeys = {
  all: ['campaigns'] as const,
  list: (businessId: string | null) => ['campaigns', 'list', businessId] as const,
  groups: (businessId: string | null) => ['campaigns', 'groups', businessId] as const,
  segments: (businessId: string | null) => ['campaigns', 'segments', businessId] as const,
  business: (businessId: string | null) => ['campaigns', 'business', businessId] as const,
  usage: (businessId: string | null, page: number, channel: string, type: string) => ['campaigns', 'usage', businessId, page, channel, type] as const,
  estimate: (businessId: string | null, audience: CampaignAudience) => ['campaigns', 'estimate', businessId, audience.channel, audience.send_to_all, [...audience.customer_ids].sort().join(','), [...audience.group_ids].sort().join(','), [...audience.segment_ids].sort().join(',')] as const,
}

let mockCampaigns: Campaign[] = []
let mockGroups: CampaignGroup[] = []
let mockCredits = 500
let mockSenderId = ''

const campaignChannel = (value: unknown): CampaignChannel => str(value).toUpperCase() === 'EMAIL' ? 'EMAIL' : 'SMS'
const unwrap = (value: unknown) => {
  const record = asRecord(value)
  const first = record.data
  const second = asRecord(first).data
  return asRecord(second && typeof second === 'object' && !Array.isArray(second) ? second : first ?? value)
}

const mapCampaign = (value: unknown): Campaign => {
  const row = asRecord(value)
  return {
    id: str(row.id),
    name: str(row.name),
    title: str(row.title),
    channel: campaignChannel(row.channel),
    message: str(row.message),
    recipients: num(row.user_counts ?? row.user_count ?? row.recipients_count),
    status: str(row.status) || 'SENT',
    createdAt: str(row.created_at),
  }
}

const mapGroup = (value: unknown): CampaignGroup => {
  const row = asRecord(value)
  const customers = Array.isArray(row.customers) ? row.customers : Array.isArray(row.customer_ids) ? row.customer_ids : []
  return {
    id: str(row.id),
    name: str(row.name),
    recipients: num(row.user_counts ?? row.user_count ?? row.customer_count) || customers.length,
    customerIds: customers.map(customer => typeof customer === 'string' ? customer : str(asRecord(customer).id)).filter(Boolean),
  }
}

const mapSegment = (value: unknown): CustomerSegment => {
  const row = asRecord(value)
  return { id: str(row.id), name: str(row.name), recipients: num(row.customer_count ?? row.customer_counts) }
}

const mapEstimate = (value: unknown): CampaignEstimate => {
  const row = unwrap(value)
  return {
    total: num(row.total_unique_customers),
    reachable: num(row.reachable_recipients),
    unreachable: num(row.unreachable_count),
    unitCost: str(row.unit_cost),
    required: str(row.credits_required),
    balance: str(row.current_balance),
    remaining: str(row.balance_after),
    sufficient: row.sufficient_credit === true,
  }
}

export const useCampaignBusiness = () => {
  const business = useCurrentBusiness()
  const raw = business.data?.raw ?? {}
  return {
    name: business.data?.name ?? '',
    senderId: str(raw.sender_id) || mockSenderId,
    credits: isLive() ? num(raw.message_credit) : mockCredits,
    used: num(raw.message_credit_used),
    isLoading: business.isLoading,
    refetch: business.refetch,
  }
}

export const useCampaigns = () => {
  const { businessId } = useCurrentBusinessId()
  return useQuery({
    queryKey: campaignKeys.list(businessId),
    queryFn: async () => {
      if (!isLive()) return mockDelay([...mockCampaigns])
      return listFrom(await apiRequest<unknown>(`${campaignRoot}${businessId}/`), ['data.data', 'data', 'results', 'results.data']).map(mapCampaign)
    },
    enabled: !isLive() || Boolean(businessId),
    placeholderData: keepPreviousData,
  })
}

export const useCampaignGroups = () => {
  const { businessId } = useCurrentBusinessId()
  return useQuery({
    queryKey: campaignKeys.groups(businessId),
    queryFn: async () => {
      if (!isLive()) return mockDelay([...mockGroups])
      return listFrom(await apiRequest<unknown>(`${campaignRoot}group/${businessId}/`), ['data.data', 'data', 'results', 'results.data']).map(mapGroup)
    },
    enabled: !isLive() || Boolean(businessId),
    placeholderData: keepPreviousData,
  })
}

export const useCampaignSegments = () => {
  const { businessId } = useCurrentBusinessId()
  return useQuery({
    queryKey: campaignKeys.segments(businessId),
    queryFn: async () => {
      if (!isLive()) return mockDelay([])
      return listFrom(await apiRequest<unknown>(`customer/segment/${businessId}/`), ['data.data', 'data', 'results', 'results.data']).map(mapSegment)
    },
    enabled: !isLive() || Boolean(businessId),
    placeholderData: keepPreviousData,
  })
}

export const useCampaignEstimate = (audience: CampaignAudience) => {
  const { businessId } = useCurrentBusinessId()
  const hasAudience = audience.send_to_all || audience.customer_ids.length > 0 || audience.group_ids.length > 0 || audience.segment_ids.length > 0
  return useQuery({
    queryKey: campaignKeys.estimate(businessId, audience),
    queryFn: async () => {
      if (!isLive()) {
        const total = audience.send_to_all ? 20 : audience.customer_ids.length + audience.group_ids.length * 5 + audience.segment_ids.length * 8
        const reachable = total
        const unit = audience.channel === 'SMS' ? 1 : 0.3
        const required = total * unit
        return mockDelay({ total, reachable, unreachable: 0, unitCost: String(unit), required: String(required), balance: String(mockCredits), remaining: String(Math.max(0, mockCredits - required)), sufficient: mockCredits >= required })
      }
      return mapEstimate(await apiRequest<unknown>(`campaign/estimate/${businessId}/`, { method: 'POST', body: audience }))
    },
    enabled: (!isLive() || Boolean(businessId)) && hasAudience,
    staleTime: 15_000,
    retry: false,
  })
}

export const useCampaignCreditUsage = ({ page = 1, channel = '', type = '' }: { page?: number; channel?: string; type?: string } = {}) => {
  const { businessId } = useCurrentBusinessId()
  return useQuery({
    queryKey: campaignKeys.usage(businessId, page, channel, type),
    queryFn: async (): Promise<CampaignCreditUsage> => {
      if (!isLive()) return mockDelay({ rows: [], total: 0, pages: 1, messagesSent: 0, smsSent: 0, emailSent: 0, creditsUsed: '0', balance: String(mockCredits) })
      const params = new URLSearchParams({ page: String(page), limit: '20' })
      if (channel) params.set('channel', channel)
      if (type) params.set('usage_type', type)
      const response = await apiRequest<unknown>(`${campaignRoot}credit-usage/${businessId}/?${params}`)
      const payload = unwrap(response)
      const rows = listFrom(response, ['results', 'data.results', 'data.data', 'data']).map((value): CampaignCreditEntry => {
        const row = asRecord(value)
        return {
          id: str(row.id),
          type: str(row.usage_type_display) || str(row.usage_type),
          title: str(row.title),
          channel: str(row.channel_display) || str(row.channel) || '—',
          recipients: str(row.recipient) || `${num(row.recipients_count)} recipients`,
          units: str(row.units_used),
          balance: str(row.balance_after),
          createdAt: str(row.created_at),
        }
      })
      const stats = asRecord(payload.stats)
      const messages = at(payload, 'stats.total_messages_sent') ?? payload.total_messages_sent
      return {
        rows,
        total: num(payload.total) || rows.length,
        pages: Math.max(1, num(payload.pages) || 1),
        messagesSent: messages == null ? null : num(messages),
        smsSent: num(stats.sms_messages_sent),
        emailSent: num(stats.email_messages_sent),
        creditsUsed: str(stats.total_credits_used),
        balance: str(stats.current_balance),
      }
    },
    enabled: !isLive() || Boolean(businessId),
    placeholderData: keepPreviousData,
  })
}

const invalidateCampaigns = (queryClient: ReturnType<typeof useQueryClient>) => {
  void queryClient.invalidateQueries({ queryKey: campaignKeys.all })
  void queryClient.invalidateQueries({ queryKey: ['business'] })
}

export const useCreateCampaign = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ input }: { input: CampaignAudience & { name: string; title: string; message: string; preview_text?: string } }) => {
      if (!isLive()) {
        const recipients = input.send_to_all ? 20 : input.customer_ids.length + input.group_ids.length * 5 + input.segment_ids.length * 8
        const cost = recipients * (input.channel === 'SMS' ? 1 : 0.3)
        mockCredits = Math.max(0, mockCredits - cost)
        const campaign: Campaign = { id: `mock-campaign-${Date.now()}`, name: input.name, title: input.title, channel: input.channel, message: input.message, recipients, status: 'SENT', createdAt: new Date().toISOString() }
        mockCampaigns = [campaign, ...mockCampaigns]
        return mockDelay(campaign)
      }
      return apiRequest<unknown>(`${campaignRoot}${requireBusinessId()}/`, { method: 'POST', body: input })
    },
    onSuccess: () => invalidateCampaigns(queryClient),
  })
}

export const useCreateCampaignGroup = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ name, customerIds }: { name: string; customerIds: string[] }) => {
      if (!isLive()) {
        const group = { id: `mock-group-${Date.now()}`, name, recipients: customerIds.length, customerIds }
        mockGroups = [group, ...mockGroups]
        return mockDelay(group)
      }
      return apiRequest<unknown>(`${campaignRoot}group/${requireBusinessId()}/`, { method: 'POST', body: { name, customer_ids: customerIds } })
    },
    onSuccess: () => invalidateCampaigns(queryClient),
  })
}

export const useUpdateCampaignGroup = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, name, customerIds }: { id: string; name: string; customerIds: string[] }) => {
      if (!isLive()) {
        mockGroups = mockGroups.map(group => group.id === id ? { ...group, name, recipients: customerIds.length, customerIds } : group)
        return mockDelay(null)
      }
      return apiRequest<unknown>(`${campaignRoot}single_group/${id}/`, { method: 'PATCH', body: { name, customer_ids: customerIds } })
    },
    onSuccess: () => invalidateCampaigns(queryClient),
  })
}

export const useSetCampaignSenderId = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (senderId: string) => {
      if (!isLive()) {
        mockSenderId = senderId
        return mockDelay(null)
      }
      return apiRequest<unknown>(`${campaignRoot}sender_id/${requireBusinessId()}/`, { method: 'POST', body: { sender_id: senderId } })
    },
    onSuccess: () => invalidateCampaigns(queryClient),
  })
}

export const useFundCampaignCredits = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (amount: number) => {
      if (!isLive()) {
        mockCredits += amount
        return mockDelay({ payment_url: '' })
      }
      return apiRequest<unknown>(`${campaignRoot}fund/${requireBusinessId()}/`, { method: 'POST', body: { amount } })
    },
    onSuccess: () => invalidateCampaigns(queryClient),
  })
}

export const campaignPaymentUrl = (response: unknown) => str(at(response, 'data.payment_url')) || str(at(response, 'payment_url'))
