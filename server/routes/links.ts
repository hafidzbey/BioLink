import { Router, type Request, type Response } from 'express';
import { and, asc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db';
import { links, linkClicks, users } from '../db/schema';
import { requireAuth, getSession } from '../auth';

const router = Router();

const createLinkSchema = z.object({
  title: z.string().min(1).max(80),
  url: z
    .string()
    .max(500)
    .refine(
      (v) => /^https?:\/\//.test(v) || /^(mailto|tel):/.test(v),
      'URL must start with http://, https://, mailto: or tel:'
    ),
  icon: z.string().max(8).optional(),
});

const updateLinkSchema = z.object({
  title: z.string().min(1).max(80).optional(),
  url: z
    .string()
    .max(500)
    .refine(
      (v) => /^https?:\/\//.test(v) || /^(mailto|tel):/.test(v),
      'URL must start with http://, https://, mailto: or tel:'
    )
    .optional(),
  icon: z.string().max(8).optional(),
  active: z.boolean().optional(),
});

const reorderSchema = z.object({
  order: z.array(z.string().uuid()),
});

// GET /api/links — list current user's links
router.get('/', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const rows = await db
    .select()
    .from(links)
    .where(eq(links.userId, session.userId))
    .orderBy(asc(links.position));
  res.json({ links: rows });
});

// GET /api/links/analytics — dashboard KPIs + charts (define before :id routes)
router.get('/analytics', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const userId = session.userId;

  // Totals
  const [totals] = await db
    .select({
      totalLinks: sql<number>`count(*)::int`,
      activeLinks: sql<number>`count(*) FILTER (WHERE ${links.active} = true)::int`,
      totalClicks: sql<number>`COALESCE(sum(${links.clicks}), 0)::int`,
    })
    .from(links)
    .where(eq(links.userId, userId));

  const [profile] = await db
    .select({ profileViews: users.profileViews })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  // Clicks in the last 7 days
  const [recent] = await db
    .select({
      clicks7d: sql<number>`count(*)::int`,
    })
    .from(linkClicks)
    .innerJoin(links, eq(links.id, linkClicks.linkId))
    .where(
      sql`${links.userId} = ${userId} AND ${linkClicks.clickedAt} >= now() - interval '7 days'`
    );

  // Clicks per day, last 14 days (continuous series)
  const raw = await db.execute<{ day: string; clicks: number }>(sql`
    SELECT to_char(${linkClicks.clickedAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
           count(*)::int AS clicks
    FROM ${linkClicks}
    INNER JOIN ${links} ON ${links.id} = ${linkClicks.linkId}
    WHERE ${links.userId} = ${userId}
      AND ${linkClicks.clickedAt} >= (now() - interval '13 days')::date
    GROUP BY day
    ORDER BY day
  `);

  const byDay = new Map<string, number>();
  for (const row of raw.rows) byDay.set(row.day, Number(row.clicks));
  const clicksByDay: { date: string; clicks: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    const iso = d.toISOString().slice(0, 10);
    clicksByDay.push({ date: iso, clicks: byDay.get(iso) ?? 0 });
  }

  // Top links by clicks
  const topLinks = await db
    .select({ title: links.title, clicks: links.clicks, icon: links.icon })
    .from(links)
    .where(eq(links.userId, userId))
    .orderBy(sql`${links.clicks} DESC`)
    .limit(6);

  // Referrer breakdown
  const refRaw = await db.execute<{ referrer: string; count: number }>(sql`
    SELECT COALESCE(NULLIF(${linkClicks.referrer}, ''), 'Direct') AS referrer,
           count(*)::int AS count
    FROM ${linkClicks}
    INNER JOIN ${links} ON ${links.id} = ${linkClicks.linkId}
    WHERE ${links.userId} = ${userId}
    GROUP BY referrer
    ORDER BY count DESC
    LIMIT 6
  `);
  const referrers = refRaw.rows.map((r) => ({
    referrer: r.referrer,
    count: Number(r.count),
  }));

  const profileViews = profile?.profileViews ?? 0;
  const totalClicks = totals?.totalClicks ?? 0;
  const ctr = profileViews > 0 ? Math.round((totalClicks / profileViews) * 1000) / 10 : 0;

  res.json({
    totals: {
      profileViews,
      totalClicks,
      totalLinks: totals?.totalLinks ?? 0,
      activeLinks: totals?.activeLinks ?? 0,
      clicks7d: recent?.clicks7d ?? 0,
      ctr,
    },
    clicksByDay,
    topLinks,
    referrers,
  });
});

// POST /api/links — create a link
router.post('/', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const parsed = createLinkSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }

  const existing = await db
    .select({ id: links.id })
    .from(links)
    .where(eq(links.userId, session.userId));
  const position = existing.length;

  const [link] = await db
    .insert(links)
    .values({
      userId: session.userId,
      title: parsed.data.title,
      url: parsed.data.url,
      icon: parsed.data.icon ?? '🔗',
      position,
    })
    .returning();

  res.status(201).json({ link });
});

// PUT /api/links/reorder — reorder links (define before :id route)
router.put('/reorder', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const parsed = reorderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid order payload.' });
    return;
  }
  const { order } = parsed.data;

  await Promise.all(
    order.map((linkId, idx) =>
      db
        .update(links)
        .set({ position: idx })
        .where(and(eq(links.id, linkId), eq(links.userId, session.userId)))
    )
  );

  const rows = await db
    .select()
    .from(links)
    .where(eq(links.userId, session.userId))
    .orderBy(asc(links.position));
  res.json({ links: rows });
});

// PUT /api/links/:id — update a link
router.put('/:id', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const parsed = updateLinkSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }
  const [link] = await db
    .update(links)
    .set(parsed.data)
    .where(and(eq(links.id, req.params.id), eq(links.userId, session.userId)))
    .returning();
  if (!link) {
    res.status(404).json({ error: 'Link not found.' });
    return;
  }
  res.json({ link });
});

// DELETE /api/links/:id — delete a link
router.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const [link] = await db
    .delete(links)
    .where(and(eq(links.id, req.params.id), eq(links.userId, session.userId)))
    .returning({ id: links.id });
  if (!link) {
    res.status(404).json({ error: 'Link not found.' });
    return;
  }
  res.json({ deleted: link.id });
});

export default router;
