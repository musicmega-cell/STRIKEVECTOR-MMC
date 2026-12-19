-- STRIKEVECTOR Static-Hosting Supabase Schema & Leaderboard Migration
-- Target: PostgreSQL 15+ (Supabase)

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL CHECK (char_length(nickname) BETWEEN 2 AND 20 AND nickname ~ '^[a-zA-Z0-9 _-]+$'),
  lifetime_kills INTEGER NOT NULL DEFAULT 0 CHECK (lifetime_kills >= 0),
  best_combo INTEGER NOT NULL DEFAULT 0 CHECK (best_combo >= 0),
  survival_best_time INTEGER NOT NULL DEFAULT 0 CHECK (survival_best_time >= 0),
  survival_best_kills INTEGER NOT NULL DEFAULT 0 CHECK (survival_best_kills >= 0),
  survival_best_wave INTEGER NOT NULL DEFAULT 0 CHECK (survival_best_wave >= 0),
  story_best_stage INTEGER NOT NULL DEFAULT 0 CHECK (story_best_stage >= 0),
  roguelike_best_stage INTEGER NOT NULL DEFAULT 0 CHECK (roguelike_best_stage >= 0),
  roguelike_best_level INTEGER NOT NULL DEFAULT 0 CHECK (roguelike_best_level >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.leaderboard_runs (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('survival', 'story', 'roguelike', 'coop_survival', 'coop_story', 'coop_roguelike')),
  score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 50000000),
  kills INTEGER NOT NULL CHECK (kills BETWEEN 0 AND 50000),
  max_combo INTEGER NOT NULL CHECK (max_combo BETWEEN 0 AND 10000),
  elapsed_seconds INTEGER NOT NULL CHECK (elapsed_seconds BETWEEN 1 AND 86400),
  wave_or_stage INTEGER NOT NULL CHECK (wave_or_stage BETWEEN 1 AND 2000),
  level INTEGER NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 500),
  final_damage INTEGER NOT NULL CHECK (final_damage BETWEEN 1 AND 50000),
  final_max_hp INTEGER NOT NULL CHECK (final_max_hp BETWEEN 50 AND 200000),
  final_armor_pct INTEGER NOT NULL CHECK (final_armor_pct BETWEEN 0 AND 95),
  verified BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_runs_survival_time
  ON public.leaderboard_runs (mode, elapsed_seconds DESC, score DESC);

CREATE INDEX IF NOT EXISTS idx_runs_survival_kills
  ON public.leaderboard_runs (mode, kills DESC, score DESC);

CREATE INDEX IF NOT EXISTS idx_runs_stage
  ON public.leaderboard_runs (mode, wave_or_stage DESC, score DESC);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaderboard_runs ENABLE ROW LEVEL SECURITY;

-- Public read access to non-PII profiles & verified leaderboard entries
CREATE POLICY "Public profiles are readable"
  ON public.profiles FOR SELECT
  USING (true);

CREATE POLICY "Users can update own nickname"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Verified leaderboard runs are publicly readable"
  ON public.leaderboard_runs FOR SELECT
  USING (verified = true);

-- Direct client inserts into leaderboard_runs are intentionally disallowed;
-- clients submit runs exclusively through the submit-run Edge Function.
