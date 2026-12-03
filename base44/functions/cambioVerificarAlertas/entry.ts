import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { getMarketSnapshot } from '../../shared/cambioMercado.ts';

const fmt = (value, digits = 2) =>
  Number(value || 0).toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req); // bloqueio-perfil-consulta
    if ((await base44.auth.me().catch(() => null))?.role === 'consulta') return Response.json({ error: 'Acesso não permitido para este perfil.' }, { status: 403 });
    const me = await base44.auth.me().catch((error) => (error.status === 401 ? null : Promise.reject(error)));
    if (!me) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (me.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const snapshot = await getMarketSnapshot();
    const alerts = await base44.asServiceRole.entities.AlertaCambio.filter({ active: true }, { limit: 200 });
    const items = alerts?.items || [];
    const now = new Date().toISOString();
    const triggered = [];

    for (const alert of items) {
      const rate = snapshot.rates?.[alert.currency_code];
      if (!rate) continue;
      const value = Number(rate.bid);
      const target = Number(alert.target_value);
      const hit = alert.condition === 'above' ? value >= target : value <= target;

      await base44.asServiceRole.entities.AlertaCambio.update(alert.id, { last_checked_value: value });

      if (!hit) continue;

      await base44.asServiceRole.entities.AlertaCambio.update(alert.id, {
        triggered_at: now,
        triggered_value: value,
        active: false,
      });

      const recipient = alert.user_email || alert.created_by;
      if (recipient) {
        const html = `<div style="font-family:Arial,Helvetica,sans-serif;background:#f6f7f9;padding:24px">
          <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:4px;overflow:hidden">
            <div style="background:#111111;padding:18px 24px;color:#ffffff;font-weight:700">Villela Exchange</div>
            <div style="height:3px;background:#00D6AB"></div>
            <div style="padding:24px;color:#000000">
              <p style="margin:0 0 12px;font-size:18px;font-weight:700">Alerta de cotação atingido</p>
              <p style="margin:0 0 16px;color:#6b7280">O par ${alert.currency_code}/BRL está em <strong>${fmt(value, 4)}</strong>,
              ${alert.condition === 'above' ? 'acima' : 'abaixo'} do limite de ${fmt(target, 4)}.</p>
              <p style="margin:0;font-size:12px;color:#6b7280">Você pode criar um novo alerta no app a qualquer momento.</p>
            </div>
          </div>
        </div>`;
        const send = await base44.asServiceRole.integrations.Core.SendEmail({
          to: recipient,
          subject: `Alerta de câmbio: ${alert.currency_code} em ${fmt(value, 4)}`,
          html,
          category: 'transactional',
        }).catch(() => null);
        triggered.push({ id: alert.id, value, sent: !!send?.success });
      }
    }

    return Response.json({ checked: items.length, triggered: triggered.length, details: triggered });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}