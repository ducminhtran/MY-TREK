-- =====================================================================
-- My Trek – Kiểm thử Địa điểm khác (migration 005). Chạy SAU 005_alt_places.sql.
-- Cách chạy như 01–03. "PASS…" = đạt, "FAIL ALT-xx…" = không đạt (luôn rollback).
-- =====================================================================
do $test$
declare
  a  uuid := gen_random_uuid();   -- Owner
  v  uuid := gen_random_uuid();   -- Viewer
  c  uuid := gen_random_uuid();   -- Người ngoài
  ea text := 'mytrek-alt-a-' || a || '@example.com';
  ev text := 'mytrek-alt-v-' || v || '@example.com';
  ec text := 'mytrek-alt-c-' || c || '@example.com';
  v_trip uuid; v_trip2 uuid; m_v uuid; v_item uuid; v_item2 uuid; v_place uuid;
  v_cnt int; v_err text; v_link uuid;
begin
  insert into auth.users (id, email, raw_user_meta_data, aud, role) values
    (a, ea, '{"full_name":"Alt A"}', 'authenticated', 'authenticated'),
    (v, ev, '{"full_name":"Alt V"}', 'authenticated', 'authenticated'),
    (c, ec, '{"full_name":"Alt C"}', 'authenticated', 'authenticated');

  -- A tạo 2 chuyến đi, mỗi chuyến 1 hoạt động; mời V (viewer) vào chuyến 1
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'email', ea, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.trips (name, start_date, end_date) values ('Test địa điểm', '2026-12-19', '2026-12-21') returning id into v_trip;
  insert into public.trips (name, start_date, end_date) values ('Chuyến khác', '2026-12-19', '2026-12-21') returning id into v_trip2;
  insert into public.itinerary_items (trip_id, day_date, title) values (v_trip, '2026-12-20', 'Dinh Bảo Đại') returning id into v_item;
  insert into public.itinerary_items (trip_id, day_date, title) values (v_trip2, '2026-12-20', 'Hoạt động chuyến khác') returning id into v_item2;
  insert into public.trip_members (trip_id, display_name, email, role) values (v_trip, 'V', ev, 'viewer') returning id into m_v;

  -- ALT-01: Owner thêm địa điểm gắn với hoạt động + địa điểm không gắn
  insert into public.alt_places (trip_id, itinerary_item_id, name, category, address, lat, lng)
  values (v_trip, v_item, 'Thiền viện Trúc Lâm', 'tham_quan', 'Hồ Tuyền Lâm, Đà Lạt', 11.9, 108.43) returning id into v_place;
  insert into public.alt_places (trip_id, name, category) values (v_trip, 'Quán bánh căn', 'an_uong');
  select count(*) into v_cnt from public.alt_places where trip_id = v_trip;
  if v_cnt <> 2 then raise exception 'FAIL ALT-01: owner thêm được % địa điểm', v_cnt; end if;

  -- ALT-02: gắn với hoạt động của chuyến đi KHÁC → lỗi khóa ngoại
  v_err := null;
  begin
    insert into public.alt_places (trip_id, itinerary_item_id, name) values (v_trip, v_item2, 'Sai chuyến');
  exception when others then v_err := sqlstate || ' ' || sqlerrm;
  end;
  if v_err is null or v_err not like '23503%' then
    raise exception 'FAIL ALT-02: gắn được hoạt động của chuyến khác (%)', coalesce(v_err, 'thành công');
  end if;

  -- ALT-03: chỉ có vĩ độ, thiếu kinh độ → lỗi CHECK
  v_err := null;
  begin
    insert into public.alt_places (trip_id, name, lat) values (v_trip, 'Thiếu kinh độ', 11.9);
  exception when others then v_err := sqlstate || ' ' || sqlerrm;
  end;
  if v_err is null or v_err not like '23514%' then
    raise exception 'FAIL ALT-03: lưu được tọa độ thiếu (%)', coalesce(v_err, 'thành công');
  end if;

  -- ALT-04: Viewer xem được, không thêm được
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v, 'email', ev, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.accept_invitation(m_v);
  select count(*) into v_cnt from public.alt_places where trip_id = v_trip;
  if v_cnt <> 2 then raise exception 'FAIL ALT-04: viewer thấy % địa điểm', v_cnt; end if;
  v_err := null;
  begin
    insert into public.alt_places (trip_id, name) values (v_trip, 'Viewer thêm');
  exception when others then v_err := sqlstate || ' ' || sqlerrm;
  end;
  if v_err is null or v_err not like '42501%' then
    raise exception 'FAIL ALT-04: viewer thêm được địa điểm (%)', coalesce(v_err, 'thành công');
  end if;

  -- ALT-05: người ngoài không thấy
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', c, 'email', ec, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_cnt from public.alt_places where trip_id = v_trip;
  if v_cnt <> 0 then raise exception 'FAIL ALT-05: người ngoài thấy % địa điểm', v_cnt; end if;

  -- ALT-06: xóa hoạt động → địa điểm vẫn còn, chỉ bỏ gắn
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'email', ea, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from public.itinerary_items where id = v_item;
  select itinerary_item_id into v_link from public.alt_places where id = v_place;
  select count(*) into v_cnt from public.alt_places where id = v_place;
  if v_cnt <> 1 or v_link is not null then raise exception 'FAIL ALT-06: xóa hoạt động làm mất/không bỏ gắn địa điểm'; end if;

  -- ALT-07: xóa chuyến đi → xóa hết địa điểm
  delete from public.trips where id = v_trip;
  reset role;
  select count(*) into v_cnt from public.alt_places where trip_id = v_trip;
  if v_cnt <> 0 then raise exception 'FAIL ALT-07: còn % địa điểm sau khi xóa chuyến đi', v_cnt; end if;

  raise exception 'PASS – tất cả kịch bản ALT-01 → ALT-07 đạt. Đây là lỗi có chủ đích để hoàn tác toàn bộ dữ liệu test.';
end
$test$;
