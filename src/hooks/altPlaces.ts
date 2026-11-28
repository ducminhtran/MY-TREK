import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { queryKeys } from './queries'
import type { AltPlace, AltPlaceInput } from '../types'

const COLUMNS = 'id, trip_id, itinerary_item_id, name, category, address, lat, lng, note, created_at'

const numOrNull = (v: unknown) => (v === null || v === undefined ? null : Number(v))

/** Địa điểm khác của chuyến đi, cũ trước */
export function useAltPlaces(tripId: string) {
  return useQuery({
    queryKey: queryKeys.tripAltPlaces(tripId),
    queryFn: async (): Promise<AltPlace[]> => {
      const { data, error } = await supabase
        .from('alt_places').select(COLUMNS).eq('trip_id', tripId).order('sort_order').order('created_at')
      if (error) throw error
      return (data as unknown as AltPlace[]).map((p) => ({ ...p, lat: numOrNull(p.lat), lng: numOrNull(p.lng) }))
    },
  })
}

/** Thêm (không có id) hoặc sửa (có id) */
export function useSaveAltPlace(tripId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: AltPlaceInput }) => {
      const { error } = id
        ? await supabase.from('alt_places').update(input).eq('id', id)
        : await supabase.from('alt_places').insert({ ...input, trip_id: tripId })
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.tripAltPlaces(tripId) }),
  })
}

export function useDeleteAltPlace(tripId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('alt_places').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.tripAltPlaces(tripId) }),
  })
}
