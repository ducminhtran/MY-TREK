import { useState } from 'react'
import { Link2, MapPin, MapPinned, Navigation, Pencil, Plus, Trash2 } from 'lucide-react'
import { ConfirmDialog } from '../../components/Modal'
import { useToast } from '../../components/Toast'
import { Badge, Button, buttonClass, ErrorAlert, ErrorState, Spinner } from '../../components/ui'
import { useAltPlaces, useDeleteAltPlace } from '../../hooks/altPlaces'
import { CATEGORY_LABELS } from '../../lib/constants'
import { toFriendlyError } from '../../lib/errors'
import { directionsUrl } from '../../lib/itinerary'
import type { AltPlace, ItineraryItem, Trip } from '../../types'
import { AltPlaceForm } from './AltPlaceForm'

type Props = {
  trip: Trip
  canEdit: boolean
  items: ItineraryItem[]
  dayLabelOf: (day: string) => string
}

/** Link Google Maps chỉ đường cho địa điểm khác (dùng chung quy tắc với lịch trình – ITI-04) */
export function altPlaceDirections(p: AltPlace): string | null {
  return directionsUrl({ lat: p.lat, lng: p.lng, location_name: p.name, address: p.address })
}

/** Quyết định 1a 2a: danh sách địa điểm khác (dự phòng) – không phải điểm chính, có lọc theo hạng mục */
export function AltPlacesSection({ trip, canEdit, items, dayLabelOf }: Props) {
  const toast = useToast()
  const places = useAltPlaces(trip.id)
  const remove = useDeleteAltPlace(trip.id)
  const [filter, setFilter] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<AltPlace | null>(null)
  const [deleting, setDeleting] = useState<AltPlace | null>(null)

  const itemById = new Map(items.map((i) => [i.id, i]))
  const list = places.data ?? []
  const categories = [...new Set(list.map((p) => p.category))]
  const shown = filter === 'all' ? list : list.filter((p) => p.category === filter)

  function openForm(p: AltPlace | null) {
    setEditing(p)
    setFormOpen(true)
  }

  return (
    <section aria-labelledby="alt-places-title" className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="alt-places-title" className="flex items-center gap-2 font-semibold text-slate-800">
            <MapPinned className="size-5 text-slate-500" aria-hidden />
            Địa điểm khác ({list.length})
          </h2>
          <p className="text-xs text-slate-500">Dự phòng khi điểm trong lịch trình đóng cửa / thay đổi – không phải điểm chính</p>
        </div>
        {canEdit && (
          <Button variant="secondary" onClick={() => openForm(null)}>
            <Plus className="size-4" aria-hidden />
            Thêm địa điểm
          </Button>
        )}
      </div>

      {places.isPending ? (
        <Spinner />
      ) : places.isError ? (
        <ErrorState error={toFriendlyError(places.error)} onRetry={() => void places.refetch()} />
      ) : list.length === 0 ? (
        <p className="text-sm text-slate-500">Chưa có địa điểm khác. Thêm sẵn vài điểm dự phòng để không bị động khi cần đổi kế hoạch.</p>
      ) : (
        <>
          {categories.length > 1 && (
            <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
              {['all', ...categories].map((c) => (
                <button key={c} type="button" onClick={() => setFilter(c)}
                  className={`min-h-9 shrink-0 rounded-full border px-3 text-sm ${filter === c ? 'border-slate-700 bg-slate-700 text-white' : 'border-slate-300 bg-white text-slate-700'}`}>
                  {c === 'all' ? 'Tất cả' : CATEGORY_LABELS[c] ?? c}
                </button>
              ))}
            </div>
          )}
          <ul className="space-y-2">
            {shown.map((p) => {
              const linked = p.itinerary_item_id ? itemById.get(p.itinerary_item_id) : undefined
              const url = altPlaceDirections(p)
              return (
                <li key={p.id} className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-slate-900">{p.name}</p>
                    <Badge>{CATEGORY_LABELS[p.category] ?? p.category}</Badge>
                  </div>
                  {linked && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-brand-700">
                      <Link2 className="size-3.5 shrink-0" aria-hidden />
                      Dự phòng cho: {linked.title} · {dayLabelOf(linked.day_date)}
                    </p>
                  )}
                  {p.address && (
                    <p className="mt-1 flex items-start gap-1 text-sm text-slate-600">
                      <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                      {p.address}
                    </p>
                  )}
                  {p.note && <p className="mt-1 whitespace-pre-line text-sm text-slate-500">{p.note}</p>}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {url && (
                      <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary')}>
                        <Navigation className="size-4" aria-hidden />
                        Chỉ đường
                      </a>
                    )}
                    {canEdit && (
                      <>
                        <Button variant="ghost" onClick={() => openForm(p)} aria-label={`Sửa ${p.name}`}>
                          <Pencil className="size-4" aria-hidden />
                        </Button>
                        <Button variant="ghost" className="text-red-600" onClick={() => { remove.reset(); setDeleting(p) }} aria-label={`Xóa ${p.name}`}>
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}

      <AltPlaceForm trip={trip} items={items} dayLabelOf={dayLabelOf} open={formOpen} place={editing} onClose={() => setFormOpen(false)} />

      <ConfirmDialog
        open={deleting !== null}
        title="Xóa địa điểm"
        message={
          <>
            <p>Xóa địa điểm <strong>{deleting?.name}</strong>?</p>
            {remove.error && <div className="mt-3"><ErrorAlert error={toFriendlyError(remove.error)} /></div>}
          </>
        }
        confirmLabel="Xóa"
        danger
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: () => { toast('Đã xóa địa điểm'); setDeleting(null) } })}
        onClose={() => setDeleting(null)}
      />
    </section>
  )
}
