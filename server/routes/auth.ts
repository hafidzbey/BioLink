import { Router, type Request, type Response } from 'express';
import { eq, or } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db';
import { users } from '../db/schema';
import {
  hashPassword,
  verifyPassword,
  signSession,
  requireAuth,
  getSession,
} from '../auth';

const router = Router();

const usernameSchema = z
  .string()
  .min(3)
  .max(32)
  .regex(/^[a-zA-Z0-9_]+$/, 'Username may only contain letters, numbers, _');

const registerSchema = z.object({
  username: usernameSchema,
  email: z.string().email().max(255),
  password: z.string().min(8).max(100),
  displayName: z.string().min(1).max(80),
});

const loginSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(100),
});

const profileSchema = z.object({
  displayName: z.string().min(1).max(80).optional(),
  bio: z.string().max(200).optional(),
  avatarUrl: z.string().url().max(500).nullable().optional(),
  theme: z
    .enum(['emerald', 'sunset', 'ocean', 'grape', 'mono'])
    .optional(),
});

function publicUser(u: typeof users.$inferSelect) {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    displayName: u.displayName,
    bio: u.bio,
    avatarUrl: u.avatarUrl,
    theme: u.theme,
    profileViews: u.profileViews,
    createdAt: u.createdAt,
  };
}

// POST /api/auth/register
router.post('/register', async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }
  const { username, email, password, displayName } = parsed.data;

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(
      or(eq(users.username, username.toLowerCase()), eq(users.email, email))
    )
    .limit(1);

  if (existing.length > 0) {
    res.status(409).json({ error: 'Username or email already taken.' });
    return;
  }

  const passwordHash = await hashPassword(password);
  const [user] = await db
    .insert(users)
    .values({
      username: username.toLowerCase(),
      email: email.toLowerCase(),
      passwordHash,
      displayName,
    })
    .returning();

  res.status(201).json({ token: signSession(user), user: publicUser(user) });
});

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }
  const { email, password } = parsed.data;

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email.toLowerCase()))
    .limit(1);

  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  res.json({ token: signSession(user), user: publicUser(user) });
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user: publicUser(user) });
});

// PUT /api/auth/profile
router.put('/profile', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }
  const [user] = await db
    .update(users)
    .set(parsed.data)
    .where(eq(users.id, session.userId))
    .returning();
  res.json({ user: publicUser(user) });
});

// GET /api/auth/username-available?username=...
router.get('/username-available', async (req: Request, res: Response) => {
  const username = String(req.query.username ?? '').toLowerCase();
  const parsed = usernameSchema.safeParse(username);
  if (!parsed.success) {
    res.json({ available: false, reason: parsed.error.issues[0].message });
    return;
  }
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, username))
    .limit(1);
  res.json({ available: existing.length === 0 });
});

export default router;
