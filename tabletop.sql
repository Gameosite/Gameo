-- Run after setup.sql, including on an existing GameO database.
begin;

alter table public.gameo_progress drop constraint if exists gameo_progress_game_check;
alter table public.gameo_progress add constraint gameo_progress_game_check
  check (game in ('solo', 'board', 'market', 'prism', 'chess', 'reversi', 'draughts',
    'lights', 'sliding', 'code', 'minefield', 'sudoku', 'nim', 'dice', 'dots', 'five', 'switch',
    'knightwalk', 'pegjump', 'wordmix', 'higher', 'pattern', 'maze', 'isolation', 'stones', 'laststone', 'breakthrough'));

create table if not exists public.gameo_tabletop_rooms (
  code text primary key default substring(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  host uuid not null references auth.users on delete cascade,
  guest uuid references auth.users on delete cascade,
  kind text not null,
  version integer not null default 0,
  state jsonb not null default '{
    "players":[{"position":0,"coins":15},{"position":0,"coins":15}],
    "owners":[-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1],
    "turn":0,"remaining":16,"phase":"roll","die":0,"event":"start"
  }'
);
alter table public.gameo_tabletop_rooms drop constraint if exists gameo_tabletop_rooms_kind_check;
alter table public.gameo_tabletop_rooms add constraint gameo_tabletop_rooms_kind_check
  check (kind in ('market', 'prism', 'nim', 'dice', 'dots', 'five', 'isolation', 'laststone'));
alter table public.gameo_tabletop_rooms enable row level security;
revoke all on public.gameo_tabletop_rooms from anon, authenticated;
grant select on public.gameo_tabletop_rooms to authenticated;
drop policy if exists "Tabletop room members can view" on public.gameo_tabletop_rooms;
create policy "Tabletop room members can view" on public.gameo_tabletop_rooms
for select to authenticated using (auth.uid() in (host, guest));

create or replace function public.gameo_tabletop_create(game_kind text) returns public.gameo_tabletop_rooms
language plpgsql security definer set search_path = '' as $$
declare
  room public.gameo_tabletop_rooms;
begin
  if auth.uid() is null then raise exception 'Sign in to create a room.'; end if;
  if game_kind = 'market' then
    insert into public.gameo_tabletop_rooms (host, kind) values (auth.uid(), game_kind) returning * into room;
  elsif game_kind = 'prism' then
    insert into public.gameo_tabletop_rooms (host, kind, state)
    values (auth.uid(), game_kind, '{"positions":[0,24],"scores":[0,0],"sigils":[[],[]],"hands":[[3,5],[3,5]],"charge":[0,0],"supply":[5,3,4],"turn":0,"phase":"move","remaining":48,"rules":"expedition"}')
    returning * into room;
  elsif game_kind in ('nim', 'dice', 'dots', 'five', 'isolation', 'laststone') then
    insert into public.gameo_tabletop_rooms (host, kind, state)
    values (auth.uid(), game_kind, '{"turn":0,"winner":null}'::jsonb ||
      case game_kind
        when 'nim' then '{"piles":[3,5,7]}'::jsonb
        when 'dice' then '{"scores":[0,0],"pot":0,"die":0}'::jsonb
        when 'isolation' then '{"positions":[0,24],"blocked":[]}'::jsonb
        when 'laststone' then '{"left":21}'::jsonb
        when 'dots' then jsonb_build_object('edges', array_fill(-1, array[12]), 'boxes', array_fill(-1, array[4]))
        else jsonb_build_object('cells', array_fill(-1, array[81]))
      end)
    returning * into room;
  else
    raise exception 'Unknown game.';
  end if;
  return room;
end;
$$;

create or replace function public.gameo_tabletop_join(game_kind text, room_code text) returns public.gameo_tabletop_rooms
language plpgsql security definer set search_path = '' as $$
declare
  room public.gameo_tabletop_rooms;
  player uuid := auth.uid();
