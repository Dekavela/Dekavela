-- db/006_seed_sample.sql
-- Sample content so the site is not empty. Delete these rows once you have real content.

insert into public.categories (slug, name, description, sort_order) values
  ('poster',       'Poster',       'Posters and printed graphics for events and campaigns.', 10),
  ('photography',  'Photography',  'Photo documentation and photographic studies.',          20),
  ('illustration', 'Illustration', 'Hand-drawn and digital illustration.',                   30),
  ('branding',     'Branding',     'Identities, logos and visual systems.',                  40),
  ('motion',       'Motion',       'Animation and motion graphics.',                         50),
  ('editorial',    'Editorial',    'Layouts for print and digital publications.',            60),
  ('ui-ux',        'UI/UX',        'Interface and experience design.',                       70)
on conflict (slug) do nothing;

insert into public.events
  (slug, title, summary, description, starts_at, ends_at, location, schedule, organizers, status)
values
  ('year-end-design-exhibition-2026', 'Year-End Design Exhibition',
   'A showcase of the best student work from the year.',
   E'TODO: describe the exhibition. What will visitors see, and who is it for?\n\nTODO: add practical details such as entry, dress code or what to bring.',
   '2026-12-19T09:00:00+07:00', '2026-12-19T16:00:00+07:00', 'School Hall',
   '[{"time":"09:00","title":"Doors open"},{"time":"10:00","title":"Opening remarks"},{"time":"13:00","title":"Artist talk"},{"time":"16:00","title":"Closing"}]'::jsonb,
   array['Event Division', 'Creative Division'], 'published'),

  ('poster-workshop-2027', 'Poster Design Workshop',
   'A hands-on session on layout, type and visual hierarchy.',
   'TODO: describe the workshop.',
   '2027-02-06T13:00:00+07:00', null, 'DKV Studio',
   '[]'::jsonb, array['Creative Division'], 'published'),

  ('hari-guru-2026', 'Hari Guru 2026',
   'Our creative tribute to teachers on National Teachers’ Day.',
   E'TODO: describe what the organization did for Hari Guru.\n\nTODO: mention the posters, performances or activities.',
   '2026-11-25T07:30:00+07:00', '2026-11-25T12:00:00+07:00', 'School Courtyard',
   '[]'::jsonb, array['Event Division', 'Documentation Division'], 'published'),

  ('independence-poster-challenge-2026', 'Independence Poster Challenge',
   'A department-wide poster competition for 17 August.',
   'TODO: describe the challenge and the winners.',
   '2026-08-14T08:00:00+07:00', '2026-08-17T15:00:00+07:00', 'DKV Studio',
   '[]'::jsonb, array['Creative Division'], 'published'),

  ('design-jam-2025', 'Design Jam 2025',
   'A one-day sprint where teams answered a single design brief.',
   'TODO: describe the Design Jam.',
   '2025-10-28T09:00:00+07:00', '2025-10-28T17:00:00+07:00', 'Computer Lab 2',
   '[]'::jsonb, array['Event Division'], 'published')
on conflict (slug) do nothing;

insert into public.posts
  (slug, title, description, author, published_at, category, tags, event_id, status)
values
  ('poster-hari-guru-2026', 'Hari Guru 2026 Poster',
   'TODO: describe the idea, the type and the colors behind this poster.',
   'TODO Name', '2026-11-20T10:00:00+07:00', 'poster', array['typography', 'event'],
   (select id from public.events where slug = 'hari-guru-2026'), 'published'),

  ('hari-guru-behind-the-scenes', 'Hari Guru: Behind the Scenes',
   'TODO: a short note about the photos and the day.',
   'TODO Name', '2026-11-26T09:00:00+07:00', 'photography', array['documentation', 'event'],
   (select id from public.events where slug = 'hari-guru-2026'), 'published'),

  ('poster-year-end-exhibition-2026', 'Year-End Exhibition Poster',
   'TODO: describe the poster for the upcoming exhibition.',
   'TODO Name', '2026-11-15T10:00:00+07:00', 'poster', array['typography', 'event'],
   (select id from public.events where slug = 'year-end-design-exhibition-2026'), 'published'),

  ('independence-poster-winner-2026', 'Independence Challenge: Winning Poster',
   'TODO: the winning entry and what made it work.',
   'TODO Name', '2026-08-18T10:00:00+07:00', 'poster', array['competition', 'typography'],
   (select id from public.events where slug = 'independence-poster-challenge-2026'), 'published'),

  ('dekavela-identity-system', 'Dekavela Identity System',
   'TODO: the logo, color and type decisions behind our identity.',
   'TODO Name', '2026-09-05T10:00:00+07:00', 'branding', array['logo', 'identity'],
   null, 'published'),

  ('campus-light-study', 'Campus Light Study',
   'TODO: a photo series on morning light across the campus.',
   'TODO Name', '2026-10-02T10:00:00+07:00', 'photography', array['documentation', 'street'],
   null, 'published'),

  ('editorial-zine-issue-01', 'Zine, Issue 01',
   'TODO: the first printed zine from the department.',
   'TODO Name', '2026-07-10T10:00:00+07:00', 'editorial', array['print', 'typography'],
   null, 'published'),

  ('design-jam-2025-winning-concept', 'Design Jam 2025: Winning Concept',
   'TODO: the winning app concept from Design Jam.',
   'TODO Name', '2025-10-29T10:00:00+07:00', 'ui-ux', array['competition', 'interface'],
   (select id from public.events where slug = 'design-jam-2025'), 'published')
on conflict (slug) do nothing;