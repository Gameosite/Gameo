begin;

create table public.gameo_progress (
  owner uuid not null references auth.users on delete cascade default auth.uid(),
  game text not null check (game in ('solo', 'board')),
  state jsonb not null check (jsonb_typeof(state) = 'object'),
  changed timestamptz not null,
  primary key (owner, game)
);
alter table public.gameo_progress enable row level security;
revoke all on public.gameo_progress from anon, authenticated;
grant select, insert, update on public.gameo_progress to authenticated;
create policy "Players access their own saves" on public.gameo_progress
for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

create function public.gameo_save(game text, payload jsonb, changed timestamptz)
returns void language sql security invoker set search_path = '' as $$
  insert into public.gameo_progress as p (game, state, changed)
  values ($1, $2, $3)
  on conflict on constraint gameo_progress_pkey do update
    set state = excluded.state, changed = excluded.changed
    where excluded.changed >= p.changed;
$$;

create table public.gameo_rooms (
  code text primary key default substring(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  host uuid not null references auth.users on delete cascade,
  guest uuid references auth.users on delete cascade,
  cells text[] not null default array['','','','','','','','',''],
  turn text not null default 'X',
  version integer not null default 0
);
alter table public.gameo_rooms enable row level security;
revoke all on public.gameo_rooms from anon, authenticated;
grant select on public.gameo_rooms to authenticated;
create policy "Room members can view their game" on public.gameo_rooms
for select to authenticated using (auth.uid() in (host, guest));

create function public.gameo_finished(cells text[]) returns boolean
language sql immutable set search_path = '' as $$
  select array_position(cells, '') is null or exists (
    select 1 from (values (1,2,3),(4,5,6),(7,8,9),(1,4,7),(2,5,8),(3,6,9),(1,5,9),(3,5,7)) as lines(a,b,c)
    where cells[a] <> '' and cells[a] = cells[b] and cells[a] = cells[c]
  );
$$;

create function public.gameo_create_room() returns public.gameo_rooms
language plpgsql security definer set search_path = '' as $$
declare
  room public.gameo_rooms;
begin
  if auth.uid() is null then raise exception 'Sign in to create a room.'; end if;
  insert into public.gameo_rooms (host) values (auth.uid()) returning * into room;
  return room;
end;
$$;

create function public.gameo_join_room(room_code text) returns public.gameo_rooms
language plpgsql security definer set search_path = '' as $$
declare
  room public.gameo_rooms;
  player uuid := auth.uid();
begin
  if player is null then raise exception 'Sign in to join a room.'; end if;
  select * into room from public.gameo_rooms where code = room_code for update;
  if not found then raise exception 'Room code was not found.'; end if;
  if player = room.host or player = room.guest then return room; end if;
  if room.guest is not null then raise exception 'This room already has two players.'; end if;
  update public.gameo_rooms set guest = player, version = version + 1
    where code = room_code returning * into room;
  return room;
end;
$$;

create function public.gameo_move(room_code text, square integer, expected_version integer)
returns public.gameo_rooms language plpgsql security definer set search_path = '' as $$
declare
  room public.gameo_rooms;
  player uuid := auth.uid();
begin
  select * into room from public.gameo_rooms where code = room_code for update;
  if not found or player is null or room.guest is null or player not in (room.host, room.guest) then
    raise exception 'This game is unavailable.';
  end if;
  if expected_version is distinct from room.version then raise exception 'The board changed. Try again.'; end if;
  if (room.turn = 'X' and player <> room.host) or (room.turn = 'O' and player <> room.guest) then
    raise exception 'Wait for your turn.';
  end if;
  if square is null or square < 0 or square > 8 or room.cells[square + 1] <> '' or public.gameo_finished(room.cells) then
    raise exception 'This move is unavailable.';
  end if;
  room.cells[square + 1] := room.turn;
  update public.gameo_rooms set cells = room.cells, turn = case room.turn when 'X' then 'O' else 'X' end,
    version = version + 1 where code = room_code returning * into room;
  return room;
end;
$$;

create function public.gameo_rematch(room_code text) returns public.gameo_rooms
language plpgsql security definer set search_path = '' as $$
declare
  room public.gameo_rooms;
  player uuid := auth.uid();
begin
  select * into room from public.gameo_rooms where code = room_code for update;
  if not found or player is null or room.guest is null or player not in (room.host, room.guest) then
    raise exception 'This room is unavailable.';
  end if;
  if not public.gameo_finished(room.cells) then return room; end if;
  update public.gameo_rooms set cells = default, turn = default, version = version + 1
    where code = room_code returning * into room;
  return room;
end;
$$;

revoke execute on function public.gameo_finished(text[]) from public, anon, authenticated;
revoke execute on function public.gameo_save(text, jsonb, timestamptz),
  public.gameo_create_room(), public.gameo_join_room(text),
  public.gameo_move(text, integer, integer), public.gameo_rematch(text) from public, anon;
grant execute on function public.gameo_save(text, jsonb, timestamptz),
  public.gameo_create_room(), public.gameo_join_room(text),
  public.gameo_move(text, integer, integer), public.gameo_rematch(text) to authenticated;

commit;
