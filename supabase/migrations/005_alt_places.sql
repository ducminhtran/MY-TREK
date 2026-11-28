-- =====================================================================
-- My Trek – 005_alt_places.sql
-- Địa điểm khác (dự phòng) – không phải điểm chính của lịch trình (quyết định 1a 2a 3b 4b – 29/11/2026)
--   • Gắn TÙY CHỌN với 1 hoạt động lịch trình (dự phòng cho hoạt động đó); xóa hoạt động → bỏ gắn, giữ địa điểm
--   • Có hạng mục (dùng chung danh mục với lịch trình)
--   • Không hiện trên Bản đồ, không có nút "Đưa vào lịch trình"
-- Chạy SAU 004. Supabase → SQL Editor → dán toàn bộ → Run.
-- =====================================================================

begin;

create table public.alt_places (
  id                 uuid primary key default gen_random_uuid(),
  trip_id            uuid not null references public.trips (id) on delete cascade,
  itinerary_item_id  uuid,
  name               text not null check (char_length(btrim(name)) between 1 and 200),
  category           text not null default 'khac'
                     check (category in ('di_chuyen', 'luu_tru', 'an_uong', 'tham_quan', 'mua_sam', 'khac')),
  address            text check (char_length(address) <= 500),
  lat                double precision check (lat between -90 and 90),
  lng                double precision check (lng between -180 and 180),
  note               text check (char_length(note) <= 2000),
  sort_order         integer not null default 0,
  created_by         uuid default auth.uid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint alt_places_latlng_chk check ((lat is null) = (lng is null)),
  -- KT-10: hoạt động phải cùng chuyến đi; xóa hoạt động → chỉ bỏ gắn
  constraint alt_places_itinerary_fkey foreign key (itinerary_item_id, trip_id)
    references public.itinerary_items (id, trip_id) on delete set null (itinerary_item_id)
);
create index alt_places_trip_idx on public.alt_places (trip_id);
create index alt_places_itinerary_idx on public.alt_places (itinerary_item_id);

create trigger alt_places_set_updated_at
  before update on public.alt_places
  for each row execute function public.set_updated_at();

-- RLS: thành viên xem; Owner/Editor ghi (giống lịch trình)
alter table public.alt_places enable row level security;

create policy alt_places_select on public.alt_places for select to authenticated
  using (public.is_trip_member(trip_id));
create policy alt_places_insert on public.alt_places for insert to authenticated
  with check (public.can_edit_trip(trip_id));
create policy alt_places_update on public.alt_places for update to authenticated
  using (public.can_edit_trip(trip_id)) with check (public.can_edit_trip(trip_id));
create policy alt_places_delete on public.alt_places for delete to authenticated
  using (public.can_edit_trip(trip_id));

revoke all on public.alt_places from anon;
grant select, insert, update, delete on public.alt_places to authenticated;

commit;
