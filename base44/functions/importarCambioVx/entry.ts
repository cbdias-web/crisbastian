import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
// Função TEMPORÁRIA: importa os dados do app VE Câmbio para a célula Câmbio. Será removida em seguida.
const TK = 'ibdygsSOibtZcWf76g7JHp28Qz5o';
const dig = (v) => String(v || '').replace(/\D/g, '');
const limpar = (r) => { const { id, created_date, updated_date, created_by_id, created_by, is_sample, ...resto } = r || {}; return resto; };
Deno.serve(async (req) => {
  const body = await req.json().catch(() => ({}));
  if (body?.token !== TK) return new Response('not found', { status: 404 });
  const sr = createClientFromRequest(req).asServiceRole.entities;
  const d = body.dados || {};
  const log = { clientes_reusados: 0, clientes_criados: 0, moedas: 0, regras: 0, config: 0, cotacoes: 0, cotacoes_puladas: 0 };
  // Clientes: reaproveita o cadastro do portal com o mesmo CPF/CNPJ
  const mapaCliente = {};
  for (const c of d.Client || []) {
    const doc = dig(c.doc);
    let alvo = null;
    if (doc) {
      const fmt = c.doc || doc;
      const cand = await sr.Cliente.filter({ $or: [{ cpf_cnpj: fmt }, { cpf_cnpj: doc }] }, '-created_date', 1);
      alvo = (Array.isArray(cand) ? cand : cand?.items || [])[0] || null;
    }
    if (alvo) log.clientes_reusados++;
    else { alvo = await sr.Cliente.create({ nome: c.name, cpf_cnpj: c.doc || '', tipo_pessoa: c.type || 'PF', email: c.email || '', telefone: c.phone || '', origem: 'Câmbio' }); log.clientes_criados++; }
    mapaCliente[c.id] = alvo.id;
  }
  const jaMoedas = await sr.MoedaCambio.list('-created_date', 200);
  if (!(jaMoedas?.length)) for (const m of d.Currency || []) { await sr.MoedaCambio.create(limpar(m)); log.moedas++; }
  const jaRegras = await sr.RegraCambio.list('-created_date', 500);
  if (!(jaRegras?.length)) for (const r of d.TaxRule || []) { await sr.RegraCambio.create(limpar(r)); log.regras++; }
  const jaCfg = await sr.ConfigCambio.list('-created_date', 1);
  if (!(jaCfg?.length)) for (const s of d.Settings || []) { await sr.ConfigCambio.create(limpar(s)); log.config++; }
  for (const a of d.RateAlert || []) await sr.AlertaCambio.create(limpar(a));
  for (const q of (d.Quote || []).slice().reverse()) {
    const existe = await sr.CotacaoCambio.filter({ number: q.number }, '-created_date', 1);
    if ((Array.isArray(existe) ? existe : existe?.items || []).length) { log.cotacoes_puladas++; continue; }
    const novo = limpar(q);
    if (q.client_id && mapaCliente[q.client_id]) novo.client_id = mapaCliente[q.client_id];
    novo.audit = [...(q.audit || []), { action: 'Migrada do app VE Câmbio para a célula Câmbio do portal', by: 'migração', at: new Date().toISOString() }];
    await sr.CotacaoCambio.create(novo);
    log.cotacoes++;
  }
  return Response.json(log);
});
