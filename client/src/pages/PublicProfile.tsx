import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, type PublicProfile } from '../lib/api';

const QR_SIZE = 96;

export default function PublicProfile() {
  const { username } = useParams<{ username: string }>();
  const [data, setData] = useState<PublicProfile | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!username) return;
    let cancelled = false;
    (async () => {
      try {
        const profile = await api.publicProfile(username);
        if (cancelled) return;
        setData(profile);
        api.trackView(username);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Profile not found.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [username]);

  async function handleClick(linkId: string, url: string) {
    api.trackClick(linkId);
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  async function copyLink() {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-gray-500">
        Loading profile…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-50 px-6 text-center">
        <div className="text-5xl">🔍</div>
        <h1 className="font-display text-2xl font-bold text-gray-900">
          Profile not found
        </h1>
        <p className="text-gray-600">{error || 'This BioLink does not exist.'}</p>
        <a
          href="/"
          className="rounded-xl bg-brand-500 px-6 py-2.5 font-semibold text-white hover:bg-brand-600"
        >
          Create your own
        </a>
      </div>
    );
  }

  const { user, links } = data;
  const themeClass = `theme-${user.theme}`;

  return (
    <div className={`${themeClass} min-h-screen bg-gray-50`}>
      <div className="mx-auto max-w-lg px-6 py-12">
        {/* Header */}
        <div className="flex flex-col items-center text-center">
          {user.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.displayName}
              className="h-24 w-24 rounded-full object-cover ring-4 ring-[var(--accent-soft)]"
            />
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[var(--accent)] text-3xl font-bold text-white">
              {user.displayName?.[0]?.toUpperCase()}
            </div>
          )}
          <h1 className="font-display mt-4 text-2xl font-extrabold text-gray-900">
            {user.displayName}
          </h1>
          <p className="text-sm text-gray-500">@{user.username}</p>
          {user.bio && (
            <p className="mt-3 max-w-sm text-gray-600">{user.bio}</p>
          )}
        </div>

        {/* Actions */}
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            onClick={copyLink}
            className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:border-brand-300"
          >
            {copied ? '✓ Copied!' : 'Copy link'}
          </button>
          <a
            href={`/api/qr/${user.username}`}
            download={`biolink-${user.username}.png`}
            className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:border-brand-300"
          >
            QR code ↓
          </a>
        </div>

        {/* Links */}
        <div className="mt-8 space-y-3">
          {links.length === 0 && (
            <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-6 text-center text-sm text-gray-500">
              No links yet.
            </div>
          )}
          {links.map((link) => (
            <button
              key={link.id}
              onClick={() => handleClick(link.id, link.url)}
              className="link-button flex w-full items-center gap-3 rounded-2xl border border-gray-100 bg-white p-4 text-left shadow-sm"
            >
              <span className="text-2xl">{link.icon}</span>
              <span className="flex-1 font-medium text-gray-900">
                {link.title}
              </span>
              <span className="text-gray-400">→</span>
            </button>
          ))}
        </div>

        {/* QR small preview */}
        <div className="mt-10 flex flex-col items-center">
          <img
            src={api.qrUrl(user.username)}
            alt="QR code"
            width={QR_SIZE}
            height={QR_SIZE}
            className="rounded-xl border border-gray-100 bg-white"
          />
          <p className="mt-2 text-xs text-gray-400">Scan to open this page</p>
        </div>

        {/* Footer branding */}
        <footer className="mt-10 text-center text-sm text-gray-400">
          Made with{' '}
          <a
            href="/"
            className="font-medium text-[var(--accent)] hover:underline"
          >
            BioLink
          </a>
        </footer>
      </div>
    </div>
  );
}
