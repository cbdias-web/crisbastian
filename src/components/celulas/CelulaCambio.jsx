import { lazy, Suspense, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { X, ExternalLink, ChevronRight, Loader2, LayoutDashboard, Calculator, ListChecks, Landmark, LineChart, Settings2 } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import MarketProvider from '@/cambio/MarketProvider';

// Célula Câmbio: o antigo app "VE Câmbio" dentro do portal. Cotação (mercado ao vivo, spread, tributos,
// PDF), operações e liquidação, recebimentos do banco (que geram a venda CÂMBIO) e mercado.
const Painel = lazy(() => import('@/cambio/paginas/Painel'));
const Cotar = lazy(() => import('@/cambio/paginas/Cotar'));
const Historico = lazy(() => import('@/cambio/paginas/Historico'));
const Recebimentos = lazy(() => import('@/cambio/paginas/Recebimentos'));
const Mercado = lazy(() => import('@/cambio/paginas/Mercado'));
const Configuracoes = lazy(() => import('@/cambio/paginas/Configuracoes'));

const T = { acc: '#2BB39A', acc2: '#5FD6BE', txt: '#7FE3CF', dim: '#10302B', line: '#1C4A42', glow: 'rgba(43,179,154,0.5)', onAcc: '#04201B', bg: '#0A1617', head: '#0D1B1C' };
const ABAS = [
  { id: 'painel', rotulo: 'Painel', icone: LayoutDashboard, C: Painel },
  { id: 'cotar', rotulo: 'Cotar', icone: Calculator, C: Cotar },
  { id: 'operacoes', rotulo: 'Operações', icone: ListChecks, C: Historico },
  { id: 'recebimentos', rotulo: 'Recebimentos', icone: Landmark, C: Recebimentos },
  { id: 'mercado', rotulo: 'Mercado', icone: LineChart, C: Mercado },
  { id: 'config', rotulo: 'Configurações', icone: Settings2, C: Configuracoes },
];
const FUNDO = 'https://media.base44.com/images/public/698a1739c50002e4d14fa547/ed94a18f2_generated_image.png';

export default function CelulaCambio() {
  const [sp, setSp] = useSearchParams();
  const { user } = useAuth();
  const abaUrl = sp.get('aba');
  const aba = ABAS.some(a => a.id === abaUrl) ? abaUrl : 'cotar';
  const irAba = (id) => { const n = new URLSearchParams(sp); n.set('aba', id); setSp(n, { replace: true }); };
  const fechar = () => { const n = new URLSearchParams(sp); ['celula', 'aba'].forEach(k => n.delete(k)); setSp(n); };

  // "Recotar" no histórico leva de volta à aba Cotar
  useEffect(() => {
    const h = (e) => irAba(e.detail || 'cotar');
    window.addEventListener('vx-cambio-aba', h);
    return () => window.removeEventListener('vx-cambio-aba', h);
  });
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape' && !document.querySelector('[role="dialog"] [role="dialog"]')) fechar(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  });

  const Atual = ABAS.find(a => a.id === aba).C;
  const temaVars = { '--vx-acc': T.acc, '--vx-acc2': T.acc2, '--vx-txt': T.txt, '--vx-dim': T.dim, '--vx-line': T.line, '--vx-glow': T.glow, '--vx-on-acc': T.onAcc };

  return (
    <div data-manter-jarvis className="fixed inset-0 z-[80] flex items-center justify-center p-3 md:p-7" role="dialog" aria-modal="true" aria-label="Câmbio"
      style={{ background: 'rgba(3,6,10,0.62)', backdropFilter: 'blur(6px)', ...temaVars }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) fechar(); }}>
      <section className="vx-suspensa vx-cambio" style={{ width: '100%', maxWidth: 1680, height: '100%', borderRadius: 24, background: `linear-gradient(rgba(10,22,23,.86), rgba(10,22,23,.94)), url("${FUNDO}") center / cover no-repeat ${T.bg}`, border: `1px solid ${T.line}`, display: 'flex', flexDirection: 'column', overflow: 'hidden', color: '#C8D0DC', boxShadow: `0 50px 120px -30px rgba(0,0,0,.9), 0 0 80px -40px ${T.glow}` }}>
        <header style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 24px', borderBottom: '1px solid rgba(255,255,255,0.07)', background: T.head, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 180 }}>
            <nav aria-label="Você está em" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#8E97A8' }}>
              <button onClick={fechar} className="vx-crumb" style={{ background: 'transparent', border: 0, padding: 0, color: 'inherit', cursor: 'pointer' }}>Portal</button>
              <ChevronRight className="w-3 h-3" aria-hidden="true" />
              <span style={{ color: T.txt }}>Câmbio</span>
            </nav>
            <span style={{ fontSize: 22, fontWeight: 600, color: '#F4EFE3' }}>Câmbio</span>
          </div>
          <nav role="tablist" aria-label="Seções do câmbio" style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 999, background: 'rgba(0,0,0,0.28)', border: '1px solid rgba(255,255,255,0.07)', flexWrap: 'wrap' }}>
            {ABAS.map(a => {
              const on = a.id === aba; const I = a.icone;
              return (
                <button key={a.id} role="tab" aria-selected={on} onClick={() => irAba(a.id)}
                  style={{ display: 'flex', alignItems: 'center', gap: 6, height: 34, padding: '0 14px', borderRadius: 999, border: 0, cursor: 'pointer', fontSize: 13, fontWeight: on ? 600 : 500,
                    background: on ? `linear-gradient(135deg, ${T.acc2}, ${T.acc})` : 'transparent', color: on ? T.onAcc : '#B8C0CC' }}>
                  <I className="w-3.5 h-3.5" /> {a.rotulo}
                </button>
              );
            })}
          </nav>
          <div style={{ flex: 1 }} />
          <button aria-label="Abrir em nova aba" title="Abrir em nova aba" className="vx-btn vx-btn-ghost vx-icon-btn" onClick={() => window.open(window.location.href, '_blank')}><ExternalLink className="w-4 h-4" /></button>
          <button onClick={fechar} className="vx-btn vx-btn-ghost" style={{ height: 40, padding: '0 16px', fontSize: 14 }}><X className="w-4 h-4" /> Voltar ao portal</button>
        </header>
        <div style={{ flex: 1, overflowY: 'auto', padding: '22px 24px 32px' }}>
          {user && (
            <MarketProvider>
              <Suspense fallback={<div style={{ display: 'flex', gap: 8, alignItems: 'center', color: '#8E97A8' }}><Loader2 className="w-4 h-4 animate-spin" /> Carregando…</div>}>
                <Atual key={aba} />
              </Suspense>
            </MarketProvider>
          )}
        </div>
      </section>
    </div>
  );
}