begin
  if player is null then raise exception 'Sign in to join a room.'; end if;
  select * into room from public.gameo_tabletop_rooms where code = room_code and kind = game_kind for update;
  if not found then raise exception 'Room code was not found.'; end if;
  if player = room.host or player = room.guest then return room; end if;
  if room.guest is not null then raise exception 'This room already has two players.'; end if;
  update public.gameo_tabletop_rooms set guest = player, version = version + 1
    where code = room_code returning * into room;
  return room;
end;
$$;

create or replace function public.gameo_prism_expedition(board_state jsonb, action text, options integer[]) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  seat integer := (board_state->>'turn')::integer;
  seat_key text := seat::text;
  phase text := board_state->>'phase';
  charge integer := (board_state->'charge'->>seat)::integer;
  collection jsonb := board_state->'sigils'->seat;
  hand jsonb := board_state->'hands'->seat;
  remaining integer := (board_state->>'remaining')::integer - 1;
  log_entry jsonb := jsonb_build_object('player', seat);
  target integer;
  card integer;
  power integer;
  rival integer;
  reveal integer;
  supply jsonb := coalesce(board_state->'supply', '[5,3,4]'::jsonb);
  cache_count integer;
  supply_count integer;
  total integer;
  tile_kind integer;
  award boolean := false;
  missing text;
begin
  if action is null or phase = 'done' then raise exception 'This move is unavailable.'; end if;
  if phase in ('encounter', 'reserve', 'showdown') then
    if action not in ('card-0', 'card-1') then raise exception 'Choose a tactic card.'; end if;
    card := right(action, 1)::integer;
    if phase = 'reserve' and card is distinct from (board_state->>'reserveCard')::integer then
      raise exception 'Play your remaining tactic.';
    end if;
    power := (hand->>card)::integer;
    hand := jsonb_set(hand, array[card::text], to_jsonb(1 + floor(random() * 6)::integer));
    board_state := jsonb_set(board_state, array['hands', seat_key], hand);
    if phase = 'showdown' then
      power := power + charge;
      rival := 5 + floor(random() * 5)::integer;
      board_state := jsonb_set(board_state, array['charge', seat_key], '0');
      log_entry := log_entry || jsonb_build_object('type', 'final-result', 'power', power, 'rival', rival);
      if power > rival then
        return board_state || jsonb_build_object('phase', 'done', 'winner', seat, 'last', log_entry);
      end if;
      board_state := jsonb_set(board_state, array['positions', seat_key], to_jsonb(case seat when 0 then 0 else 24 end));
    else
      rival := 1 + floor(random() * 6)::integer;
      log_entry := log_entry || jsonb_build_object('type', 'encounter-result', 'power', power, 'rival', rival);
      if phase = 'encounter' and power = rival then
        return board_state || jsonb_build_object('phase', 'reserve', 'reserveCard', 1 - card,
          'last', log_entry || '{"type":"tie"}'::jsonb);
      end if;
      board_state := board_state - 'reserveCard';
      award := power > rival;
      if power < rival then collection := collection - (-1); end if;
    end if;
  elsif action = 'pass' and cardinality(options) = 0 then
    log_entry := log_entry || jsonb_build_object('type', 'pass');
  else
    if action !~ '^(0|[1-9][0-9]?)$' then raise exception 'This move is unavailable.'; end if;
    target := action::integer;
    if not (target = any(options)) then raise exception 'This move is unavailable.'; end if;
    board_state := jsonb_set(board_state, array['positions', seat_key], to_jsonb(target));
    log_entry := log_entry || jsonb_build_object('tile', target);
    if target = 12 and jsonb_array_length(collection) = 4 then
      return board_state || jsonb_build_object('phase', 'showdown', 'last', log_entry || '{"type":"showdown"}'::jsonb);
    end if;
    if target in (0, 12, 24) then
      log_entry := log_entry || '{"type":"rest"}'::jsonb;
    else
      if supply = '[0,0,0]'::jsonb then supply := '[5,3,4]'::jsonb; end if;
      cache_count := (supply->>0)::integer;
      supply_count := (supply->>1)::integer;
      total := cache_count + supply_count + (supply->>2)::integer;
      reveal := 1 + floor(random() * total)::integer;
      tile_kind := case when reveal <= cache_count then 0 when reveal <= cache_count + supply_count then 1 else 2 end;
      supply := jsonb_set(supply, array[tile_kind::text], to_jsonb((supply->>tile_kind)::integer - 1));
      board_state := board_state || jsonb_build_object('supply', supply);
      if tile_kind = 0 then
        award := true;
        log_entry := log_entry || '{"type":"cache"}'::jsonb;
      elsif tile_kind = 1 then
        card := case when (hand->>0)::integer <= (hand->>1)::integer then 0 else 1 end;
        hand := jsonb_set(hand, array[card::text], to_jsonb(least(8, (hand->>card)::integer + 2)));
        board_state := jsonb_set(board_state, array['hands', seat_key], hand);
        board_state := jsonb_set(board_state, array['charge', seat_key], to_jsonb(least(2, charge + 1)));
        log_entry := log_entry || '{"type":"supply"}'::jsonb;
      else
        return board_state || jsonb_build_object('phase', 'encounter', 'last', log_entry || '{"type":"encounter"}'::jsonb);
      end if;
    end if;
  end if;

  if award then
    select sigil into missing from (values ('Ember'), ('Tide'), ('Gale'), ('Stone')) as pool(sigil)
    where not (collection @> jsonb_build_array(sigil)) order by random() limit 1;
    if found then collection := collection || jsonb_build_array(missing); end if;
  end if;
  board_state := jsonb_set(board_state, array['sigils', seat_key], collection);
  board_state := jsonb_set(board_state, array['scores', seat_key], to_jsonb(jsonb_array_length(collection)));
  return board_state || jsonb_build_object('turn', 1 - seat, 'remaining', remaining,
    'phase', case when remaining = 0 then 'done' else 'move' end, 'last', log_entry);
