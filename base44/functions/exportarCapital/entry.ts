import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

// Transbordo para a Villela Capital (somente leitura): devolve registros das entidades liberadas,
// apenas para quem apresenta a chave TRANSBORDO_SECRET (chamada servidor a servidor da Capital).
const LIBERADAS = ['Contrato', 'Venda', 'Implantacao', 'TreinamentoModulo', 'TreinamentoAula', 'Vendedor', 'Cliente', 'Comissao'];

export default async function (req: Request) {
  try {
    const segredo = Deno.env.get('TRANSBORDO_SECRET');
    if (!segredo || req.headers.get('x-transbordo-secret') !== segredo) {
      return Response.json({ error: 'Não autorizado' }, { status: 401 });
    }
    const { entidade, skip = 0, limit = 200, ids } = await req.json().catch(() => ({}));
    if (!LIBERADAS.includes(entidade)) return Response.json({ error: 'Entidade não liberada' }, { status: 400 });
    const base44 = createClientFromRequest(req);
    const sr: any = base44.asServiceRole.entities;
    const lim = Math.min(500, Number(limit) || 200);
    const registros = Array.isArray(ids) && ids.length
      ? await sr[entidade].filter({ id: { $in: ids.slice(0, 500) } }, '-created_date', 500)
      : await sr[entidade].filter({}, '-created_date', lim, Number(skip) || 0);
    return Response.json({ ok: true, registros: Array.isArray(registros) ? registros : registros?.items || [] });
  } catch (e) {
    return Response.json({ error: String((e as any)?.message || e) }, { status: 500 });
  }
}
