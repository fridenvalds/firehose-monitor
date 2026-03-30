import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { createTap, createRule } from '@/lib/firehose';

export async function POST() {
  try {
    // Check if already configured
    const { data: existing } = await supabase
      .from('firehose_taps')
      .select('*')
      .limit(1)
      .single();

    if (existing) {
      return NextResponse.json({ ok: true, message: 'Already configured', tap: existing });
    }

    const mgmtKey = process.env.FIREHOSE_MGMT_KEY;
    if (!mgmtKey) throw new Error('FIREHOSE_MGMT_KEY not set');

    // Create tap
    const tapResult = await createTap(mgmtKey, 'Car Rental Monitor');
    const tapToken = tapResult.token;
    const tapId = tapResult.data.id;

    // Create rules
    const dcRule = await createRule(
      tapToken,
      'domain:discovercars.com AND recent:24h',
      'discovercars'
    );
    const rcRule = await createRule(
      tapToken,
      'domain:rentalcars.com AND recent:24h',
      'rentalcars'
    );

    // Store in Supabase
    const { data, error } = await supabase.from('firehose_taps').insert({
      tap_id: tapId,
      tap_token: tapToken,
      discovercars_rule_id: dcRule.data.id,
      rentalcars_rule_id: rcRule.data.id,
    }).select().single();

    if (error) throw error;

    return NextResponse.json({ ok: true, message: 'Setup complete', tap: data });
  } catch (err) {
    console.error('[setup]', err);
    return NextResponse.json(
      { ok: false, error: String(err) },
      { status: 500 }
    );
  }
}

export async function GET() {
  const { data } = await supabase
    .from('firehose_taps')
    .select('tap_id, discovercars_rule_id, rentalcars_rule_id, created_at')
    .limit(1)
    .single();

  return NextResponse.json({ configured: !!data, config: data });
}