end;
$$;

create or replace function public.gameo_prism_step(board_state jsonb, action text) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  seat integer := (board_state->>'turn')::integer;
  origin integer := (board_state->'positions'->>seat)::integer;
  rival integer := (board_state->'positions'->>(1 - seat))::integer;
  remaining integer := (board_state->>'remaining')::integer - 1;
  score integer := (board_state->'scores'->>seat)::integer;
  target integer;
  options integer[];
  phase text := 'move';
begin
  select coalesce(array_agg(tile), array[]::integer[]) into options
    from generate_series(0, 24) as squares(tile)
    where tile <> rival and (
      board_state->>'rules' is distinct from 'expedition' or tile <> case seat when 0 then 24 else 0 end
    ) and (
      abs(tile % 5 - origin % 5) + abs(tile / 5 - origin / 5) = 1 or
      (origin = 4 and tile = 20) or (origin = 20 and tile = 4));
  if board_state->>'rules' = 'expedition' then
    return public.gameo_prism_expedition(board_state, action, options);
  end if;
  if action is null or board_state->>'phase' <> 'move' then
    raise exception 'This move is unavailable.';
  end if;
  if action = 'pass' and cardinality(options) = 0 then
    null;
  elsif action ~ '^(0|[1-9][0-9]?)$' then
    target := action::integer;
    if not (target = any(options)) then raise exception 'This move is unavailable.'; end if;
    board_state := jsonb_set(board_state, array['positions', seat::text], to_jsonb(target));
    if target in (1,6,9,14,17,22) and not ((board_state->'taken') @> jsonb_build_array(target)) then
      board_state := jsonb_set(board_state, array['taken'], (board_state->'taken') || jsonb_build_array(target));
      score := score + 1;
      board_state := jsonb_set(board_state, array['scores', seat::text], to_jsonb(score));
    end if;
  else
    raise exception 'This move is unavailable.';
  end if;
  if board_state->>'rules' = 'beacon' then
    if target = 12 and score >= 3 then
      phase := 'done';
      board_state := board_state || jsonb_build_object('winner', seat);
    elsif remaining = 0 then
      phase := 'done';
    end if;
  elsif remaining = 0 or score >= 4 or jsonb_array_length(board_state->'taken') = 6 then
    phase := 'done';
  end if;
  return board_state || jsonb_build_object('turn', 1 - seat, 'remaining', remaining, 'phase', phase);
end;
$$;

