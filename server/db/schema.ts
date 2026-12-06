import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    username: varchar('username', { length: 32 }).notNull(),
    email: varchar('email', { length: 255 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    displayName: varchar('display_name', { length: 80 }).notNull(),
    bio: varchar('bio', { length: 200 }).default('').notNull(),
    avatarUrl: text('avatar_url'),
    theme: varchar('theme', { length: 20 }).default('emerald').notNull(),
    profileViews: integer('profile_views').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    usernameIdx: uniqueIndex('users_username_idx').on(t.username),
    emailIdx: uniqueIndex('users_email_idx').on(t.email),
  })
);

export const links = pgTable(
  'links',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 80 }).notNull(),
    url: text('url').notNull(),
    icon: varchar('icon', { length: 8 }).default('🔗').notNull(),
    position: integer('position').default(0).notNull(),
    clicks: integer('clicks').default(0).notNull(),
    active: boolean('active').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    userPosIdx: index('links_user_position_idx').on(t.userId, t.position),
  })
);

export const linkClicks = pgTable(
  'link_clicks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    linkId: uuid('link_id')
      .notNull()
      .references(() => links.id, { onDelete: 'cascade' }),
    referrer: text('referrer'),
    clickedAt: timestamp('clicked_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    linkTimeIdx: index('link_clicks_link_time_idx').on(
      t.linkId,
      t.clickedAt
    ),
  })
);

export type User = typeof users.$inferSelect;
export type Link = typeof links.$inferSelect;
export type LinkClick = typeof linkClicks.$inferSelect;
