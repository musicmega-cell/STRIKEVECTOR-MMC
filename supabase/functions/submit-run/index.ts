// Reference Supabase Edge Function for static-hosting deployments (Vercel / Cloudflare Pages)
// Deploy with: supabase functions deploy submit-run

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUBMISSIBLE_MODES = new Set([
  'survival',
  'story',
  'roguelike',
  'coop_survival',
  'coop_story',
  'coop_roguelike',
]);

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return new Response(JSON.stringify({ error: 'Missing authorization token' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser();

  if (authError || !authData.user) {
    return new Response(JSON.stringify({ error: 'Invalid session' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || !SUBMISSIBLE_MODES.has(body.mode)) {
    return new Response(JSON.stringify({ error: 'Invalid run payload' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const score = Math.round(Number(body.score));
  const kills = Math.round(Number(body.kills));
  const maxCombo = Math.round(Number(body.maxCombo));
  const elapsedSeconds = Math.round(Number(body.elapsedSeconds));
  const waveOrStage = Math.round(Number(body.waveOrStage));
  const level = Math.round(Number(body.finalLevel ?? body.level ?? 1));
  const finalDamage = Math.round(Number(body.finalDamage));
  const finalMaxHp = Math.round(Number(body.finalMaxHp));
  const finalArmorPct = Math.round(Number(body.finalArmorPct));

  const boundsValid =
    Number.isFinite(score) &&
    score >= 0 &&
    score <= 50_000_000 &&
    kills >= 0 &&
    kills <= 50_000 &&
    maxCombo >= 0 &&
    maxCombo <= 10_000 &&
    elapsedSeconds >= 1 &&
    elapsedSeconds <= 86_400 &&
    waveOrStage >= 1 &&
    waveOrStage <= 2_000 &&
    level >= 1 &&
    level <= 500 &&
    finalDamage >= 1 &&
    finalDamage <= 50_000 &&
    finalMaxHp >= 50 &&
    finalMaxHp <= 200_000 &&
    finalArmorPct >= 0 &&
    finalArmorPct <= 95;

  const plausible =
    boundsValid &&
    kills <= elapsedSeconds * 8 + 12 &&
    score <= kills * 18_000 + waveOrStage * 6_000 + 2_500 &&
    maxCombo <= kills * 45 + 60 &&
    waveOrStage <= Math.max(3, Math.ceil(elapsedSeconds / 3) + 3);

  if (!plausible) {
    return new Response(JSON.stringify({ error: 'Run rejected by validation checks' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: profile } = await admin
    .from('profiles')
    .select('*')
    .eq('id', authData.user.id)
    .single();

  const nickname = profile?.nickname ?? 'VectorFighter';

  const { data: runRow, error: insertError } = await admin
    .from('leaderboard_runs')
    .insert({
      user_id: authData.user.id,
      nickname,
      mode: body.mode,
      score,
      kills,
      max_combo: maxCombo,
      elapsed_seconds: elapsedSeconds,
      wave_or_stage: waveOrStage,
      level,
      final_damage: finalDamage,
      final_max_hp: finalMaxHp,
      final_armor_pct: finalArmorPct,
      verified: true,
    })
    .select('id')
    .single();

  if (insertError) {
    return new Response(JSON.stringify({ error: 'Failed to store run' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ runId: runRow.id }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
});
