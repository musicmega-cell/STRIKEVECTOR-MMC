import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  nickname: text('nickname').notNull(),
  lifetimeKills: integer('lifetime_kills').notNull().default(0),
  bestCombo: integer('best_combo').notNull().default(0),
  survivalBestTime: integer('survival_best_time').notNull().default(0),
  survivalBestKills: integer('survival_best_kills').notNull().default(0),
  survivalBestWave: integer('survival_best_wave').notNull().default(0),
  storyBestStage: integer('story_best_stage').notNull().default(0),
  roguelikeBestStage: integer('roguelike_best_stage').notNull().default(0),
  roguelikeBestLevel: integer('roguelike_best_level').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const leaderboardRuns = pgTable('leaderboard_runs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  nickname: text('nickname').notNull(),
  mode: text('mode').notNull(),
  score: integer('score').notNull(),
  kills: integer('kills').notNull(),
  maxCombo: integer('max_combo').notNull(),
  elapsedSeconds: integer('elapsed_seconds').notNull(),
  waveOrStage: integer('wave_or_stage').notNull(),
  level: integer('level').notNull().default(1),
  finalDamage: integer('final_damage').notNull(),
  finalMaxHp: integer('final_max_hp').notNull(),
  finalArmorPct: integer('final_armor_pct').notNull(),
  verified: boolean('verified').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  runs: many(leaderboardRuns),
}));

export const leaderboardRunsRelations = relations(leaderboardRuns, ({ one }) => ({
  player: one(users, {
    fields: [leaderboardRuns.userId],
    references: [users.id],
  }),
}));
