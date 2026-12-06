import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { db, pool } from './db';
import { users, links } from './db/schema';
import { hashPassword } from './auth';

const DEMO_USERNAME = 'demo';

const DEMO_LINKS = [
  { title: 'GitHub', url: 'https://github.com/hafidzbey', icon: '💻' },
  { title: 'Portfolio', url: 'https://abdullohhafidz.web.id', icon: '🌐' },
  { title: 'Twitter / X', url: 'https://x.com', icon: '🐦' },
  { title: 'LinkedIn', url: 'https://linkedin.com', icon: '💼' },
  { title: 'Buy me a coffee', url: 'https://buymeacoffee.com', icon: '☕' },
];

async function seed() {
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, DEMO_USERNAME))
    .limit(1);

  if (existing.length > 0) {
    console.log(`[seed] demo user "${DEMO_USERNAME}" already exists — skipping.`);
    return;
  }

  const passwordHash = await hashPassword('demo12345');
  const [user] = await db
    .insert(users)
    .values({
      username: DEMO_USERNAME,
      email: 'demo@biolink.app',
      passwordHash,
      displayName: 'Demo Creator',
      bio: 'Welcome to BioLink! This is a demo profile — create your own for free.',
      theme: 'emerald',
    })
    .returning();

  await db.insert(links).values(
    DEMO_LINKS.map((l, idx) => ({
      userId: user.id,
      title: l.title,
      url: l.url,
      icon: l.icon,
      position: idx,
    }))
  );

  console.log(
    `[seed] created demo user "${DEMO_USERNAME}" with ${DEMO_LINKS.length} links.`
  );
}

seed()
  .then(() => pool.end())
  .catch(async (err) => {
    console.error('[seed] failed:', err.message);
    await pool.end();
    process.exit(1);
  });
