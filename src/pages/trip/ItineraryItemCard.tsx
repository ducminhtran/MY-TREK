import { useState } from 'react'
import { ChevronRight, Clock, MapPin, Navigation, Pencil, Trash2 } from 'lucide-react'
import { altPlaceDirections } from './AltPlacesSection'
import { Badge, Button, buttonClass } from '../../components/ui'
import { CATEGORY_LABELS } from '../../lib/constants'
import { formatMoney } from '../../lib/format'
import { directionsUrl, formatTimeRange } from '../../lib/itinerary'
import type { AltPlace, ItineraryItem } from '../../types'

type Props = {
  item: ItineraryItem
  currency: string
  canEdit: boolean
  /** Địa điểm khác gắn làm dự phòng cho hoạt động này (quyết định 1a) */
  alternatives?: AltPlace[]
  onEdit: () => void
  onDelete: () => void
}

/** 1 hoạt động trong lịch trình */
export function ItineraryItemCard({ item, currency, canEdit, alternatives = [], onEdit, onDelete }: Props) {
  const time = formatTimeRange(item.start_time, item.end_time)
  const directions = directionsUrl(item)
  const [showAlt, setShowAlt] = useState(false)

  return (
    <div className="flex gap-3 rounded-lg border border-slate-200 bg-white p-3">
      <div className="w-14 shrink-0 text-sm font-semibold text-brand-800">
        {time ? (
          <span className="flex items-center gap-1"><Clock className="size-3.5 shrink-0" aria-hidden />{time.split(' – ')[0]}</span>
        ) : (
          <span className="text-xs font-normal text-slate-400">Chưa đặt giờ</span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-slate-900">{item.title}</p>
          <Badge>{CATEGORY_LABELS[item.category] ?? item.category}</Badge>
        </div>
        {time.includes('–') && <p className="text-xs text-slate-500">{time}</p>}
        {(item.location_name || item.address) && (
          <p className="mt-1 flex items-start gap-1 text-sm text-slate-600">
            <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>{[item.location_name, item.address].filter(Boolean).join(' · ')}</span>
          </p>
        )}
        {item.cost_estimate !== null && item.cost_estimate > 0 && (
          <p className="mt-1 text-sm text-slate-700">Dự kiến: {formatMoney(item.cost_estimate, currency)}</p>
        )}
        {item.note && <p className="mt-1 whitespace-pre-line text-sm text-slate-500">{item.note}</p>}

        {alternatives.length > 0 && (
          <div className="mt-2">
            <button type="button" onClick={() => setShowAlt((v) => !v)} aria-expanded={showAlt}
              className="flex min-h-9 items-center gap-1 text-sm font-medium text-slate-600 hover:text-brand-700">
              <ChevronRight className={`size-4 transition-transform ${showAlt ? 'rotate-90' : ''}`} aria-hidden />
              {alternatives.length} địa điểm dự phòng
            </button>
            {showAlt && (
              <ul className="mt-1 space-y-1 border-l-2 border-slate-200 pl-3">
                {alternatives.map((p) => {
                  const url = altPlaceDirections(p)
                  return (
                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="min-w-0">
                        <span className="font-medium text-slate-800">{p.name}</span>
                        {p.address && <span className="text-slate-500"> · {p.address}</span>}
                      </span>
                      {url && (
                        <a href={url} target="_blank" rel="noopener noreferrer"
                          className="inline-flex min-h-9 items-center gap-1 text-brand-700 hover:underline">
                          <Navigation className="size-3.5" aria-hidden />
                          Chỉ đường
                        </a>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}

        <div className="mt-2 flex flex-wrap gap-1">
          {directions && (
            <a href={directions} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary')}>
              <Navigation className="size-4" aria-hidden />
              Chỉ đường
            </a>
          )}
          {canEdit && (
            <>
              <Button variant="ghost" onClick={onEdit} aria-label={`Sửa ${item.title}`}>
                <Pencil className="size-4" aria-hidden />
              </Button>
              <Button variant="ghost" className="text-red-600" onClick={onDelete} aria-label={`Xóa ${item.title}`}>
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
