import { createClient } from 'jsr:@supabase/supabase-js@2';

const ADMIN_EMAILS = ['wilson.019@hotmail.com', 'starlyn.gonzalez@gmail.com'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
  if (!ADMIN_EMAILS.includes(user.email.toLowerCase())) {
    return json({ error: 'Solo los administradores pueden invitar usuarios' }, 403);
  }

  let email = '';
  try {
    const body = await req.json();
    email = String(body?.email ?? '').trim().toLowerCase();
  } catch {
    return json({ error: 'Correo inválido' }, 400);
  }
  if (!EMAIL_RE.test(email)) return json({ error: 'Correo inválido' }, 400);

  const adminClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const { error: dbError } = await adminClient
    .from('invited_users')
    .upsert(
      { email, status: 'pending', token: crypto.randomUUID(), invited_by: user.id },
      { onConflict: 'email' },
    );
  if (dbError) return json({ error: dbError.message }, 500);

  const { error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(email, {
    redirectTo: 'wgshot://auth-confirm',
  });

  return json({
    ok: true,
    emailSent: !inviteError || /already/i.test(inviteError.message),
  });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
