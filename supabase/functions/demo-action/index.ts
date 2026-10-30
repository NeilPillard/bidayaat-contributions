import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' }
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return Response.json({ error: 'POST required' }, { status: 405, headers: cors })
  try {
    const { demo_id, action, state } = await req.json()
    if (typeof demo_id !== 'string' || !/^[0-9a-f-]{36}$/i.test(demo_id) || typeof action !== 'string' || action.length > 80 || !state || typeof state !== 'object' || Array.isArray(state)) return Response.json({ error: 'Invalid demo action' }, { status: 400, headers: cors })
    if (new TextEncoder().encode(JSON.stringify(state)).length > 262144) return Response.json({ error: 'Demo state is too large' }, { status: 413, headers: cors })
    const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!)
    const { data, error } = await client.rpc('apply_public_demo_action', { p_demo_id: demo_id, p_action: action, p_state: state })
    if (error) return Response.json({ error: error.message }, { status: error.message.includes('rate limit') ? 429 : 400, headers: cors })
    return Response.json({ state: data }, { headers: cors })
  } catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Demo action failed' }, { status: 400, headers: cors }) }
})
