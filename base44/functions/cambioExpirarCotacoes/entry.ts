import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req); // bloqueio-perfil-consulta
    if ((await base44.auth.me().catch(() => null))?.role === 'consulta') return Response.json({ error: 'Acesso não permitido para este perfil.' }, { status: 403 });
    const me = await base44.auth.me().catch((error) => (error.status === 401 ? null : Promise.reject(error)));
    if (!me) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (me.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const now = new Date().toISOString();
    const result = await base44.asServiceRole.entities.CotacaoCambio.updateMany(
      { status: 'emitida', validade: { $lt: now } },
      { $set: { status: 'expirada' } }
    );

    return Response.json({ expired: result?.updated ?? result ?? 0, at: now });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}