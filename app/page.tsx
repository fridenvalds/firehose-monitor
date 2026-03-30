import { supabase, ContentChange } from '@/lib/supabase';

export const revalidate = 300; // Revalidate every 5 min

async function getData(site?: string) {
  let query = supabase
    .from('content_changes')
    .select('*')
    .order('matched_at', { ascending: false })
    .limit(300);

  if (site && site !== 'all') {
    query = query.eq('site', site);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as ContentChange[];
}

async function getStats() {
  const { count: total } = await supabase
    .from('content_changes')
    .select('*', { count: 'exact', head: true });

  const { count: dc } = await supabase
    .from('content_changes')
    .select('*', { count: 'exact', head: true })
    .eq('site', 'discovercars');

  const { count: rc } = await supabase
    .from('content_changes')
    .select('*', { count: 'exact', head: true })
    .eq('site', 'rentalcars');

  const since24h = new Date(Date.now() - 86400_000).toISOString();
  const { count: today } = await supabase
    .from('content_changes')
    .select('*', { count: 'exact', head: true })
    .gte('matched_at', since24h);

  return { total: total ?? 0, dc: dc ?? 0, rc: rc ?? 0, today: today ?? 0 };
}

function groupByDay(items: ContentChange[]) {
  const groups: Record<string, ContentChange[]> = {};
  for (const item of items) {
    const day = new Date(item.matched_at).toLocaleDateString('en-GB', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    });
    if (!groups[day]) groups[day] = [];
    groups[day].push(item);
  }
  return groups;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function truncateUrl(url: string, max = 72) {
  try {
    const u = new URL(url);
    const path = u.hostname + u.pathname;
    return path.length > max ? path.slice(0, max) + '…' : path;
  } catch {
    return url.length > max ? url.slice(0, max) + '…' : url;
  }
}

function categoryLabel(cats: string[] | null) {
  if (!cats?.length) return null;
  return cats[0].split('/').filter(Boolean).slice(-1)[0]?.replace(/_/g, ' ') ?? null;
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ site?: string }>;
}) {
  const { site = 'all' } = await searchParams;
  const [items, stats] = await Promise.all([getData(site), getStats()]);
  const groups = groupByDay(items);
  const days = Object.keys(groups);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* ── Header ── */}
      <header style={{
        borderBottom: '1px solid var(--border)',
        background: 'var(--bg-surface)',
        position: 'sticky', top: 0, zIndex: 50,
      }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 56 }}>
            {/* Logo + Title */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{
                width: 32, height: 32, borderRadius: 6,
                background: 'var(--accent-fire)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
              }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z"/>
                  <path d="M8 12l2 2 4-4"/>
                </svg>
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 18, letterSpacing: '0.04em', lineHeight: 1.1, textTransform: 'uppercase' }}>
                  Firehose Monitor
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-muted)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                  Car Rental Intelligence
                </div>
              </div>
            </div>

            {/* Live indicator */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-secondary)' }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#10B981', display: 'inline-block', boxShadow: '0 0 6px #10B981' }} />
              LIVE · HOURLY SYNC
            </div>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 1100, margin: '0 auto', padding: '32px 24px', flex: 1, width: '100%' }}>

        {/* ── Stats Row ── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 32 }}>
          {[
            { label: 'Total Captured', value: stats.total, accent: 'var(--text-primary)' },
            { label: 'Last 24 Hours', value: stats.today, accent: 'var(--accent-fire)' },
            { label: 'DiscoverCars', value: stats.dc, accent: 'var(--accent-dc)' },
            { label: 'RentalCars', value: stats.rc, accent: 'var(--accent-rc)' },
          ].map((s) => (
            <div key={s.label} style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              padding: '16px 20px',
            }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>
                {s.label}
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 32, color: s.accent, lineHeight: 1 }}>
                {s.value.toLocaleString()}
              </div>
            </div>
          ))}
        </div>

        {/* ── Filter Tabs ── */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 24, borderBottom: '1px solid var(--border)', paddingBottom: 0 }}>
          {[
            { key: 'all', label: 'All Sites' },
            { key: 'discovercars', label: '⬤ DiscoverCars' },
            { key: 'rentalcars', label: '⬤ RentalCars' },
          ].map((tab) => {
            const active = site === tab.key;
            const color = tab.key === 'discovercars' ? 'var(--accent-dc)' : tab.key === 'rentalcars' ? 'var(--accent-rc)' : undefined;
            return (
              <a
                key={tab.key}
                href={tab.key === 'all' ? '/' : `/?site=${tab.key}`}
                style={{
                  padding: '8px 16px',
                  fontFamily: 'var(--font-display)',
                  fontWeight: active ? 600 : 400,
                  fontSize: 13,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: active ? (color ?? 'var(--text-primary)') : 'var(--text-muted)',
                  borderBottom: active ? `2px solid ${color ?? 'var(--accent-fire)'}` : '2px solid transparent',
                  marginBottom: -1,
                  transition: 'color 0.15s',
                  cursor: 'pointer',
                }}
              >
                {tab.label}
              </a>
            );
          })}

          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', paddingBottom: 8 }}>
            <a
              href="/api/cron"
              target="_blank"
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 10,
                color: 'var(--text-muted)',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                padding: '4px 10px',
                border: '1px solid var(--border)',
                borderRadius: 4,
                transition: 'color 0.15s, border-color 0.15s',
              }}
            >
              ↻ Trigger Sync
            </a>
          </div>
        </div>

        {/* ── Feed ── */}
        {days.length === 0 ? (
          <EmptyState site={site} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {days.map((day) => (
              <section key={day}>
                {/* Day header */}
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '20px 0 10px',
                  position: 'sticky', top: 56, zIndex: 10,
                  background: 'var(--bg)',
                }}>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.12em', color: 'var(--text-muted)' }}>
                    {day}
                  </div>
                  <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-muted)' }}>
                    {groups[day].length} item{groups[day].length !== 1 ? 's' : ''}
                  </div>
                </div>

                {/* Items */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {groups[day].map((item) => (
                    <FeedItem key={item.id} item={item} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      {/* ── Footer ── */}
      <footer style={{
        borderTop: '1px solid var(--border)',
        padding: '16px 24px',
        textAlign: 'center',
        fontFamily: 'var(--font-mono)',
        fontSize: 10,
        color: 'var(--text-muted)',
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
      }}>
        Firehose Monitor · Powered by Ahrefs Firehose + Supabase · Syncs every hour
      </footer>
    </div>
  );
}

function FeedItem({ item }: { item: ContentChange }) {
  const isDC = item.site === 'discovercars';
  const siteColor = isDC ? 'var(--accent-dc)' : 'var(--accent-rc)';
  const siteBg = isDC ? 'var(--accent-dc-dim)' : 'var(--accent-rc-dim)';
  const siteLabel = isDC ? 'DC' : 'RC';
  const cat = categoryLabel(item.page_categories);

  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      style={{
        display: 'grid',
        gridTemplateColumns: '44px 60px 1fr auto',
        gap: 0,
        alignItems: 'stretch',
        borderRadius: 4,
        overflow: 'hidden',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        marginBottom: 3,
        textDecoration: 'none',
        transition: 'border-color 0.15s, background 0.15s',
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.borderColor = siteColor;
        (e.currentTarget as HTMLElement).style.background = 'var(--bg-elevated)';
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.borderColor = 'var(--border)';
        (e.currentTarget as HTMLElement).style.background = 'var(--bg-surface)';
      }}
    >
      {/* Site badge */}
      <div style={{
        background: siteBg,
        borderRight: `1px solid var(--border)`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: 'var(--font-display)',
        fontWeight: 800,
        fontSize: 11,
        letterSpacing: '0.06em',
        color: siteColor,
        textTransform: 'uppercase',
      }}>
        {siteLabel}
      </div>

      {/* Time */}
      <div style={{
        borderRight: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: 'var(--font-mono)',
        fontSize: 11,
        color: 'var(--text-muted)',
        padding: '0 8px',
        whiteSpace: 'nowrap',
      }}>
        {formatTime(item.matched_at)}
      </div>

      {/* Main content */}
      <div style={{ padding: '10px 16px', minWidth: 0 }}>
        <div style={{
          fontFamily: 'var(--font-body)',
          fontWeight: 500,
          fontSize: 13,
          color: 'var(--text-primary)',
          marginBottom: 3,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}>
          {item.title ?? 'Untitled'}
        </div>
        <div style={{
          fontFamily: 'var(--font-mono)',
          fontSize: 11,
          color: 'var(--text-muted)',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}>
          {truncateUrl(item.url)}
        </div>
      </div>

      {/* Category tag */}
      <div style={{ display: 'flex', alignItems: 'center', padding: '0 16px', gap: 8 }}>
        {cat && (
          <span style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 10,
            color: 'var(--text-muted)',
            border: '1px solid var(--border)',
            borderRadius: 3,
            padding: '2px 6px',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            whiteSpace: 'nowrap',
          }}>
            {cat}
          </span>
        )}
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--text-muted)', flexShrink: 0 }}>
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
          <polyline points="15 3 21 3 21 9"/>
          <line x1="10" y1="14" x2="21" y2="3"/>
        </svg>
      </div>
    </a>
  );
}

function EmptyState({ site }: { site: string }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', padding: '80px 24px', gap: 16, textAlign: 'center',
    }}>
      <div style={{
        width: 64, height: 64, borderRadius: 16,
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 28,
      }}>
        📡
      </div>
      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 20, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
        No Content Captured Yet
      </div>
      <div style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--text-secondary)', maxWidth: 400 }}>
        {site === 'all'
          ? 'The monitor hasn\'t captured any content yet. Trigger a manual sync or wait for the hourly cron to run.'
          : `No content captured for ${site === 'discovercars' ? 'DiscoverCars' : 'RentalCars'} yet.`}
      </div>
      <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
        <a href="/api/setup" target="_blank" style={{
          padding: '8px 20px',
          background: 'var(--accent-fire)',
          color: '#fff',
          borderRadius: 6,
          fontFamily: 'var(--font-display)',
          fontWeight: 600,
          fontSize: 13,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
        }}>
          Run Setup
        </a>
        <a href="/api/cron" target="_blank" style={{
          padding: '8px 20px',
          border: '1px solid var(--border)',
          borderRadius: 6,
          fontFamily: 'var(--font-display)',
          fontWeight: 600,
          fontSize: 13,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          color: 'var(--text-secondary)',
        }}>
          Trigger Sync
        </a>
      </div>
    </div>
  );
}
