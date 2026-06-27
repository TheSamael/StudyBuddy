import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp, boolean, jsonb } from 'drizzle-orm/pg-core';

// 1. Users table
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  targetExam: text('target_exam').default('JEE Main').notNull(),
  // Chibi Mascot customizer details
  chibiGender: text('chibi_gender').$type<'masculine' | 'feminine' | 'neutral'>().default('neutral').notNull(),
  chibiHat: text('chibi_hat').$type<'none' | 'nerd-glasses' | 'graduation-cap' | 'headbands' | 'flower'>().default('none').notNull(),
  chibiTop: text('chibi_top').$type<'hoodie' | 'tshirt' | 'sweater' | 'jacket'>().default('hoodie').notNull(),
  chibiPants: text('chibi_pants').$type<'jeans' | 'sweatpants' | 'shorts' | 'skirt'>().default('jeans').notNull(),
  chibiShoes: text('chibi_shoes').$type<'sneakers' | 'boots' | 'slippers'>().default('sneakers').notNull(),
  chibiSkinColor: text('chibi_skin_color').default('fair').notNull(),
  chibiHairColor: text('chibi_hair_color').default('#334155').notNull(),
  chibiClothingColor: text('chibi_clothing_color').default('#6366F1').notNull(),
  lastLoginAt: text('last_login_at'),
  onboardingCompleted: boolean('onboarding_completed').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 2. Entries (Journal) table
export const entries = pgTable('entries', {
  id: text('id').primaryKey(), // Using uuid or text id generated on frontend
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  mode: text('mode').$type<'notepad' | 'markdown' | 'drawing'>().default('notepad').notNull(),
  drawingData: text('drawing_data'), // Nullable canvas base64 image
  stressScore: integer('stress_score').notNull(),
  flagged: boolean('flagged').default(false).notNull(),
  createdAt: text('created_at').notNull(), // ISO String YYYY-MM-DD...
});

// 3. Insights table
export const insights = pgTable('insights', {
  id: text('id').primaryKey(),
  entryId: text('entry_id')
    .references(() => entries.id, { onDelete: 'cascade' })
    .notNull(),
  timestamp: text('timestamp').notNull(),
  summary: text('summary').notNull(),
  studyTips: jsonb('study_tips').$type<string[]>().notNull(),
  actionPlan: jsonb('action_plan').$type<string[]>().notNull(),
  isCritical: boolean('is_critical').default(false).notNull(),
  addressMsg: text('address_msg'), // Empathy chat inviter message
});

// 4. Messages (Chat log) table
export const messages = pgTable('messages', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  sender: text('sender').$type<'user' | 'ai'>().notNull(),
  text: text('text').notNull(),
  timestamp: text('timestamp').notNull(),
});

// 5. Daily Mood Logs table
export const moodLogs = pgTable('mood_logs', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  date: text('date').notNull(), // YYYY-MM-DD
  moodScore: integer('mood_score').notNull(),
  note: text('note').notNull(),
  createdAt: text('created_at').notNull(),
});

// 6. Study Materials table
export const studyMaterials = pgTable('study_materials', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  fileType: text('file_type').notNull(), // e.g. "pdf" or "image"
  dataUrl: text('data_url').notNull(), // base64 representation
  summary: text('summary'), // AI generated summary
  createdAt: text('created_at').notNull(),
});

// Relationships
export const usersRelations = relations(users, ({ many }) => ({
  entries: many(entries),
  messages: many(messages),
  moodLogs: many(moodLogs),
  studyMaterials: many(studyMaterials),
}));

export const entriesRelations = relations(entries, ({ one, many }) => ({
  user: one(users, {
    fields: [entries.userId],
    references: [users.id],
  }),
  insights: many(insights),
}));

export const insightsRelations = relations(insights, ({ one }) => ({
  entry: one(entries, {
    fields: [insights.entryId],
    references: [entries.id],
  }),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  user: one(users, {
    fields: [messages.userId],
    references: [users.id],
  }),
}));

export const moodLogsRelations = relations(moodLogs, ({ one }) => ({
  user: one(users, {
    fields: [moodLogs.userId],
    references: [users.id],
  }),
}));

export const studyMaterialsRelations = relations(studyMaterials, ({ one }) => ({
  user: one(users, {
    fields: [studyMaterials.userId],
    references: [users.id],
  }),
}));
