-- Run after setup.sql, including on an existing GameO database.
begin;

alter table public.gameo_progress drop constraint if exists gameo_progress_game_check;
alter table public.gameo_progress add constraint gameo_progress_game_check
  check (game in ('solo', 'board', 'market'));

create table if not exists public.gameo_market_rooms (
  code text primary key default substring(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  host uuid not null references auth.users on delete cascade,
  guest uuid references auth.users on delete cascade,
  version integer not null default 0,
  state jsonb not null default '{
    "players":[{"position":0,"coins":15},{"position":0,"coins":15}],
    "owners":[-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1],
    "turn":0,"remaining":16,"phase":"roll","die":0,"event":"start"
  }'
);
alter table public.gameo_market_rooms enable row level security;
revoke all on public.gameo_market_rooms from anon, authenticated;
grant select on public.gameo_market_rooms to authenticated;
drop policy if exists "Market Mile room members can view" on public.gameo_market_rooms;
create policy "Market Mile room members can view" on public.gameo_market_rooms
for select to authenticated using (auth.uid() in (host, guest));

create or replace function public.gameo_market_create() returns public.gameo_market_rooms
language plpgsql security definer set search_path = '' as $$
declare
  room public.gameo_market_rooms;
begin
  if auth.uid() is null then raise exception 'Sign in to create a room.'; end if;
  insert into public.gameo_market_rooms (host) values (auth.uid()) returning * into room;
  return room;
end;
$$;

create or replace function public.gameo_market_join(room_code text) returns public.gameo_market_rooms
language plpgsql security definer set search_path = '' as $$
declare
  room public.gameo_market_rooms;
  player uuid := auth.uid();
begin
  if player is null then raise exception 'Sign in to join a room.'; end if;
  select * into room from public.gameo_market_rooms where code = room_code for update;
  if not found then raise exception 'Room code was not found.'; end if;
  if player = room.host or player = room.guest then return room; end if;
  if room.guest is not null then raise exception 'This room already has two players.'; end if;
  update public.gameo_market_rooms set guest = player, version = version + 1
    where code = room_code returning * into room;
  return room;
end;
$$;

create or replace function public.gameo_market_move(room_code text, action text, expected_version integer)
returns public.gameo_market_rooms language plpgsql security definer set search_path = '' as $$
declare
  room public.gameo_market_rooms;
  player uuid := auth.uid();
  board_state jsonb;
  prices integer[] := array[0,3,4,5,0,5,0,6,7,8,0,9];
  bonuses integer[] := array[0,0,0,0,2,0,3,0,0,0,2,0];
  seat integer;
  position integer;
  coins integer;
  owner integer;
  price integer;
  toll integer;
  other_coins integer;
  die integer;
  remaining integer;
  phase text;
  event_name text;
begin
  select * into room from public.gameo_market_rooms where code = room_code for update;
  if not found or player is null or room.guest is null or player not in (room.host, room.guest) then
    raise exception 'This game is unavailable.';
  end if;
  if expected_version is distinct from room.version then raise exception 'The board changed. Try again.'; end if;
  board_state := room.state;
  seat := (board_state->>'turn')::integer;
  if (seat = 0 and player <> room.host) or (seat = 1 and player <> room.guest) then
    raise exception 'Wait for your turn.';
  end if;
  phase := board_state->>'phase';
  if action is null or phase = 'done' or (phase = 'roll' and action <> 'roll') or
     (phase = 'buy' and action not in ('buy', 'pass')) then
    raise exception 'This move is unavailable.';
  end if;
  position := (board_state->'players'->seat->>'position')::integer;
  coins := (board_state->'players'->seat->>'coins')::integer;
  remaining := (board_state->>'remaining')::integer;
  die := (board_state->>'die')::integer;
  phase := 'roll';
  if action = 'roll' then
    die := 1 + floor(random() * 6)::integer;
    position := position + die;
    if position >= 12 then
      position := position % 12;
      coins := coins + 4;
    end if;
    owner := (board_state->'owners'->>position)::integer;
    price := prices[position + 1];
    event_name := 'land';
    if bonuses[position + 1] > 0 then
      coins := coins + bonuses[position + 1];
      event_name := 'bonus';
    elsif price > 0 and owner = -1 and coins >= price then
      phase := 'buy';
    elsif owner >= 0 and owner <> seat then
      toll := least(coins, (price + 1) / 2);
      coins := coins - toll;
      other_coins := (board_state->'players'->owner->>'coins')::integer + toll;
      board_state := jsonb_set(board_state, array['players', owner::text, 'coins'], to_jsonb(other_coins));
      event_name := 'toll';
    end if;
  elsif action = 'buy' then
    coins := coins - prices[position + 1];
    board_state := jsonb_set(board_state, array['owners', position::text], to_jsonb(seat));
    event_name := 'buy';
  else
    event_name := 'pass';
  end if;

  board_state := jsonb_set(board_state, array['players', seat::text], jsonb_build_object('position', position, 'coins', coins));
  if phase <> 'buy' then
    remaining := remaining - 1;
    seat := 1 - seat;
    if remaining = 0 then phase := 'done'; end if;
  end if;
  board_state := board_state || jsonb_build_object('turn', seat, 'remaining', remaining, 'phase', phase, 'die', die, 'event', event_name);
  update public.gameo_market_rooms set state = board_state, version = version + 1
    where code = room_code returning * into room;
  return room;
end;
$$;

revoke execute on function public.gameo_market_create(), public.gameo_market_join(text),
  public.gameo_market_move(text, text, integer) from public, anon;
grant execute on function public.gameo_market_create(), public.gameo_market_join(text),
  public.gameo_market_move(text, text, integer) to authenticated;

commit;
