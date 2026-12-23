// Congelamento da Villela Exchange (22/12/2026): a operação passou para a Villela Capital
// (villelacapital.com.br → capa → Villela Exchange). Este portal fica no ar só para consulta da
// administração; a equipe é levada para a Capital e os links públicos (formulários enviados a
// clientes) seguem para o mesmo endereço na Capital, onde os registros já estão.
import React from 'react';
import { base44 } from '@/api/base44Client';

export const CAPITAL = 'https://villelacapital.com.br';
const CHAVE = 'vx.consultaCongelada';

// Formulários públicos que existem igualmente na Capital (mesmo caminho e mesmo token).
export const PUBLICAS_NA_CAPITAL = ['/rnc-publica', '/conta-internacional-publica', '/offshore-publica', '/estudo-viabilidade/'];

// Consulta ao portal congelado: só administradores da equipe atual (Capital). Os demais não têm acesso.
const EQUIPE_ATUAL = ['cris.morais@grupovillela.com', 'jonathan.nunesdutra@gmail.com', 'jonathan.dutra@grupovillela.com',
  'marcelo.soares@villelabrasil.com.br', 'gabriel.urlan@gmail.com', 'gabriel.urlan89@gmail.com', 'gabriel.urlan@grupovillela.com', 'henrique.stein@psjunior.com'];
export const podeConsultar = (user) => user?.role === 'admin' && EQUIPE_ATUAL.includes(String(user?.email || '').toLowerCase());

// Liberação provisória (23/12/2026): a fila de contatos (prospecção da base) segue aqui até ir para a
// Central de Leads da Capital. Só a equipe atual entra, e só nas telas da fila.
const EQUIPE_FILA = [...EQUIPE_ATUAL, 'claudia.magueta@grupovillela.com', 'eduardo.souza@grupovillela.com'];
export const ROTAS_FILA = ['/FilaContato', '/m', '/PainelProspeccao'];
// Fila congelada de novo em 23/12/2026: a carteira foi para a Central de Leads da Capital (coluna Carteira).
const FILA_ABERTA = false;
export const filaLiberada = (user, caminho) => FILA_ABERTA && EQUIPE_FILA.includes(String(user?.email || '').toLowerCase())
  && ROTAS_FILA.some((r) => caminho === r || caminho.startsWith(`${r}/`));

export function FaixaFila() {
  return (
    <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 2147483000, background: '#0f766e', color: '#fff' }}
      className="flex flex-wrap items-center justify-center gap-3 px-4 py-2 text-xs font-semibold">
      Fila de contatos liberada provisoriamente. O restante da operação segue na Villela Capital.
      <button type="button" onClick={() => irParaCapital(`${CAPITAL}/admin/leads`)} className="rounded-full px-3 py-1" style={{ background: 'rgba(255,255,255,0.2)' }}>Ir para a Capital</button>
    </div>
  );
}

export function consultaLiberada(user) {
  if (!podeConsultar(user)) return false;
  try { return window.sessionStorage.getItem(CHAVE) === '1'; } catch { return false; }
}

export function TelaCongelada({ user, publico = false }) {
  const admin = podeConsultar(user);
  const consultar = () => { try { window.sessionStorage.setItem(CHAVE, '1'); } catch { /* sem armazenamento */ } window.location.reload(); };
  return (
    <div style={{ minHeight: '100vh', background: '#0B111C', color: '#e6edf3', position: 'relative', overflow: 'hidden' }}>
      <div aria-hidden="true" style={{ position: 'fixed', inset: 0, opacity: 0.4, backgroundSize: 'cover', backgroundPosition: 'center',
        backgroundImage: 'url("https://media.base44.com/images/public/698a1739c50002e4d14fa547/ed94a18f2_generated_image.png")' }} />
      <div aria-hidden="true" style={{ position: 'fixed', inset: 0, background: 'linear-gradient(180deg, rgba(13,17,23,0.55), rgba(13,17,23,0.85))' }} />
      <div className="relative flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-lg rounded-3xl p-8 text-center" style={{ background: 'rgba(23,34,58,0.85)', border: '1px solid rgba(227,194,122,0.35)', boxShadow: '0 30px 80px rgba(0,0,0,0.5)' }}>
          <img src="/marca/simbolo.png" alt="" className="mx-auto mb-4 h-14 w-14" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          <p className="text-[11px] uppercase tracking-[0.2em]" style={{ color: '#E3C27A' }}>Villela Exchange</p>
          <h1 className="mt-2 text-2xl font-semibold">Agora estamos dentro da Villela Capital</h1>
          <p className="mt-3 text-sm leading-relaxed" style={{ color: 'rgba(230,237,243,0.75)' }}>
            {publico
              ? 'Este endereço mudou. Acesse a Villela Capital para continuar.'
              : 'A Villela Exchange passou a funcionar dentro da Villela Capital, com os mesmos clientes, contratos, vendas, parcelas e implantações. Entre pela capa e escolha Villela Exchange.'}
          </p>
          <a href={publico ? CAPITAL : `${CAPITAL}/areas`} target="_top" rel="noopener" className="mt-6 inline-flex items-center justify-center rounded-full px-6 py-3 text-sm font-semibold"
            style={{ background: '#E3C27A', color: '#0B111C' }}>
            Ir para a Villela Capital
          </a>
          {!publico && admin && (
            <div className="mt-4">
              <button type="button" onClick={consultar} className="text-xs underline" style={{ color: 'rgba(230,237,243,0.6)' }}>
                Consultar este portal (somente administração)
              </button>
            </div>
          )}
          {!publico && user && (
            <div className="mt-3">
              <button type="button" onClick={() => base44.auth.logout()} className="text-xs" style={{ color: 'rgba(230,237,243,0.45)' }}>Sair</button>
            </div>
          )}
          <p className="mt-6 text-[11px]" style={{ color: 'rgba(230,237,243,0.4)' }}>Portal congelado em 22/12/2026.</p>
        </div>
      </div>
    </div>
  );
}

export function FaixaConsulta() {
  const sair = () => { try { window.sessionStorage.removeItem(CHAVE); } catch { /* */ } irParaCapital(`${CAPITAL}/areas`); };
  return (
    <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 2147483000, background: '#b45309', color: '#fff' }}
      className="flex items-center justify-center gap-3 px-4 py-2 text-xs font-semibold">
      Portal congelado: modo consulta. Novos lançamentos são feitos na Villela Capital.
      <button type="button" onClick={sair} className="rounded-full px-3 py-1" style={{ background: 'rgba(255,255,255,0.2)' }}>Ir para a Capital</button>
    </div>
  );
}

// A Capital não pode ser aberta dentro de um quadro (iframe): quando a Exchange está embutida
// (editor, aplicativo ou outro site), abrir o link no quadro dá "conexão recusada". Sempre abre na janela principal.
export function irParaCapital(url) {
  try { window.top.location.href = url; return; } catch { /* janela principal de outro domínio */ }
  const aberta = window.open(url, '_blank', 'noopener');
  if (!aberta) window.location.href = url;
}
