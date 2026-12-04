import { createClient } from 'jsr:@supabase/supabase-js@2';

const PLATFORM_ADMIN_EMAILS = ['starlyn.gonzalez@gmail.com'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES = ['owner', 'admin', 'member'];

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

  const callerEmail = user.email.toLowerCase();
  const callerIsPlatform = PLATFORM_ADMIN_EMAILS.includes(callerEmail);

  let email = '';
  let companyId = '';
  let role = 'member';
  try {
    const body = await req.json();
    email = String(body?.email ?? '').trim().toLowerCase();
    companyId = String(body?.companyId ?? '').trim();
    role = String(body?.role ?? 'member').trim();
  } catch {
    return json({ error: 'Datos inválidos' }, 400);
  }

  if (!EMAIL_RE.test(email)) return json({ error: 'Correo inválido' }, 400);
  if (!ROLES.includes(role)) return json({ error: 'Rol inválido' }, 400);

  const adminClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false },
  });

  if (!companyId) {
    const { data: settings } = await adminClient
      .from('user_settings')
      .select('active_company_id')
      .eq('user_id', user.id)
      .maybeSingle();
    if (settings?.active_company_id) companyId = settings.active_company_id;

    if (!companyId) {
      const { data: membership } = await adminClient
        .from('company_members')
        .select('company_id')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .maybeSingle();
      if (membership?.company_id) companyId = membership.company_id;
    }
  }

  if (!companyId) return json({ error: 'Empresa no especificada' }, 400);

  const { data: company } = await adminClient
    .from('companies')
    .select('id, active')
    .eq('id', companyId)
    .maybeSingle();
  if (!company || !company.active) {
    return json({ error: 'Empresa no encontrada o inactiva' }, 400);
  }

  if (!callerIsPlatform) {
    const { data: membership } = await adminClient
      .from('company_members')
      .select('role, status')
      .eq('user_id', user.id)
      .eq('company_id', companyId)
      .maybeSingle();
    if (
      !membership ||
      membership.status !== 'active' ||
      !['owner', 'admin'].includes(membership.role)
    ) {
      return json({ error: 'No autorizado para invitar en esta empresa' }, 403);
    }
    if (role === 'owner') {
      return json({ error: 'Solo el administrador principal puede asignar propietarios' }, 403);
    }
  }

  const { data: existingMember } = await adminClient
    .from('company_members')
    .select('company_id, status')
    .ilike('email', email)
    .limit(1)
    .maybeSingle();

  if (
    existingMember &&
    existingMember.status === 'active' &&
    existingMember.company_id !== companyId
  ) {
    return json({ error: 'Ese correo ya pertenece a otra empresa' }, 409);
  }

  const { data: existingInvite } = await adminClient
    .from('invited_users')
    .select('id, status, company_id')
    .ilike('email', email)
    .limit(1)
    .maybeSingle();

  if (
    existingInvite?.company_id &&
    existingInvite.company_id !== companyId &&
    !callerIsPlatform
  ) {
    return json({ error: 'Ese correo está invitado en otra empresa' }, 409);
  }

  const tempPassword = `Wg${Math.floor(100000 + Math.random() * 900000)}!`;

  const { data: authUserData, error: createError } = await adminClient.auth.admin.createUser({
    email,
    password: tempPassword,
    email_confirm: true,
  });

  let newUserId = authUserData?.user?.id ?? null;
  if (createError) {
    const { data: usersData } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 100 });
    const foundUser = (usersData?.users ?? []).find((u) => u?.email?.toLowerCase() === email);
    if (foundUser?.id) {
      newUserId = foundUser.id;
      const { error: updErr } = await adminClient.auth.admin.updateUserById(foundUser.id, { password: tempPassword });
      if (updErr) return json({ error: updErr.message }, 500);
    } else {
      return json({ error: createError.message }, 500);
    }
  }

  const status = 'accepted';

  const { error: dbError } = await adminClient
    .from('invited_users')
    .upsert(
      {
        email,
        company_id: companyId,
        role,
        status,
        token: crypto.randomUUID(),
        invited_by: user.id,
        temp_password: tempPassword,
      },
      { onConflict: 'email' },
    );
  if (dbError) return json({ error: dbError.message }, 500);

  if (newUserId) {
    const { error: memberError } = await adminClient
      .from('company_members')
      .upsert(
        {
          company_id: companyId,
          user_id: newUserId,
          email,
          role,
          status: 'active',
          temp_password: tempPassword,
        },
        { onConflict: 'user_id' },
      );
    if (memberError) return json({ error: memberError.message }, 500);
  }

  return json({
    ok: true,
    emailSent: false,
    tempPassword,
  });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
