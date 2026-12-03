import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { acharVendedor } from '../../shared/vendedorResolver.ts';
import { calcularJornada } from '../../shared/retrospectiva.ts';

// "Sua Jornada {ano}" — retrospectiva anual do gerente/vendedor (estilo Spotify Wrapped).
// Calculada no servidor: cada usuário só recebe os próprios números. O ranking sai apenas como percentil.
// Body: { ano?: number, vendedor_id?: string }  (vendedor_id só é aceito para admin — prévia/espelhamento)

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req); // bloqueio-perfil-consulta
    const me = await base44.auth.me().catch(() => null);
    if (!me) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (me.role === 'consulta' || me.role === 'indicador') return Response.json({ error: 'Retrospectiva disponível apenas para gerentes e vendedores.' }, { status: 403 });

    const body = (await req.json().catch(() => ({}))) || {};
    const ano = Number(body.ano) || new Date().getFullYear();
    const sr = base44.asServiceRole.entities;

    const vendedores = await sr.Vendedor.list('nome', 1000);
    const r = me.role === 'admin' && body.vendedor_id
      ? acharVendedor(vendedores, { vendedor_id: body.vendedor_id })
      : acharVendedor(vendedores, { user: me });
    const v = r?.vendedor;
    if (!v) return Response.json({ success: true, disponivel: false, motivo: 'Seu usuário não está ligado a um cadastro de gerente/vendedor.' });

    // Usuário do vendedor (para sessões, navegação, treinamento, estudos)
    let user: any = me;
    if (me.role === 'admin' && body.vendedor_id) {
      const emails = [v.email, ...(v.emails_alternativos || [])].filter(Boolean).map((e: string) => e.toLowerCase());
      const us = await sr.User.list('-created_date', 1000).catch(() => []);
      user = us.find((u: any) => emails.includes(String(u.email || '').toLowerCase())) || null;
    }
    return Response.json(await calcularJornada(sr, vendedores, v, user, ano));
  } catch (error: any) {
    return Response.json({ error: String(error?.message || error).slice(0, 300) }, { status: 500 });
  }
});