create or replace function public.gameo_quick_step(game_kind text, board_state jsonb, action text) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  seat integer := (board_state->>'turn')::integer;
  next_seat integer := 1 - seat;
  winner integer;
  item integer;
  amount integer;
  pot integer;
  die integer;
  tiles jsonb;
  boxes jsonb;
  box_edges integer[][] := array[[0,2,6,7],[1,3,7,8],[2,4,9,10],[3,5,10,11]];
  box_index integer := 0;
  border integer[];
  edge integer;
  complete boolean;
  first_score integer;
  directions integer[][] := array[[1,0],[0,1],[1,1],[1,-1]];
  axes integer[];
  sign integer;
  y integer;
  x integer;
  line_size integer;
  blocked jsonb;
  origin integer;
  rival integer;
begin
  if action is null or board_state->>'winner' is not null then raise exception 'This move is unavailable.'; end if;
  if game_kind = 'laststone' then
    if action !~ '^[1-3]$' then raise exception 'Choose one to three stones.'; end if;
    amount := (board_state->>'left')::integer - action::integer;
    if amount < 0 then raise exception 'Too few stones remain.'; end if;
    if amount = 0 then winner := next_seat; end if;
    board_state := board_state || jsonb_build_object('left', amount);
  elsif game_kind = 'isolation' then
    if action !~ '^(0|[1-9][0-9]?)$' then raise exception 'Choose an available square.'; end if;
    item := action::integer;
    tiles := board_state->'positions';
    blocked := board_state->'blocked';
    origin := (tiles->>seat)::integer;
    rival := (tiles->>next_seat)::integer;
    if item > 24 or item in (origin, rival) or blocked @> jsonb_build_array(item) or
       greatest(abs(item / 5 - origin / 5), abs(item % 5 - origin % 5)) <> 1 then
      raise exception 'Choose an available square.';
    end if;
    blocked := blocked || jsonb_build_array(origin);
    if not exists (select 1 from generate_series(0,24) as squares(candidate)
      where candidate not in (rival,item) and not blocked @> jsonb_build_array(candidate) and
        greatest(abs(candidate / 5 - rival / 5), abs(candidate % 5 - rival % 5)) = 1) then winner := seat; end if;
    board_state := board_state || jsonb_build_object('positions',jsonb_set(tiles,array[seat::text],to_jsonb(item)), 'blocked',blocked);
  elsif game_kind = 'nim' then
    if action !~ '^[0-2]-[1-7]$' then raise exception 'Choose a legal take.'; end if;
    item := left(action, 1)::integer;
    amount := right(action, 1)::integer;
    tiles := board_state->'piles';
    if amount > (tiles->>item)::integer then raise exception 'The pile is too small.'; end if;
    tiles := jsonb_set(tiles, array[item::text], to_jsonb((tiles->>item)::integer - amount));
    if tiles = '[0,0,0]'::jsonb then winner := seat; next_seat := seat; end if;
    board_state := board_state || jsonb_build_object('piles', tiles);
  elsif game_kind = 'dice' then
    pot := (board_state->>'pot')::integer;
    if action = 'roll' then
      die := 1 + floor(random() * 6)::integer;
      if die = 1 then pot := 0;
      else pot := pot + die; next_seat := seat; end if;
      board_state := board_state || jsonb_build_object('die', die, 'pot', pot);
    elsif action = 'bank' and pot > 0 then
      tiles := board_state->'scores';
      amount := (tiles->>seat)::integer + pot;
      if amount >= 30 then winner := seat; next_seat := seat; end if;
      tiles := jsonb_set(tiles, array[seat::text], to_jsonb(amount));
      board_state := board_state || jsonb_build_object('scores', tiles, 'die', 0, 'pot', 0);
    else raise exception 'Roll before banking points.';
    end if;
  elsif game_kind = 'dots' then
    if action !~ '^([0-9]|1[01])$' then raise exception 'Choose a free edge.'; end if;
    item := action::integer;
    tiles := board_state->'edges';
    if (tiles->>item)::integer <> -1 then raise exception 'This edge is already taken.'; end if;
    tiles := jsonb_set(tiles, array[item::text], to_jsonb(seat));
    boxes := board_state->'boxes';
    foreach border slice 1 in array box_edges loop
      if (boxes->>box_index)::integer = -1 then
        complete := true;
        foreach edge in array border loop
          if (tiles->>edge)::integer = -1 then complete := false; exit; end if;
        end loop;
        if complete then
          boxes := jsonb_set(boxes, array[box_index::text], to_jsonb(seat));
          next_seat := seat;
        end if;
      end if;
      box_index := box_index + 1;
    end loop;
    if not boxes @> '[-1]'::jsonb then
      select count(*) into first_score from jsonb_array_elements(boxes) as owners(owner) where owner = '0'::jsonb;
      winner := case when first_score = 2 then -1 when first_score > 2 then 0 else 1 end;
    end if;
    board_state := board_state || jsonb_build_object('edges', tiles, 'boxes', boxes);
  elsif game_kind = 'five' then
    if action !~ '^(0|[1-9][0-9]?)$' then raise exception 'Choose an empty square.'; end if;
    item := action::integer;
    tiles := board_state->'cells';
    if item > 80 or (tiles->>item)::integer <> -1 then raise exception 'Choose an empty square.'; end if;
    tiles := jsonb_set(tiles, array[item::text], to_jsonb(seat));
    foreach axes slice 1 in array directions loop
      line_size := 1;
      foreach sign in array array[-1,1] loop
        y := item / 9 + axes[1] * sign;
        x := item % 9 + axes[2] * sign;
        while y between 0 and 8 and x between 0 and 8 and (tiles->>(y * 9 + x))::integer = seat loop
          line_size := line_size + 1;
          y := y + axes[1] * sign;
          x := x + axes[2] * sign;
        end loop;
      end loop;
      if line_size >= 5 then winner := seat; exit; end if;
    end loop;
    if winner is null and not tiles @> '[-1]'::jsonb then winner := -1; end if;
    board_state := board_state || jsonb_build_object('cells', tiles);
  else
    raise exception 'Unknown game.';
  end if;
  return board_state || jsonb_build_object('turn', next_seat, 'winner', winner);
