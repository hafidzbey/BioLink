import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { api, getToken, setToken, type User, type Link as LinkT, type Analytics } from '../lib/api';

const THEMES = ['emerald', 'sunset', 'ocean', 'grape', 'mono'] as const;

const CHART_COLORS = ['#256a44', '#46c08a', '#7bd9ad', '#0ea5e9', '#f59e0b', '#a855f7'];

export default function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [links, setLinks] = useState<LinkT[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Link form
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [icon, setIcon] = useState('🔗');

  // Profile form
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    displayName: '',
    bio: '',
    avatarUrl: '',
    theme: 'emerald',
  });

  const loadAll = useCallback(async () => {
    try {
      const [me, linkData, stats] = await Promise.all([
        api.me(),
        api.listLinks(),
        api.analytics(),
      ]);
      setUser(me.user);
      setLinks(linkData.links);
      setAnalytics(stats);
      setProfileForm({
        displayName: me.user.displayName,
        bio: me.user.bio,
        avatarUrl: me.user.avatarUrl ?? '',
        theme: me.user.theme,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!getToken()) {
      navigate('/login');
      return;
    }
    loadAll();
  }, [loadAll, navigate]);

  async function addLink(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    let normalized = url.trim();
    if (normalized && !/^(https?:|mailto:|tel:)/.test(normalized)) {
      normalized = `https://${normalized}`;
    }
    try {
      const { link } = await api.createLink({
        title: title.trim(),
        url: normalized,
        icon: icon || '🔗',
      });
      setLinks((prev) => [...prev, link]);
      setTitle('');
      setUrl('');
      setIcon('🔗');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add link.');
    }
  }

  async function removeLink(id: string) {
    try {
      await api.deleteLink(id);
      setLinks((prev) => prev.filter((l) => l.id !== id));
    } catch {
      setError('Failed to delete link.');
    }
  }

  async function toggleActive(link: LinkT) {
    try {
      const { link: updated } = await api.updateLink(link.id, {
        active: !link.active,
      });
      setLinks((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
    } catch {
      setError('Failed to update link.');
    }
  }

  async function move(index: number, direction: -1 | 1) {
    const next = [...links];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setLinks(next);
    try {
      const { links: reordered } = await api.reorderLinks(next.map((l) => l.id));
      setLinks(reordered);
    } catch {
      setError('Failed to reorder.');
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const { user: updated } = await api.updateProfile({
        displayName: profileForm.displayName,
        bio: profileForm.bio,
        avatarUrl: profileForm.avatarUrl.trim() || null,
        theme: profileForm.theme,
      });
      setUser(updated);
      setEditingProfile(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.');
    }
  }

  function logout() {
    setToken(null);
    navigate('/');
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-gray-500">
        Loading your dashboard…
      </div>
    );
  }

  const publicUrl = `${window.location.origin}/u/${user?.username ?? ''}`;
  const totalClicks = links.reduce((sum, l) => sum + l.clicks, 0);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top bar */}
      <header className="border-b border-gray-100 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link to="/" className="font-display text-xl font-extrabold text-brand-600">
            BioLink
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <a
              href={`/u/${user?.username}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-gray-200 px-4 py-2 font-medium text-gray-700 hover:border-brand-300"
            >
              View public page ↗
            </a>
            <button
              onClick={logout}
              className="rounded-xl px-3 py-2 font-medium text-gray-500 hover:text-red-600"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        {error && (
          <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Profile card */}
        <section className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-100 text-2xl font-bold text-brand-600">
                {user?.displayName?.[0]?.toUpperCase() ?? '?'}
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-gray-900">
                  {user?.displayName}
                </h2>
                <p className="text-sm text-gray-500">@{user?.username}</p>
              </div>
            </div>
            <button
              onClick={() => setEditingProfile((v) => !v)}
              className="self-start rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:border-brand-300"
            >
              {editingProfile ? 'Cancel' : 'Edit profile'}
            </button>
          </div>

          {/* Profile stats */}
          <div className="mt-5 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl bg-gray-50 p-3">
              <div className="font-display text-2xl font-bold text-gray-900">
                {user?.profileViews ?? 0}
              </div>
              <div className="text-xs text-gray-500">Views</div>
            </div>
            <div className="rounded-2xl bg-gray-50 p-3">
              <div className="font-display text-2xl font-bold text-gray-900">
                {totalClicks}
              </div>
              <div className="text-xs text-gray-500">Clicks</div>
            </div>
            <div className="rounded-2xl bg-gray-50 p-3">
              <div className="font-display text-2xl font-bold text-gray-900">
                {links.length}
              </div>
              <div className="text-xs text-gray-500">Links</div>
            </div>
          </div>

          {/* Edit profile form */}
          {editingProfile && (
            <form onSubmit={saveProfile} className="mt-5 space-y-3 border-t border-gray-100 pt-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={profileForm.displayName}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, displayName: e.target.value })
                  }
                  placeholder="Display name"
                  className="rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:border-brand-400"
                />
                <input
                  value={profileForm.avatarUrl}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, avatarUrl: e.target.value })
                  }
                  placeholder="Avatar URL (optional)"
                  className="rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:border-brand-400"
                />
              </div>
              <textarea
                value={profileForm.bio}
                onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                placeholder="Short bio (max 200 chars)"
                maxLength={200}
                rows={2}
                className="w-full rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:border-brand-400"
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-gray-600">Theme:</span>
                {THEMES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setProfileForm({ ...profileForm, theme: t })}
                    className={`theme-${t} rounded-xl border px-3 py-1.5 text-sm capitalize ${
                      profileForm.theme === t
                        ? 'border-brand-500 ring-2 ring-brand-100'
                        : 'border-gray-200'
                    }`}
                  >
                    <span className="mr-1 inline-block h-3 w-3 rounded-full bg-[var(--accent)]" />
                    {t}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                className="rounded-xl bg-brand-500 px-6 py-2.5 font-semibold text-white hover:bg-brand-600"
              >
                Save profile
              </button>
            </form>
          )}
        </section>

        {/* Analytics charts */}
        {analytics && (
          <section className="mt-6 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-gray-900">
                  Analytics
                </h3>
                <p className="text-sm text-gray-600">
                  Click-through rate {analytics.totals.ctr}% ·{' '}
                  {analytics.totals.clicks7d} clicks in the last 7 days
                </p>
              </div>
              <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-700">
                Last 14 days
              </span>
            </div>

            <div className="mt-5 grid gap-6 lg:grid-cols-3">
              {/* Clicks over time */}
              <div className="lg:col-span-2">
                <h4 className="text-sm font-semibold text-gray-700">
                  Clicks over time
                </h4>
                <div className="mt-2 h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={analytics.clicksByDay}>
                      <defs>
                        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#256a44" stopOpacity={0.35} />
                          <stop offset="100%" stopColor="#256a44" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 10 }}
                        tickFormatter={(v: string) => v.slice(5)}
                      />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="clicks"
                        stroke="#256a44"
                        strokeWidth={2}
                        fill="url(#bg)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Referrers */}
              <div>
                <h4 className="text-sm font-semibold text-gray-700">
                  Traffic sources
                </h4>
                {analytics.referrers.length === 0 ? (
                  <p className="mt-6 text-sm text-gray-400">
                    No click data yet.
                  </p>
                ) : (
                  <div className="mt-2 h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics.referrers}
                          dataKey="count"
                          nameKey="referrer"
                          innerRadius={45}
                          outerRadius={75}
                          paddingAngle={3}
                        >
                          {analytics.referrers.map((_, i) => (
                            <Cell
                              key={i}
                              fill={CHART_COLORS[i % CHART_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            {/* Top links */}
            {analytics.topLinks.some((l) => l.clicks > 0) && (
              <div className="mt-6">
                <h4 className="text-sm font-semibold text-gray-700">
                  Top links by clicks
                </h4>
                <div className="mt-2 h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analytics.topLinks.map((l) => ({
                        name: l.title,
                        clicks: l.clicks,
                      }))}
                      layout="vertical"
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={120}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip />
                      <Bar dataKey="clicks" fill="#256a44" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Share + QR */}
        <section className="mt-6 grid gap-6 lg:grid-cols-[1fr_auto]">
          <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
            <h3 className="font-display text-lg font-bold text-gray-900">
              Share your page
            </h3>
            <p className="mt-1 text-sm text-gray-600">
              One link for all your content.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <input
                readOnly
                value={publicUrl}
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm text-gray-700"
              />
              <button
                onClick={() => navigator.clipboard.writeText(publicUrl)}
                className="shrink-0 rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-600"
              >
                Copy
              </button>
            </div>
          </div>
          <div className="flex flex-col items-center rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
            <img
              src={api.qrUrl(user?.username ?? '')}
              alt="QR code"
              className="h-32 w-32 rounded-xl border border-gray-100"
            />
            <a
              href={api.qrUrl(user?.username ?? '')}
              download={`biolink-${user?.username}.png`}
              className="mt-3 text-sm font-medium text-brand-600 hover:underline"
            >
              Download QR
            </a>
          </div>
        </section>

        {/* Links manager */}
        <section className="mt-6 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
          <h3 className="font-display text-lg font-bold text-gray-900">Your links</h3>

          <form onSubmit={addLink} className="mt-4 grid gap-3 sm:grid-cols-[64px_1fr_2fr_auto]">
            <input
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              className="rounded-xl border border-gray-200 px-2 py-2.5 text-center text-xl outline-none focus:border-brand-400"
              maxLength={2}
              aria-label="Icon"
            />
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title"
              className="rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:border-brand-400"
            />
            <input
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              className="rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:border-brand-400"
            />
            <button
              type="submit"
              className="rounded-xl bg-brand-500 px-6 py-2.5 font-semibold text-white hover:bg-brand-600"
            >
              Add
            </button>
          </form>

          <ul className="mt-5 space-y-3">
            {links.length === 0 && (
              <li className="rounded-2xl border border-dashed border-gray-200 p-6 text-center text-sm text-gray-500">
                No links yet. Add your first one above!
              </li>
            )}
            {links.map((link, idx) => (
              <li
                key={link.id}
                className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-gray-50/50 p-4"
              >
                <div className="flex flex-col">
                  <button
                    onClick={() => move(idx, -1)}
                    disabled={idx === 0}
                    className="text-xs text-gray-400 hover:text-brand-600 disabled:opacity-30"
                    aria-label="Move up"
                  >
                    ▲
                  </button>
                  <button
                    onClick={() => move(idx, 1)}
                    disabled={idx === links.length - 1}
                    className="text-xs text-gray-400 hover:text-brand-600 disabled:opacity-30"
                    aria-label="Move down"
                  >
                    ▼
                  </button>
                </div>
                <span className="text-2xl">{link.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-gray-900">
                    {link.title}
                  </div>
                  <div className="truncate text-sm text-gray-500">{link.url}</div>
                </div>
                <div className="text-right text-sm text-gray-500">
                  {link.clicks} clicks
                </div>
                <button
                  onClick={() => toggleActive(link)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                    link.active
                      ? 'bg-brand-100 text-brand-700'
                      : 'bg-gray-200 text-gray-500'
                  }`}
                >
                  {link.active ? 'Active' : 'Hidden'}
                </button>
                <button
                  onClick={() => removeLink(link.id)}
                  className="rounded-lg px-2.5 py-1 text-xs font-medium text-red-500 hover:bg-red-50"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
