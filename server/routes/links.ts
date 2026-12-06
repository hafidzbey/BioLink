import { Router, type Request, type Response } from 'express';
import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db';
import { links } from '../db/schema';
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
