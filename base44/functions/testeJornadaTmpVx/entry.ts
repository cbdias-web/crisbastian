import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { calcularJornada } from '../../shared/retrospectiva.ts';
// TEMPORÁRIA — teste da retrospectiva; será removida em seguida.
Deno.serve(async (req) => {
  try {
    const u = new URL(req.url);
    if (u.searchParams.get('t') !== '1effd3aa4cfc41a3ff9f0ff81cf3d721') return Response.json({ error: 'no' }, { status: 403 });
    const base44 = createClientFromRequest(req);
    const sr = base44.asServiceRole.entities;
    const vendedores = await sr.Vendedor.list('nome', 1000);
    const v = vendedores.find((x: any) => x.id === u.searchParams.get('v'));
    const us = await sr.User.list('-created_date', 1000).catch(() => []);
    const user = us.find((x: any) => String(x.email||'').toLowerCase() === String(v.email||'').toLowerCase()) || null;
    const t0 = Date.now();
    const r = await calcularJornada(sr, vendedores, v, user, 2026);
    return Response.json({ ms: Date.now() - t0, user: !!user, r });
  } catch (e: any) { return Response.json({ error: String(e?.message || e) }, { status: 500 }); }
});
