// Supabase Scheduled Edge Function: release-no-shows
// Invoke daily at the admin-configured release time via Supabase Scheduled Functions or pg_cron.
//
// Deploy:
//   supabase functions deploy release-no-shows
// Schedule in Supabase Dashboard -> Edge Functions -> release-no-shows -> Cron:
//   30 9 * * * (or match settings.no_show_release_time)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const cronSecret = Deno.env.get('CRON_SECRET');
    const authHeader = req.headers.get('Authorization');

    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: 'Missing Supabase server credentials' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    let targetDate = new Date().toISOString().slice(0, 10);
    if (req.method === 'POST') {
      try {
        const body = await req.json();
        if (typeof body?.target_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.target_date)) {
          targetDate = body.target_date;
        }
      } catch {
        // Optional JSON body
      }
    }

    const { data, error } = await supabase.rpc('release_no_show_bookings', {
      p_target_date: targetDate,
    });

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify({
        ok: true,
        target_date: targetDate,
        released_count: data ?? 0,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Unknown error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }
});
