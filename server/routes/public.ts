import { Router, type Request, type Response } from 'express';
import { asc, eq, sql } from 'drizzle-orm';
import QRCode from 'qrcode';
import { db } from '../db';
import { users, links } from '../db/schema';

const router = Router();

// GET /api/u/:username — public profile + active links (no auth)
router.get('/u/:username', async (req: Request, res: Response) => {
  const username = req.params.username.toLowerCase();
  const [user] = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      bio: users.bio,
      avatarUrl: users.avatarUrl,
      theme: users.theme,
    })
    .from(users)
    .where(eq(users.username, username))
    .limit(1);

  if (!user) {
    res.status(404).json({ error: 'Profile not found.' });
    return;
  }

  const userLinks = await db
    .select({
      id: links.id,
      title: links.title,
      url: links.url,
      icon: links.icon,
    })
    .from(links)
    .where(sql`${links.userId} = ${user.id} AND ${links.active} = true`)
    .orderBy(asc(links.position));

  res.json({ user, links: userLinks });
});

// POST /api/track/view/:username — increment profile views
router.post('/track/view/:username', async (req: Request, res: Response) => {
  const username = req.params.username.toLowerCase();
  await db
    .update(users)
    .set({ profileViews: sql`${users.profileViews} + 1` })
    .where(eq(users.username, username));
  res.status(204).end();
});

// POST /api/track/click/:linkId — record a link click + increment counter
router.post('/track/click/:linkId', async (req: Request, res: Response) => {
  const linkId = req.params.linkId;
  const referrer = req.get('referer') ?? null;

  const [link] = await db
    .select({ id: links.id })
    .from(links)
    .where(eq(links.id, linkId))
    .limit(1);
  if (!link) {
    res.status(404).json({ error: 'Link not found.' });
    return;
  }

  await db
    .update(links)
    .set({ clicks: sql`${links.clicks} + 1` })
    .where(eq(links.id, linkId));

  const { linkClicks } = await import('../db/schema');
  await db.insert(linkClicks).values({ linkId, referrer });

  res.status(204).end();
});

// GET /api/qr/:username — QR code PNG of the public profile
router.get('/qr/:username', async (req: Request, res: Response) => {
  const username = req.params.username.toLowerCase();
  const [user] = await db
    .select({ username: users.username })
    .from(users)
    .where(eq(users.username, username))
    .limit(1);
  if (!user) {
    res.status(404).json({ error: 'Profile not found.' });
    return;
  }

  const publicUrl = process.env.PUBLIC_URL ?? 'http://localhost:5173';
  const target = `${publicUrl.replace(/\/$/, '')}/u/${user.username}`;

  const png = await QRCode.toBuffer(target, {
    type: 'png',
    width: 512,
    margin: 2,
    color: { dark: '#102e20', light: '#ffffff' },
  });

  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(png);
});

export default router;
