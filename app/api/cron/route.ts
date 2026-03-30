import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { fetchStreamEvents, createTap, createRule } from '@/lib/firehose';

async function getOrCreateTap() {
  const { data: tap } = await supabase
    .from('firehose_taps')
    .select('*')
    .limit(1)
    .single();

  if (tap) return tap;

  // Auto-setup if not configured
  const mgmtKey = process.env.FIREHOSE_MGMT_KEY;
  if (!mgmtKey) throw new Error('FIREHOSE_MGMT_KEY not set');

  const tapResult = await createTap(mgmtKey, 'Car Rental Monitor');
  const tapToken = tapResult.token;
  const tapId = tapResult.data.id;

  const dcRule = await createRule(tapToken, 'domain:discovercars.com AND recent:24h', 'discovercars');
  const rcRule = await createRule(tapToken, 'domain:rentalcars.com AND recent:24h', 'rentalcars');

  const { data: newTap, error } = await supabase
    .from('firehose_taps')
    .insert({
      tap_id: tapId,
      tap_token: tapToken,
      discovercars_rule_id: dcRule.data.id,
      rentalcars_rule_id: rcRule.data.id,
    })
    .select()
    .single();

  if (error) throw error;
  return newTap;
}

export async function GET(req: NextRequest) {
  // Verify Vercel cron secret
  const authHeader = req.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const tap = await getOrCreateTap();
    const events = await fetchStreamEvents(tap.tap_token, '1h');

    if (events.length === 0) {
      return NextResponse.json({ ok: true, inserted: 0, message: 'No new events' });
    }

    // Determine site from rule_id
    const rows = events.map((ev) => {
      const site =
        ev.query_id === tap.discovercars_rule_id
          ? 'discovercars'
          : ev.query_id === tap.rentalcars_rule_id
          ? 'rentalcars'
          : ev.document.url.includes('discovercars')
          ? 'discovercars'
          : 'rentalcars';

      return {
        site,
        url: ev.document.url,
        title: ev.document.title ?? null,
        published_at: ev.document.publish_time ?? null,
        page_categories: ev.document.page_category ?? null,
        page_types: ev.document.page_types ?? null,
        content_markdown: ev.document.markdown ?? null,
        matched_at: ev.matched_at,
        rule_id: ev.query_id,
      };
    });

    // Upsert — ignore duplicates via unique constraint on (url, matched_at)
    const { error, count } = await supabase
      .from('content_changes')
      .upsert(rows, { onConflict: 'url,matched_at', ignoreDuplicates: true })
      .select('id', { count: 'exact', head: true });

    if (error) throw error;

    return NextResponse.json({ ok: true, fetched: events.length, inserted: count ?? rows.length });
  } catch (err) {
    console.error('[cron]', err);
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
