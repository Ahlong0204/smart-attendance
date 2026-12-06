-- 스마트 출결·설문 연동 시스템: 1단계 테이블 (여러 번 실행해도 안전합니다)
-- 원칙: 모든 테이블에 RLS를 켜고 공개(anon) 정책은 만들지 않는다.
--       브라우저는 DB에 직접 접근하지 않고, 서버(service_role 키)만 읽고 쓴다.

create extension if not exists pgcrypto;

create table if not exists courses (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  start_date  date not null,
  end_date    date not null,
  days        int  not null check (days >= 1),
  created_at  timestamptz not null default now(),
  check (end_date >= start_date)
);

create table if not exists trainees (
  id            uuid primary key default gen_random_uuid(),
  course_id     uuid not null references courses(id) on delete cascade,
  name          text not null,
  org           text not null,
  phone_last4   text not null check (phone_last4 ~ '^[0-9]{4}$'),
  device_id     text,
  registered_at timestamptz,
  unique (course_id, name, phone_last4)
);

create table if not exists attendance (
  id          uuid primary key default gen_random_uuid(),
  trainee_id  uuid not null references trainees(id) on delete cascade,
  course_id   uuid not null references courses(id) on delete cascade,
  date        date not null,
  type        text not null check (type in ('in', 'out')),
  device_id   text,
  created_at  timestamptz not null default now(),
  unique (trainee_id, date, type)
);

-- 출결 쪽에는 '설문 완료 여부'만 남긴다 (응답 내용 없음)
create table if not exists survey_completions (
  trainee_id   uuid not null references trainees(id) on delete cascade,
  course_id    uuid not null references courses(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (trainee_id, course_id)
);

-- 익명 응답: 이름·연락처·교육생ID 없음, 제출 '날짜'만 (시각 없음)
-- 문항 구성은 4단계(설문)에서 정하므로, 지금은 answers(JSON)에 문항별 응답을 담는다.
create table if not exists survey_responses (
  id             uuid primary key default gen_random_uuid(),
  course_id      uuid not null references courses(id) on delete cascade,
  submitted_date date not null,
  answers        jsonb not null
);

create table if not exists warnings (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null references courses(id) on delete cascade,
  trainee_id  uuid references trainees(id) on delete cascade,
  type        text not null,
  detail      text,
  created_at  timestamptz not null default now()
);

create index if not exists trainees_course_idx   on trainees(course_id);
create index if not exists attendance_course_idx on attendance(course_id, date);
create index if not exists warnings_course_idx   on warnings(course_id);

-- 보안: RLS 켜기 + 정책 없음(= 공개 접근 전부 차단) + 공개 권한 회수 + 서버 권한 부여
do $$
declare t text;
begin
  foreach t in array array['courses','trainees','attendance','survey_completions','survey_responses','warnings']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- ===== 2단계 추가 (여러 번 실행해도 안전) =====
-- 한 과정 안에서 같은 기기를 두 사람이 등록하지 못하게 DB가 직접 막는다 (1기기 1인)
create unique index if not exists trainees_course_device_uq
  on trainees (course_id, device_id) where device_id is not null;

-- ===== 4단계 추가 (여러 번 실행해도 안전) =====
-- 시연 모드: 켜면 '오늘'을 마지막 날로 간주해 퇴교 때 설문을 띄운다 (과정별 스위치)
alter table courses add column if not exists demo_last_day boolean not null default false;
