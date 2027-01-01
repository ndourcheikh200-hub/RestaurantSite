-- =========================================================================
-- TERANGA LOUNGE & GRILL - SECURITE SUPABASE (RLS + VALIDATION PRIX COTE SERVEUR)
-- A executer dans : Supabase Dashboard > SQL Editor > New query > Run
-- =========================================================================

-- 1. Activation du Row Level Security (obligatoire avant tout deploiement public)
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.waiter_calls enable row level security;

-- Nettoyage d'anciennes politiques si elles existent (a adapter aux noms existants)
drop policy if exists "Public menu read" on public.menu_items;
drop policy if exists "Staff menu write" on public.menu_items;
drop policy if exists "Anon insert order" on public.orders;
drop policy if exists "Auth read orders" on public.orders;
drop policy if exists "Auth update orders" on public.orders;
drop policy if exists "Anon insert waiter call" on public.waiter_calls;
drop policy if exists "Auth read waiter calls" on public.waiter_calls;
drop policy if exists "Auth update waiter calls" on public.waiter_calls;

-- 2. MENU : lecture publique, modification reservee aux comptes staff authentifies
create policy "Public menu read"
  on public.menu_items for select
  to anon, authenticated
  using (true);

create policy "Staff menu write"
  on public.menu_items for all
  to authenticated
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- 3. COMMANDES : insertion client autorisee (statut force a 'new'), lecture/update staff uniquement
create policy "Anon insert order"
  on public.orders for insert
  to anon, authenticated
  with check (
    status = 'new'
    and payment_method in ('Wave', 'Orange Money', 'Espèces')
    and table_number ~ '^Table ([1-9]|1[0-9]|20)$'
  );

create policy "Auth read orders"
  on public.orders for select
  to authenticated
  using (true);

create policy "Auth update orders"
  on public.orders for update
  to authenticated
  using (auth.role() = 'authenticated')
  with check (status in ('new', 'preparing', 'served'));

-- Pas de DELETE public sur orders (historique / comptabilite)
revoke delete on public.orders from anon, authenticated;

-- 4. APPELS SERVEUR : creation client, lecture/traitement staff uniquement
create policy "Anon insert waiter call"
  on public.waiter_calls for insert
  to anon, authenticated
  with check (
    resolved = false
    and char_length(reason) between 1 and 80
    and table_number ~ '^Table ([1-9]|1[0-9]|20)$'
  );

create policy "Auth read waiter calls"
  on public.waiter_calls for select
  to authenticated
  using (true);

create policy "Auth update waiter calls"
  on public.waiter_calls for update
  to authenticated
  using (auth.role() = 'authenticated')
  with check (true);

revoke delete on public.waiter_calls from anon, authenticated;

-- 5. TRIGGER ANTI-FRAUDE PRIX : le total et les prix unitaires sont recalcules
--    cote base a partir de menu_items, jamais depuis le navigateur du client.
create or replace function public.enforce_order_prices()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  db_price numeric;
  clean_items jsonb := '[]'::jsonb;
  computed_total numeric := 0;
  clean_qty int;
begin
  if jsonb_typeof(new.items) <> 'array' or jsonb_array_length(new.items) = 0 then
    raise exception 'Commande vide ou invalide';
  end if;

  for item in select * from jsonb_array_elements(new.items) loop
    select price into db_price
    from public.menu_items
    where name = (item->>'name') and coalesce(available, true) = true
    limit 1;

    if db_price is null then
      raise exception 'Produit introuvable ou epuise : %', item->>'name';
    end if;

    clean_qty := least(20, greatest(1, coalesce((item->>'qty')::int, 1)));
    computed_total := computed_total + (db_price * clean_qty);

    clean_items := clean_items || jsonb_build_array(
      jsonb_build_object(
        'name', item->>'name',
        'qty', clean_qty,
        'unitPrice', db_price,
        'spice', left(coalesce(item->>'spice', ''), 30),
        'extras', coalesce(item->'extras', '[]'::jsonb),
        'note', left(coalesce(item->>'note', ''), 200)
      )
    );
  end loop;

  new.items := clean_items;
  new.total := computed_total;
  new.status := 'new';
  return new;
end;
$$;

drop trigger if exists trg_enforce_order_prices on public.orders;
create trigger trg_enforce_order_prices
  before insert on public.orders
  for each row execute function public.enforce_order_prices();

-- 6. SUIVI CLIENT PRIVE (client_token par appareil)
-- Le navigateur genere un token unique (localStorage) et l'envoie a la creation de commande.
-- Le client ne peut lire que SES commandes via RPC securisee (pas de SELECT public global).

alter table public.orders add column if not exists client_token text;

create index if not exists idx_orders_client_token on public.orders (client_token);

-- RPC: creation de commande (retourne uniquement la ligne creee)
create or replace function public.create_customer_order(
  p_table_number text,
  p_payment_method text,
  p_items jsonb,
  p_client_token text
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  new_row public.orders;
begin
  if p_client_token is null or char_length(p_client_token) < 8 or char_length(p_client_token) > 128 then
    raise exception 'client_token invalide';
  end if;
  if p_table_number !~ '^Table ([1-9]|1[0-9]|20)$' then
    raise exception 'Table invalide';
  end if;
  if p_payment_method not in ('Wave', 'Orange Money', 'Espèces') then
    raise exception 'Mode de paiement invalide';
  end if;

  insert into public.orders (table_number, payment_method, status, total, items, client_token)
  values (p_table_number, p_payment_method, 'new', 0, p_items, p_client_token)
  returning * into new_row;

  return new_row;
end;
$$;

-- RPC: lecture des commandes du meme appareil uniquement
create or replace function public.get_my_orders(p_client_token text, p_limit int default 10)
returns setof public.orders
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_client_token is null or char_length(p_client_token) < 8 then
    return;
  end if;
  return query
    select *
    from public.orders
    where client_token = p_client_token
    order by created_at desc
    limit least(greatest(coalesce(p_limit, 10), 1), 20);
end;
$$;

-- Autoriser l'appel RPC aux roles web
grant execute on function public.create_customer_order(text, text, jsonb, text) to anon, authenticated;
grant execute on function public.get_my_orders(text, int) to anon, authenticated;

-- Option (si vous voulez aussi le realtime SELECT cote client) :
-- creez une policy SELECT limitee par header x-client-token.
-- ATTENTION : le token est un secret cote appareil (mieux que public, moins fort qu'Auth).
-- create policy "Client read own orders by token"
--   on public.orders for select
--   to anon
--   using (client_token = (current_setting('request.headers', true)::json->>'x-client-token'));
