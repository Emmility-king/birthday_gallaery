-- ============================================================================
-- Lumiere Celebrant Photos & Birthday Letters - Supabase Schema
-- ============================================================================
-- Idempotent migration for:
--   1. public.celebrant_photos (+ public Storage bucket `celebrant-photos`)
--   2. public.birthday_letters (featured birthday letter + guest wishes)
-- ============================================================================

-- 1. Celebrant Photos table
create table if not exists public.celebrant_photos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'MEMORY',
  note text not null default '',
  storage_bucket text not null default 'celebrant-photos',
  storage_path text not null unique,
  mime_type text not null default 'image/jpeg',
  file_size_bytes bigint,
  is_portrait boolean not null default false,
  uploaded_by text,
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint celebrant_photos_title_not_empty
    check (btrim(title) <> ''),
  constraint celebrant_photos_category_not_empty
    check (btrim(category) <> ''),
  constraint celebrant_photos_note_length
    check (char_length(note) <= 1000),
  constraint celebrant_photos_storage_bucket_not_empty
    check (btrim(storage_bucket) <> ''),
  constraint celebrant_photos_storage_path_valid
    check (
      btrim(storage_path) <> ''
      and storage_path not like '/%'
      and storage_path not like '%..%'
      and storage_path not like '%\%'
    ),
  constraint celebrant_photos_mime_type_valid
    check (
      mime_type in (
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'image/avif'
      )
    ),
  constraint celebrant_photos_file_size_positive
    check (file_size_bytes is null or file_size_bytes > 0)
);

comment on table public.celebrant_photos is
  'Stores birthday celebrant photos displayed in the Spatial Corridor (/, /corridor) and Timeline (/timeline).';

create index if not exists celebrant_photos_published_order_idx
  on public.celebrant_photos (sort_order asc, created_at asc)
  where is_published = true;

create or replace function public.set_celebrant_photos_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists celebrant_photos_set_updated_at on public.celebrant_photos;
create trigger celebrant_photos_set_updated_at
  before update on public.celebrant_photos
  for each row
  execute function public.set_celebrant_photos_updated_at();

alter table public.celebrant_photos enable row level security;

revoke update, delete on table public.celebrant_photos from anon, authenticated;
grant select, insert on table public.celebrant_photos to anon, authenticated;

drop policy if exists "Public can view published celebrant photos" on public.celebrant_photos;
create policy "Public can view published celebrant photos"
  on public.celebrant_photos
  for select
  to anon, authenticated
  using (is_published = true);

drop policy if exists "Public can upload published celebrant photos" on public.celebrant_photos;
create policy "Public can upload published celebrant photos"
  on public.celebrant_photos
  for insert
  to anon, authenticated
  with check (
    storage_bucket = 'celebrant-photos'
    and storage_path like 'photos/%'
    and is_published = true
  );

-- Public Storage bucket for celebrant photos (15 MiB limit per image)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'celebrant-photos',
  'celebrant-photos',
  true,
  15728640,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can upload celebrant photo files" on storage.objects;
create policy "Public can upload celebrant photo files"
  on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'celebrant-photos'
    and (storage.foldername(name))[1] = 'photos'
  );

-- 2. Birthday Letters & Written Wishes table
create table if not exists public.birthday_letters (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  title text not null default 'Birthday Wish',
  sender_name text not null default 'A friend',
  body text not null,
  signature text,
  is_featured boolean not null default false,
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint birthday_letters_title_not_empty
    check (btrim(title) <> ''),
  constraint birthday_letters_sender_not_empty
    check (btrim(sender_name) <> ''),
  constraint birthday_letters_body_not_empty
    check (btrim(body) <> ''),
  constraint birthday_letters_body_length
    check (char_length(body) <= 5000)
);

comment on table public.birthday_letters is
  'Stores the main featured birthday letter and all written birthday wishes submitted on the site.';

create index if not exists birthday_letters_published_order_idx
  on public.birthday_letters (is_featured desc, sort_order asc, created_at desc)
  where is_published = true;

create or replace function public.set_birthday_letters_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists birthday_letters_set_updated_at on public.birthday_letters;
create trigger birthday_letters_set_updated_at
  before update on public.birthday_letters
  for each row
  execute function public.set_birthday_letters_updated_at();

alter table public.birthday_letters enable row level security;

revoke update, delete on table public.birthday_letters from anon, authenticated;
grant select, insert on table public.birthday_letters to anon, authenticated;

drop policy if exists "Public can view published birthday letters" on public.birthday_letters;
create policy "Public can view published birthday letters"
  on public.birthday_letters
  for select
  to anon, authenticated
  using (is_published = true);

drop policy if exists "Public can submit birthday wishes" on public.birthday_letters;
create policy "Public can submit birthday wishes"
  on public.birthday_letters
  for insert
  to anon, authenticated
  with check (
    is_published = true
    and is_featured = false
    and slug is null
  );
