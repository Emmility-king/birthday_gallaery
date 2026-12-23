-- ============================================================================
-- Seed existing videos from public/wishes/ into public.video_wishes
-- ============================================================================
-- Upload the actual files to Supabase Storage bucket `video-wishes` using the
-- `storage_path` values below (e.g. `wishes/Kofo.mp4`).
--
-- Note: Use `public/wishes/browser/IMG_7769.mp4` (~17 MB) for `wishes/IMG_7769.mp4`
-- rather than `IMG_7769.MOV` (~87 MB) so it plays in all browsers and stays
-- under Supabase Free tier's 50 MB upload limit.
-- ============================================================================

insert into public.video_wishes (
  title,
  sender_name,
  storage_bucket,
  storage_path,
  mime_type,
  file_size_bytes,
  download_name,
  is_published,
  sort_order,
  created_at
)
values
  (
    'IMG_7769',
    null,
    'video-wishes',
    'wishes/IMG_7769.mp4',
    'video/mp4',
    17811345,
    'IMG_7769.mp4',
    true,
    1,
    '2026-12-20T15:16:11Z'
  ),
  (
    'Kofo',
    'Kofo',
    'video-wishes',
    'wishes/Kofo.mp4',
    'video/mp4',
    6197233,
    'Kofo.mp4',
    true,
    2,
    '2026-12-21T14:59:24Z'
  ),
  (
    'Birthday Wish · Dec 18',
    null,
    'video-wishes',
    'wishes/WhatsApp Video 2026-12-18 at 15.59.42.mp4',
    'video/mp4',
    3056110,
    'WhatsApp Video 2026-12-18 at 15.59.42.mp4',
    true,
    3,
    '2026-12-19T08:39:56Z'
  ),
  (
    'Birthday Wish · Dec 20 (1)',
    null,
    'video-wishes',
    'wishes/WhatsApp Video 2026-12-20 at 10.04.43.mp4',
    'video/mp4',
    1315858,
    'WhatsApp Video 2026-12-20 at 10.04.43.mp4',
    true,
    4,
    '2026-12-20T14:55:37Z'
  ),
  (
    'Birthday Wish · Dec 20 (2)',
    null,
    'video-wishes',
    'wishes/WhatsApp Video 2026-12-20 at 10.04.44.mp4',
    'video/mp4',
    3871706,
    'WhatsApp Video 2026-12-20 at 10.04.44.mp4',
    true,
    5,
    '2026-12-20T14:55:45Z'
  ),
  (
    'Birthday Wish · Dec 20 (3)',
    null,
    'video-wishes',
    'wishes/WhatsApp Video 2026-12-20 at 10.04.45.mp4',
    'video/mp4',
    4475866,
    'WhatsApp Video 2026-12-20 at 10.04.45.mp4',
    true,
    6,
    '2026-12-20T14:55:52Z'
  ),
  (
    'Birthday Wish · Dec 20 (4)',
    null,
    'video-wishes',
    'wishes/WhatsApp Video 2026-12-20 at 16.43.10.mp4',
    'video/mp4',
    15636925,
    'WhatsApp Video 2026-12-20 at 16.43.10.mp4',
    true,
    7,
    '2026-12-20T19:38:50Z'
  ),
  (
    'Pastor Augustine',
    'Pastor Augustine',
    'video-wishes',
    'wishes/Pastor Augustine.mp4',
    'video/mp4',
    18858702,
    'Pastor Augustine.mp4',
    true,
    8,
    '2026-12-23T10:00:00Z'
  ),
  (
    'Mrs Iraotor',
    'Mrs Iraotor',
    'video-wishes',
    'wishes/Mrs iraotor.mp4',
    'video/mp4',
    18349919,
    'Mrs iraotor.mp4',
    true,
    9,
    '2026-12-23T10:00:00Z'
  )
on conflict (storage_path) do nothing;
