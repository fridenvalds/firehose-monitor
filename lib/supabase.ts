import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export const supabase = createClient(supabaseUrl, supabaseServiceKey);

export type ContentChange = {
  id: string;
  site: 'discovercars' | 'rentalcars';
  url: string;
  title: string | null;
  published_at: string | null;
  page_categories: string[] | null;
  page_types: string[] | null;
  content_markdown: string | null;
  matched_at: string;
  rule_id: string | null;
  created_at: string;
};

export type FirehoseTap = {
  id: string;
  tap_id: string;
  tap_token: string;
  discovercars_rule_id: string | null;
  rentalcars_rule_id: string | null;
  created_at: string;
};
