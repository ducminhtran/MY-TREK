import { useEffect, useState, type FormEvent } from 'react'
import { Modal } from '../../components/Modal'
import { useToast } from '../../components/Toast'
import { Button, ErrorAlert, Field, Input, SELECT_CLASS, TEXTAREA_CLASS } from '../../components/ui'
import { useSaveAltPlace } from '../../hooks/altPlaces'
import { CATEGORY_LABELS } from '../../lib/constants'
import { toFriendlyError } from '../../lib/errors'
import { compareItems, parseCoordinate } from '../../lib/itinerary'
import type { AltPlace, AltPlaceInput, ItineraryCategory, ItineraryItem, Trip } from '../../types'
import { GeocodePicker } from './GeocodePicker'

type Props = {
  trip: Trip
  /** Hoạt động lịch trình để chọn "dự phòng cho" */
  items: ItineraryItem[]
  /** Nhãn ngày của hoạt động, VD "Ngày 2" */
  dayLabelOf: (day: string) => string
  open: boolean
  place: AltPlace | null
  onClose: () => void
}

type Errors = Partial<Record<'name' | 'coords', string>>
const FORM_ID = 'alt-place-form'

/** Thêm / sửa địa điểm khác (dự phòng) */
export function AltPlaceForm({ trip, items, dayLabelOf, open, place, onClose }: Props) {
  const toast = useToast()
  const save = useSaveAltPlace(trip.id)

  const [name, setName] = useState('')
  const [category, setCategory] = useState<ItineraryCategory>('tham_quan')
  const [address, setAddress] = useState('')
  const [lat, setLat] = useState('')
  const [lng, setLng] = useState('')
  const [itemId, setItemId] = useState('')
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<Errors>({})

  useEffect(() => {
    if (!open) return
    setName(place?.name ?? '')
    setCategory(place?.category ?? 'tham_quan')
    setAddress(place?.address ?? '')
    setLat(place?.lat != null ? String(place.lat) : '')
    setLng(place?.lng != null ? String(place.lng) : '')
    setItemId(place?.itinerary_item_id ?? '')
    setNote(place?.note ?? '')
    setErrors({})
    save.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ nạp lại khi mở form
  }, [open, place])

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const found: Errors = {}
    if (!name.trim()) found.name = 'Vui lòng nhập tên địa điểm'
    const latNum = parseCoordinate(lat)
    const lngNum = parseCoordinate(lng)
    if ((latNum === null) !== (lngNum === null)) found.coords = 'Cần nhập đủ cả vĩ độ và kinh độ'
    else if (latNum !== null && (Number.isNaN(latNum) || latNum < -90 || latNum > 90)) found.coords = 'Vĩ độ phải từ -90 đến 90'
    else if (lngNum !== null && (Number.isNaN(lngNum) || lngNum < -180 || lngNum > 180)) found.coords = 'Kinh độ phải từ -180 đến 180'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    const input: AltPlaceInput = {
      name: name.trim(),
      category,
      address: address.trim() || null,
      lat: latNum,
      lng: lngNum,
      itinerary_item_id: itemId || null,
      note: note.trim() || null,
    }
    save.mutate({ id: place?.id, input }, {
      onSuccess: () => {
        toast(place ? 'Đã lưu địa điểm' : 'Đã thêm địa điểm')
        onClose()
      },
    })
  }

  const sortedItems = [...items].sort(compareItems)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={place ? 'Sửa địa điểm khác' : 'Thêm địa điểm khác'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Hủy</Button>
          <Button type="submit" form={FORM_ID} loading={save.isPending}>Lưu</Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} className="space-y-4" noValidate>
        {save.error && <ErrorAlert error={toFriendlyError(save.error)} />}

        <Field label="Tên địa điểm" htmlFor="alt-name" required error={errors.name}>
          <Input id="alt-name" maxLength={200} placeholder="VD: Thiền viện Trúc Lâm" aria-invalid={!!errors.name}
            value={name} onChange={(e) => setName(e.target.value)} />
        </Field>

        <Field label="Hạng mục" htmlFor="alt-category">
          <select id="alt-category" className={SELECT_CLASS} value={category}
            onChange={(e) => setCategory(e.target.value as ItineraryCategory)}>
            {Object.entries(CATEGORY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>

        <Field label="Dự phòng cho hoạt động" htmlFor="alt-item" hint="Tùy chọn – để trống nếu là địa điểm chung">
          <select id="alt-item" className={SELECT_CLASS} value={itemId} onChange={(e) => setItemId(e.target.value)}>
            <option value="">Không gắn (danh sách chung)</option>
            {sortedItems.map((i) => <option key={i.id} value={i.id}>{dayLabelOf(i.day_date)} · {i.title}</option>)}
          </select>
        </Field>

        <Field label="Địa chỉ" htmlFor="alt-address">
          <Input id="alt-address" maxLength={500} value={address} onChange={(e) => setAddress(e.target.value)} />
        </Field>

        <GeocodePicker
          query={[name, address].filter((s) => s.trim()).join(', ')}
          onPick={(r) => {
            setLat(String(r.lat))
            setLng(String(r.lng))
            if (!address.trim()) setAddress(r.name.slice(0, 500))
          }}
        />

        <div className="grid grid-cols-2 gap-3">
          <Field label="Vĩ độ" htmlFor="alt-lat" error={errors.coords}>
            <Input id="alt-lat" inputMode="decimal" placeholder="11.9404" aria-invalid={!!errors.coords}
              value={lat} onChange={(e) => setLat(e.target.value)} />
          </Field>
          <Field label="Kinh độ" htmlFor="alt-lng">
            <Input id="alt-lng" inputMode="decimal" placeholder="108.4583" aria-invalid={!!errors.coords}
              value={lng} onChange={(e) => setLng(e.target.value)} />
          </Field>
        </div>

        <Field label="Ghi chú" htmlFor="alt-note">
          <textarea id="alt-note" rows={2} maxLength={2000} className={TEXTAREA_CLASS} placeholder="VD: Mở 8h–22h, nên đặt bàn trước"
            value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </form>
    </Modal>
  )
}