end;
$$;

create or replace function public.gameo_tabletop_move(room_code text, action text, expected_version integer)
returns public.gameo_tabletop_rooms language plpgsql security definer set search_path = '' as $$
declare
  room public.gameo_tabletop_rooms;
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
  select * into room from public.gameo_tabletop_rooms where code = room_code for update;
  if not found or player is null or room.guest is null or player not in (room.host, room.guest) then
    raise exception 'This game is unavailable.';
  end if;
  if expected_version is distinct from room.version then raise exception 'The board changed. Try again.'; end if;
  board_state := room.state;
  seat := (board_state->>'turn')::integer;
  if (seat = 0 and player <> room.host) or (seat = 1 and player <> room.guest) then
    raise exception 'Wait for your turn.';
  end if;
  if room.kind = 'prism' then
    board_state := public.gameo_prism_step(board_state, action);
    update public.gameo_tabletop_rooms set state = board_state, version = version + 1
      where code = room_code returning * into room;
    return room;
  end if;
  if room.kind in ('nim', 'dice', 'dots', 'five', 'isolation', 'laststone') then
    board_state := public.gameo_quick_step(room.kind, board_state, action);
    update public.gameo_tabletop_rooms set state = board_state, version = version + 1
      where code = room_code returning * into room;
    return room;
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
  update public.gameo_tabletop_rooms set state = board_state, version = version + 1
    where code = room_code returning * into room;
  return room;
end;
$$;

revoke execute on function public.gameo_prism_step(jsonb, text) from public, anon, authenticated;
revoke execute on function public.gameo_prism_expedition(jsonb, text, integer[]) from public, anon, authenticated;
revoke execute on function public.gameo_quick_step(text, jsonb, text) from public, anon, authenticated;
revoke execute on function public.gameo_tabletop_create(text), public.gameo_tabletop_join(text, text),
  public.gameo_tabletop_move(text, text, integer) from public, anon;
grant execute on function public.gameo_tabletop_create(text), public.gameo_tabletop_join(text, text),
  public.gameo_tabletop_move(text, text, integer) to authenticated;

commit;
