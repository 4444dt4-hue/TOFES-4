-- 001_institutions_reviews.sql
-- מוסדות, הגשות שאלון, וכרטיסי ציון מחושבים. כולל RLS.
-- עיקרון: קריאה ציבורית רק על מוסדות ציבוריים, ציונים, וביקורות מאומתות ללא פרטים מזהים.

create extension if not exists "pgcrypto";

-- ───────────── הרשאת מנהל: claim בשם is_admin ב-app_metadata של ה-JWT ─────────────
create or replace function public.is_admin() returns boolean
language sql stable as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false);
$$;

-- ───────────── institutions ─────────────
create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  institution_type text not null check (institution_type in ('yeshiva', 'ulpana')),
  city text not null,
  region text,
  has_dormitory boolean not null default true,
  claimed_5_units_policy text,
  -- רקע שנאסף על המוסד (מקורות ציבוריים), מנוהל ידנית בדשבורד. כל פרט עם מקור.
  research_json jsonb not null default '{}'::jsonb,
  -- כרטיס חדש נוצר כלא-ציבורי עד שהמנהל מאשר פרסום.
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  unique (name, city, institution_type)
);

-- ───────────── survey_submissions ─────────────
create table public.survey_submissions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  school_year text not null,                       -- '5787' | '5786' | '5785' | 'older'
  grade_level text not null check (grade_level in ('9', '10', '11', '12')),
  parent_status text not null,                     -- current | moved | graduate | interviews_only
  resident_city text not null,
  is_anonymous boolean not null default true,
  contact_name_opt text,
  contact_phone_opt text,
  contact_email_opt text,
  -- תשובות לפי מזהה שאלה. ללא שדות קשר. q46 (הערות פרטיות) נשמר כאן ואינו נחשף לציבור.
  answers_json jsonb not null,
  questionnaire_version text not null default '1.0.0',
  moderation_status text not null default 'pending'
    check (moderation_status in ('pending', 'verified', 'flagged', 'hidden')),
  -- אישור ידני של ציטוט q45 לפרסום.
  quote_approved boolean not null default false,
  created_at timestamptz not null default now(),
  -- אם ההורה אנונימי, אין להחזיק פרטי קשר.
  constraint anonymous_has_no_contact check (
    not is_anonymous
    or (contact_name_opt is null and contact_phone_opt is null and contact_email_opt is null)
  ),
  constraint answers_is_object check (jsonb_typeof(answers_json) = 'object'),
  constraint answers_no_contact_keys check (not (answers_json ?| array['q01', 'q02', 'q03']))
);

create index survey_submissions_institution_idx on public.survey_submissions (institution_id, moderation_status);

-- ───────────── institution_scorecards (טבלה מחושבת) ─────────────
-- נכתבת על ידי job בצד שרת (src/lib/scoring.ts) אחרי כל שינוי סטטוס אימות.
-- טבלה ולא View: המשקולות והלוגיקה נמצאות ב-TypeScript, ולכל ציון נשמרת גרסת הקונפיג.
create table public.institution_scorecards (
  institution_id uuid primary key references public.institutions (id) on delete cascade,
  submissions_count integer not null default 0,
  verified_count integer not null default 0,
  low_confidence boolean not null default true,
  confidence_level text not null default 'none' check (confidence_level in ('none', 'low', 'medium', 'high')),
  -- כל הציונים null כשיש מדגם קטן (low_confidence). 0–100.
  x_promise_score numeric(5, 2) check (x_promise_score between 0 and 100),
  y_reality_score numeric(5, 2) check (y_reality_score between 0 and 100),
  -- gap = Y - X. שלילי: המציאות נמוכה מההבטחה. חיובי: גבוהה ממנה. טווח -100..100.
  xy_gap_score numeric(6, 2) check (xy_gap_score between -100 and 100),
  stars numeric(2, 1) check (stars between 1 and 5),
  -- 0 = כל הקשיים נקודתיים (צוות/שכבה), 1 = כולם מערכתיים (הנהלה).
  systemic_vs_staff_ratio numeric(4, 3) check (systemic_vs_staff_ratio between 0 and 1),
  filtering_integrity_score numeric(5, 2) check (filtering_integrity_score between 0 and 100),
  cost_transparency_score numeric(5, 2) check (cost_transparency_score between 0 and 100),
  academics_5u_reality_score numeric(5, 2) check (academics_5u_reality_score between 0 and 100),
  metric_scores jsonb not null default '{}'::jsonb,
  unverified_signal_count integer not null default 0,
  scoring_config_version text not null,
  computed_at timestamptz not null default now()
);

-- ───────────── תצוגה ציבורית של ביקורות מאומתות, ללא פרטים מזהים ─────────────
-- ללא resident_city, contact_*, ללא q45 (ציטוט מוגש רק דרך quote_approved) וללא q46 (פרטי).
create view public.public_verified_reviews as
select
  s.id,
  s.institution_id,
  s.school_year,
  s.grade_level,
  s.parent_status,
  s.answers_json - array['q01', 'q02', 'q03', 'q45', 'q46'] as answers_json,
  case when s.quote_approved then s.answers_json ->> 'q45' else null end as approved_quote,
  s.created_at
from public.survey_submissions s
join public.institutions i on i.id = s.institution_id and i.is_public
where s.moderation_status = 'verified';

-- ───────────── RLS ─────────────
alter table public.institutions enable row level security;
alter table public.survey_submissions enable row level security;
alter table public.institution_scorecards enable row level security;

-- institutions: ציבור רואה רק מוסדות שפורסמו; מנהל רואה ומנהל הכול.
create policy institutions_public_read on public.institutions
  for select to anon, authenticated using (is_public);
create policy institutions_admin_all on public.institutions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- survey_submissions: הגשה מותרת לציבור (דרך API/Server Action), רק כ"ממתינה" ולא כמאושרת.
-- אין SELECT לציבור: פרטי הקשר וההערות הפרטיות לעולם לא נקראים בצד לקוח.
create policy submissions_public_insert on public.survey_submissions
  for insert to anon, authenticated
  with check (moderation_status = 'pending' and quote_approved = false);
create policy submissions_admin_all on public.survey_submissions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- scorecards: ציבור רואה רק כרטיסי מוסדות שפורסמו. כתיבה: מנהל / service role בלבד.
create policy scorecards_public_read on public.institution_scorecards
  for select to anon, authenticated
  using (exists (select 1 from public.institutions i where i.id = institution_id and i.is_public));
create policy scorecards_admin_all on public.institution_scorecards
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- הרשאות טבלה: אין גישת SELECT ל-anon על survey_submissions בכלל, והתצוגה הציבורית נגישה רק דרך ה-view.
revoke all on public.survey_submissions from anon, authenticated;
grant insert on public.survey_submissions to anon, authenticated;
grant select, update, delete on public.survey_submissions to authenticated; -- מוגבל ל-admin על ידי RLS
grant select on public.public_verified_reviews to anon, authenticated;
