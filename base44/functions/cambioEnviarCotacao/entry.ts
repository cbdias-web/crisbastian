import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const money = (value, digits = 2) =>
  `R$ ${Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

const number = (value, digits = 2) =>
  Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

const esc = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req); // bloqueio-perfil-consulta
    if ((await base44.auth.me().catch(() => null))?.role === 'consulta') return Response.json({ error: 'Acesso não permitido para este perfil.' }, { status: 403 });
    const user = await base44.auth.me().catch((error) => (error.status === 401 ? null : Promise.reject(error)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { quoteId, to } = await req.json().catch(() => ({}));
    if (!quoteId || !to) return Response.json({ error: 'quoteId e to são obrigatórios' }, { status: 400 });
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(to))) {
      return Response.json({ error: 'E-mail inválido' }, { status: 400 });
    }

    const quote = await base44.entities.CotacaoCambio.get(quoteId).catch((error) =>
      error.status === 404 ? null : Promise.reject(error)
    );
    if (!quote) return Response.json({ error: 'Cotação não encontrada' }, { status: 404 });

    const settingsPage = await base44.asServiceRole.entities.ConfigCambio.list({ limit: 1 }).catch(() => null);
    const settings = settingsPage?.items?.[0] || {};

    const rows = (quote.tributos || [])
      .map(
        (tax) => `<tr>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;font-size:12px;color:#000000">
            ${esc(tax.label || tax.tipo)}
            <div style="font-size:10px;color:#6b7280">${esc(tax.base_legal || '')}</div>
          </td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;font-size:12px;text-align:right;color:#6b7280">${number(tax.aliquota, 2)}%</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;font-size:12px;text-align:right;color:#6b7280">${money(tax.base)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;font-size:12px;text-align:right;font-weight:700;color:#000000">${money(tax.valor)}</td>
        </tr>`
      )
      .join('');

    const html = `<div style="font-family:Arial,Helvetica,sans-serif;background:#f6f7f9;padding:24px">
      <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:4px;overflow:hidden">
        <div style="background:#111111;padding:18px 24px;color:#ffffff;font-size:16px;font-weight:700">
          ${esc(settings.company_name || 'Villela Exchange')}
        </div>
        <div style="height:3px;background:#00D6AB"></div>
        <div style="padding:24px">
          <p style="margin:0 0 4px;font-size:18px;font-weight:700;color:#000000">Cotação ${esc(quote.number)}</p>
          <p style="margin:0 0 20px;font-size:12px;color:#6b7280">${esc(quote.operation_label)} · ${esc(quote.currency_code)}</p>

          <p style="margin:0 0 12px;font-size:13px;color:#000000">
            Olá, ${esc(quote.client_name)}. Segue a cotação solicitada:
          </p>

          <table style="width:100%;border-collapse:collapse;margin-bottom:16px">
            <tr><td style="padding:6px 0;font-size:12px;color:#6b7280">Valor em moeda estrangeira</td>
                <td style="padding:6px 0;font-size:12px;text-align:right;color:#000000">${esc(quote.currency_code)} ${number(quote.valor_me, 2)}</td></tr>
            <tr><td style="padding:6px 0;font-size:12px;color:#6b7280">Taxa aplicada</td>
                <td style="padding:6px 0;font-size:12px;text-align:right;color:#000000">${number(quote.taxa_cliente, 4)}</td></tr>
            <tr><td style="padding:6px 0;font-size:12px;color:#6b7280">Valor convertido</td>
                <td style="padding:6px 0;font-size:12px;text-align:right;color:#000000">${money(quote.valor_reais)}</td></tr>
          </table>

          <table style="width:100%;border-collapse:collapse;margin-bottom:16px">
            <thead><tr>
              <th style="text-align:left;padding:8px 10px;background:#f6f7f9;font-size:11px;color:#6b7280">Tributo</th>
              <th style="text-align:right;padding:8px 10px;background:#f6f7f9;font-size:11px;color:#6b7280">Alíquota</th>
              <th style="text-align:right;padding:8px 10px;background:#f6f7f9;font-size:11px;color:#6b7280">Base</th>
              <th style="text-align:right;padding:8px 10px;background:#f6f7f9;font-size:11px;color:#6b7280">Valor</th>
            </tr></thead>
            <tbody>${rows || '<tr><td colspan="4" style="padding:10px;font-size:12px;color:#6b7280">Nenhum tributo aplicável.</td></tr>'}</tbody>
          </table>

          <table style="width:100%;border-collapse:collapse;margin-bottom:20px">
            <tr><td style="padding:6px 0;font-size:12px;color:#6b7280">Tarifa</td>
                <td style="padding:6px 0;font-size:12px;text-align:right;color:#000000">${
                  quote.tarifa_moeda && quote.tarifa_moeda !== 'BRL'
                    ? `${esc(quote.tarifa_moeda)} ${number(quote.tarifa_valor, 2)}`
                    : money(quote.tarifa)
                }</td></tr>
            <tr><td style="padding:10px 0;font-size:14px;font-weight:700;color:#000000">Total ao cliente</td>
                <td style="padding:10px 0;font-size:14px;font-weight:700;text-align:right;color:#000000">${money(quote.total_cliente)}</td></tr>
            <tr><td style="padding:10px;background:#f6f7f9;font-size:12px;font-weight:700;color:#000000">VET · Valor Efetivo Total</td>
                <td style="padding:10px;background:#f6f7f9;font-size:14px;font-weight:700;text-align:right;color:#000000">${money(quote.vet, 4)}</td></tr>
          </table>

          <p style="margin:0 0 6px;font-size:12px;color:#000000"><strong>Válida até</strong> ${new Date(quote.validade).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</p>
          <p style="margin:0 0 20px;font-size:11px;color:#6b7280">Fonte da taxa: ${esc(quote.fonte_taxa || 'mercado')} · ${new Date(quote.timestamp_taxa).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</p>

          <p style="margin:0;font-size:11px;line-height:1.5;color:#6b7280">${esc(settings.disclaimer || 'Cotação indicativa sujeita a variação de mercado.')}</p>
        </div>
        <div style="padding:16px 24px;background:#f6f7f9;font-size:10px;color:#6b7280">
          ${esc(settings.company_name || 'Villela Exchange')} — ${esc(settings.legal_name || 'RNC')}${settings.cnpj ? ` · CNPJ ${esc(settings.cnpj)}` : ''} · Gerente: ${esc(quote.gerente_nome || quote.gerente || '')}
        </div>
      </div>
    </div>`;

    const result = await base44.asServiceRole.integrations.Core.SendEmail({
      to,
      subject: `Cotação ${quote.number} — ${settings.company_name || 'Villela Exchange'}`,
      html,
      category: 'transactional',
    });

    if (result && result.success === false) {
      return Response.json({
        success: false,
        message:
          'O envio para este endereço foi recusado. Enviar para e-mails fora do app exige domínio de e-mail próprio configurado.',
      });
    }

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}