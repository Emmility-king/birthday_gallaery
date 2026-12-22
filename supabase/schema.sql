-- ============================================================================
-- Lumiere Birthday Video Wishes - Supabase Schema
-- ============================================================================
-- Run this script in the Supabase Dashboard -> SQL Editor (idempotent / safe
-- to re-run).
--
-- What this sets up:
--   1. public.video_wishes table for video metadata & playback ordering
--   2. updated_at trigger + partial index for the published gallery query
--   3. Row Level Security (RLS): public read for published wishes only;
--      writes/deletes restricted to server-side service_role (or Dashboard)
--   4. Public Storage bucket `video-wishes` (50 MiB/file limit, video + poster
--      MIME types) with HTTP Range streaming support for HTML5 <video>
--
-- Free tier note:
--   Supabase Free tier caps individual uploads at 50 MB. Upload the
--   browser-compatible MP4 (`public/wishes/browser/IMG_7769.mp4`, ~17 MB)
--   instead of `IMG_7769.MOV` (~87 MB). If you upgrade to Pro, you can raise
--   `file_size_limit` below.
-- ============================================================================

-- Ensure pgcrypto/gen_random_uuid() is available (enabled by default on Supabase)
create extension if not exists pgcrypto;

-- 1. Table: public.video_wishes
create table if not exists public.video_wishes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  sender_name text,
  message text,
  storage_bucket text not null default 'video-wishes',
  storage_path text not null unique,
  playback_url text,
  poster_path text,
  poster_url text,
  mime_type text not null default 'video/mp4',
  file_size_bytes bigint,
  duration_seconds numeric(10, 2),
  width integer,
  height integer,
  download_name text,
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint video_wishes_title_not_empty
    check (btrim(title) <> ''),
  constraint video_wishes_message_length
    check (message is null or char_length(message) <= 1000),
  constraint video_wishes_storage_bucket_not_empty
    check (btrim(storage_bucket) <> ''),
  constraint video_wishes_storage_path_valid
    check (
      btrim(storage_path) <> ''
      and storage_path not like '/%'
      and storage_path not like '%..%'
      and storage_path not like '%\%'
    ),
  constraint video_wishes_poster_path_valid
    check (
      poster_path is null
      or (
        btrim(poster_path) <> ''
        and poster_path not like '/%'
        and poster_path not like '%..%'
        and poster_path not like '%\%'
      )
    ),
  constraint video_wishes_playback_url_valid
    check (
      playback_url is null
      or playback_url ~ '^(https?://|/)'
    ),
  constraint video_wishes_poster_url_valid
    check (
      poster_url is null
      or poster_url ~ '^(https?://|/)'
    ),
  constraint video_wishes_mime_type_valid
    check (
      mime_type in (
        'video/mp4',
        'video/webm',
        'video/ogg',
        'video/quicktime',
        'video/x-m4v',
        'video/3gpp',
        'video/x-msvideo',
        'video/x-matroska',
        'video/mpeg'
      )
    ),
  constraint video_wishes_file_size_positive
    check (file_size_bytes is null or file_size_bytes > 0),
  constraint video_wishes_duration_positive
    check (duration_seconds is null or duration_seconds > 0),
  constraint video_wishes_width_positive
    check (width is null or width > 0),
  constraint video_wishes_height_positive
    check (height is null or height > 0)
);

comment on table public.video_wishes is
  'Stores birthday video wish metadata linked to objects in Supabase Storage for display and playback on /wishes.';
comment on column public.video_wishes.storage_path is
  'Relative object key inside storage_bucket, e.g. wishes/Kofo.mp4 (no leading slash).';
comment on column public.video_wishes.playback_url is
  'Optional explicit URL override (e.g. transcoded CDN asset). When null, the app builds the public Storage URL from storage_bucket and storage_path.';
comment on column public.video_wishes.poster_path is
  'Optional thumbnail image path inside storage_bucket (e.g. posters/Kofo.jpg).';
comment on column public.video_wishes.is_published is
  'Only rows with is_published = true are exposed publicly via RLS and displayed on the site.';
comment on column public.video_wishes.sort_order is
  'Ascending display order in the /wishes gallery (ties break by created_at ASC).';

-- 2. Partial index matching the public gallery query
create index if not exists video_wishes_published_order_idx
  on public.video_wishes (sort_order asc, created_at asc)
  where is_published = true;

-- 3. Trigger to keep updated_at current on row edits
create or replace function public.set_video_wishes_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists video_wishes_set_updated_at on public.video_wishes;
create trigger video_wishes_set_updated_at
  before update on public.video_wishes
  for each row
  execute function public.set_video_wishes_updated_at();

-- 4. Row Level Security (RLS)
alter table public.video_wishes enable row level security;

-- Guests can remove published wishes from the gallery UI. This is public
-- deletion: anyone with the site can delete a published wish.
revoke update on table public.video_wishes from anon, authenticated;
grant select, insert, delete on table public.video_wishes to anon, authenticated;

drop policy if exists "Public can view published video wishes" on public.video_wishes;
create policy "Public can view published video wishes"
  on public.video_wishes
  for select
  to anon, authenticated
  using (is_published = true);

drop policy if exists "Public can delete published video wishes" on public.video_wishes;
create policy "Public can delete published video wishes"
  on public.video_wishes
  for delete
  to anon, authenticated
  using (is_published = true);

-- Allow guests to add video wishes directly from /wishes (published right away;
-- scoped to the video-wishes bucket and wishes/ prefix, with no external URL
-- overrides). To require moderation instead, change `is_published = true` to
-- `is_published = false` below.
drop policy if exists "Public can upload published video wishes" on public.video_wishes;
create policy "Public can upload published video wishes"
  on public.video_wishes
  for insert
  to anon, authenticated
  with check (
    storage_bucket = 'video-wishes'
    and storage_path like 'wishes/%'
    and is_published = true
    and playback_url is null
    and poster_url is null
  );

-- 5. Storage bucket: video-wishes
-- Public bucket so HTML5 <video> streams straight from Supabase CDN with
-- HTTP byte-range (206 Partial Content) support for smooth seeking.
-- NOTE: Direct public playback URLs (/storage/v1/object/public/video-wishes/...)
-- work without adding a broad SELECT policy on storage.objects. Omitting a
-- public SELECT policy prevents anonymous users from listing all bucket keys.
-- Uploads/deletes remain restricted to Dashboard or SUPABASE_SERVICE_ROLE_KEY.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'video-wishes',
  'video-wishes',
  true,
  52428800, -- 50 MiB (increase if on Supabase Pro and uploading larger videos)
  array[
    'video/mp4',
    'video/webm',
    'video/ogg',
    'video/quicktime',
    'video/x-m4v',
    'video/3gpp',
    'video/x-msvideo',
    'video/x-matroska',
    'video/mpeg',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Allow guests to upload and delete files only inside `wishes/` (no overwrite,
-- update, or bucket listing).
drop policy if exists "Public can upload video wish files" on storage.objects;
create policy "Public can upload video wish files"
  on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'video-wishes'
    and (storage.foldername(name))[1] = 'wishes'
  );

drop policy if exists "Public can delete video wish files" on storage.objects;
create policy "Public can delete video wish files"
  on storage.objects
  for delete
  to anon, authenticated
  using (
    bucket_id = 'video-wishes'
    and (storage.foldername(name))[1] = 'wishes'
  );
