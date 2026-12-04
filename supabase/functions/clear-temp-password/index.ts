import { createClient } from 'jsr:@supabase/supabase-js@2';

Deno.serve(async (req) => {
  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.replace('Bearer ', '');

  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  if (!url || !anonKey || !serviceRoleKey) {
    return json({ error: 'Función sin configuración en Supabase' }, 500);
  }

  const client = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: { user }, error: userError } = await client.auth.getUser(token);
  if (userError || !user?.email) return json({ error: 'No autenticado' }, 401);

  const adminClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const { error: memberError } = await adminClient
    .from('company_members')
    .update({ temp_password: null })
    .eq('user_id', user.id);

  if (memberError) return json({ error: memberError.message }, 500);

  const { error: inviteError } = await adminClient
    .from('invited_users')
    .update({ temp_password: null })
    .ilike('email', user.email);

  if (inviteError) return json({ error: inviteError.message }, 500);

  return json({ ok: true });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
