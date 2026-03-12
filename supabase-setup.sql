-- ============================================================
-- FRISSON LIFESTYLE DATABASE SETUP
-- Run this in Supabase SQL Editor (one time only)
-- Dashboard → SQL Editor → New Query → Paste → Run
-- ============================================================

-- 1. Logged Activities (your daily frisson entries)
create table if not exists logged_activities (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  frisson integer not null check (frisson >= 1 and frisson <= 10),
  category text not null default 'Custom',
  icon text not null default '⚡',
  date date not null,
  notes text default '',
  library_id bigint,
  created_at timestamptz default now()
);

-- 2. Custom Activities (user-created library items)
create table if not exists custom_activities (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  description text default '',
  frisson integer not null check (frisson >= 1 and frisson <= 10),
  category text not null,
  icon text not null default '⚡',
  created_at timestamptz default now()
);

-- 3. Custom Categories
create table if not exists custom_categories (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  colour text not null default '#c17f3e',
  icon text not null default '📌',
  created_at timestamptz default now()
);

-- 4. User Preferences (onboarding state, settings)
create table if not exists user_preferences (
  user_id uuid references auth.users(id) on delete cascade primary key,
  seen_dashboard_tour boolean default false,
  seen_library_tour boolean default false,
  weekly_target integer default 15,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- This ensures each user can only see their own data
-- ============================================================

-- Enable RLS on all tables
alter table logged_activities enable row level security;
alter table custom_activities enable row level security;
alter table custom_categories enable row level security;
alter table user_preferences enable row level security;

-- Logged Activities: users can only CRUD their own
create policy "Users can view own logged activities"
  on logged_activities for select using (auth.uid() = user_id);
create policy "Users can insert own logged activities"
  on logged_activities for insert with check (auth.uid() = user_id);
create policy "Users can delete own logged activities"
  on logged_activities for delete using (auth.uid() = user_id);

-- Custom Activities: users can only CRUD their own
create policy "Users can view own custom activities"
  on custom_activities for select using (auth.uid() = user_id);
create policy "Users can insert own custom activities"
  on custom_activities for insert with check (auth.uid() = user_id);

-- Custom Categories: users can only CRUD their own
create policy "Users can view own custom categories"
  on custom_categories for select using (auth.uid() = user_id);
create policy "Users can insert own custom categories"
  on custom_categories for insert with check (auth.uid() = user_id);

-- User Preferences: users can only CRUD their own
create policy "Users can view own preferences"
  on user_preferences for select using (auth.uid() = user_id);
create policy "Users can insert own preferences"
  on user_preferences for insert with check (auth.uid() = user_id);
create policy "Users can update own preferences"
  on user_preferences for update using (auth.uid() = user_id);

-- ============================================================
-- INDEXES for performance
-- ============================================================
create index if not exists idx_logged_activities_user_date
  on logged_activities(user_id, date);
create index if not exists idx_custom_activities_user
  on custom_activities(user_id);
create index if not exists idx_custom_categories_user
  on custom_categories(user_id);
