-- Para Takip veritabanı şeması (Supabase / PostgreSQL)
--
-- Yeni bir Supabase projesinde SQL Editor'e yapıştırıp çalıştırman yeterli.
-- Her tabloda RLS açık; kullanıcılar yalnızca kendi kayıtlarını görebilir ve değiştirebilir.

-- ---------------------------------------------------------------------------
-- Tablolar
-- ---------------------------------------------------------------------------

create table public.accounts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  name            text not null,
  bank_name       text,
  account_type    text not null default 'bank'
                  check (account_type in ('bank', 'cash', 'credit_card')),
  currency        text not null default 'TRY',
  opening_balance numeric not null default 0,
  created_at      timestamptz not null default now(),
  unique (user_id, name)
);

create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  name       text not null,
  direction  text not null check (direction in ('income', 'expense')),
  icon       text,
  created_at timestamptz not null default now(),
  unique (user_id, name, direction)
);

create table public.transactions (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  account_id        uuid not null references public.accounts (id) on delete cascade,
  category_id       uuid references public.categories (id) on delete set null,
  transaction_date  date not null default current_date,
  description       text not null,
  amount            numeric not null check (amount > 0),
  direction         text not null check (direction in ('income', 'expense')),
  source            text not null default 'manual' check (source in ('manual', 'csv')),
  -- Aynı ekstre iki kez içe aktarılırsa işlemlerin tekrar eklenmesini engeller
  import_hash       text,
  -- Döviz dönüşümü: işlemin orijinal tutarı ve o tarihteki kur
  original_amount   numeric,
  original_currency text,
  exchange_rate     numeric,
  target_currency   text,
  -- Hesaplar arası aktarımda gelen ve giden işlemi birbirine bağlar
  transfer_group_id uuid,
  created_at        timestamptz not null default now()
);

create table public.budgets (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  year        integer not null check (year between 2000 and 2100),
  month       integer not null check (month between 1 and 12),
  amount      numeric not null check (amount > 0),
  currency    text not null default 'TRY',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, category_id, year, month)
);

create table public.category_rules (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  keyword     text not null check (char_length(trim(keyword)) > 0),
  category_id uuid not null references public.categories (id) on delete cascade,
  priority    integer not null default 0,
  created_at  timestamptz not null default now()
);

create table public.user_settings (
  user_id          uuid primary key references auth.users (id) on delete cascade,
  primary_currency text not null default 'TRY'
                   check (primary_currency in ('TRY', 'USD', 'EUR', 'GBP', 'CHF', 'JPY', 'CAD', 'AUD', 'SAR', 'AED')),
  updated_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- İndeksler
-- ---------------------------------------------------------------------------

create index transactions_user_date_index
  on public.transactions (user_id, transaction_date desc);

create unique index transactions_import_hash_index
  on public.transactions (user_id, import_hash)
  where import_hash is not null;

create index transactions_transfer_group_index
  on public.transactions (user_id, transfer_group_id)
  where transfer_group_id is not null;

create index budgets_user_period_index
  on public.budgets (user_id, year, month);

create unique index category_rules_user_keyword_index
  on public.category_rules (user_id, lower(trim(keyword)));

create index category_rules_user_priority_index
  on public.category_rules (user_id, priority desc, created_at);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.accounts       enable row level security;
alter table public.categories     enable row level security;
alter table public.transactions   enable row level security;
alter table public.budgets        enable row level security;
alter table public.category_rules enable row level security;
alter table public.user_settings  enable row level security;

create policy accounts_manage_own on public.accounts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy categories_manage_own on public.categories
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy transactions_manage_own on public.transactions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy budgets_manage_own on public.budgets
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy category_rules_manage_own on public.category_rules
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy user_settings_manage_own on public.user_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Yeni kullanıcıya varsayılan kategoriler
-- ---------------------------------------------------------------------------

create or replace function public.create_default_categories()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.categories (user_id, name, direction, icon) values
    (new.id, 'Yemek',       'expense', '🍽️'),
    (new.id, 'Market',      'expense', '🛒'),
    (new.id, 'Ulaşım',      'expense', '🚌'),
    (new.id, 'Fatura',      'expense', '💡'),
    (new.id, 'Abonelik',    'expense', '📱'),
    (new.id, 'Sağlık',      'expense', '💊'),
    (new.id, 'Eğitim',      'expense', '📚'),
    (new.id, 'Giyim',       'expense', '👕'),
    (new.id, 'Eğlence',     'expense', '🎬'),
    (new.id, 'Kira',        'expense', '🏠'),
    (new.id, 'Diğer',       'expense', '📦'),
    (new.id, 'Maaş',        'income',  '💼'),
    (new.id, 'Burs',        'income',  '🎓'),
    (new.id, 'Ek Gelir',    'income',  '💰'),
    (new.id, 'İade',        'income',  '↩️'),
    (new.id, 'Transfer',    'income',  '🔁'),
    (new.id, 'Diğer Gelir', 'income',  '➕')
  on conflict do nothing;
  return new;
end;
$$;

create or replace function public.create_additional_categories()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.categories (user_id, name, direction, icon) values
    (new.id, 'Kredi Kartı Ödemesi', 'expense', '💳'),
    (new.id, 'Vergi',               'expense', '🧾'),
    (new.id, 'Alışveriş',           'expense', '🛍️')
  on conflict do nothing;
  return new;
end;
$$;

create or replace function public.create_default_transfer_categories()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.categories (user_id, name, direction, icon) values
    (new.id, 'Gelen Para Transferi', 'income',  '↙️'),
    (new.id, 'Giden Para Transferi', 'expense', '↗️')
  on conflict do nothing;
  return new;
end;
$$;

create trigger create_categories_after_signup
  after insert on auth.users
  for each row execute function public.create_default_categories();

create trigger create_additional_categories_after_signup
  after insert on auth.users
  for each row execute function public.create_additional_categories();

create trigger create_transfer_categories_after_signup
  after insert on auth.users
  for each row execute function public.create_default_transfer_categories();

-- ---------------------------------------------------------------------------
-- Hesap silme (Ayarlar > Hesabı sil)
-- ---------------------------------------------------------------------------

create or replace function public.delete_current_user()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Bu işlem için oturum açmalısınız.';
  end if;

  -- Önce kullanıcıya ait finansal kayıtları siler.
  delete from public.transactions   where user_id = current_user_id;
  delete from public.budgets        where user_id = current_user_id;
  delete from public.category_rules where user_id = current_user_id;
  delete from public.user_settings  where user_id = current_user_id;
  delete from public.categories     where user_id = current_user_id;
  delete from public.accounts       where user_id = current_user_id;

  -- Son olarak Supabase kullanıcı hesabını siler.
  delete from auth.users where id = current_user_id;
end;
$$;
