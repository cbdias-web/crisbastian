import { useEffect, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';

// Filtro de seleção múltipla (checkbox) no padrão do portal: usado para consultar
// mais de um produto por vez em Contratos e no relatório.
const C = { input: 'rgba(0,0,0,0.28)', line2: 'rgba(255,255,255,0.11)', txt: '#F4EFE3', muted: '#8E97A8', acc: '#C9A962', painel: '#111A2B' };

export default function FiltroMultiSelect({ label, options = [], selected = [], onChange, vazio = 'Todos' }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const fora = (e) => { if (ref.current && !ref.current.contains(e.target)) setAberto(false); };
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, []);

  const alternar = (o) => onChange(selected.includes(o) ? selected.filter(x => x !== o) : [...selected, o]);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" onClick={() => setAberto(a => !a)} aria-expanded={aberto} aria-label={`Filtrar por ${label.toLowerCase()}`}
        className="vx-btn vx-btn-ghost" style={{ height: 38, padding: '0 12px', fontSize: 13, borderRadius: 10, color: selected.length ? C.acc : C.muted, borderColor: selected.length ? C.acc : C.line2, background: C.input, gap: 8 }}>
        {selected.length ? `${label} (${selected.length})` : vazio}
        {selected.length > 0 && (
          <span role="button" tabIndex={0} aria-label="Limpar seleção" onClick={(e) => { e.stopPropagation(); onChange([]); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); onChange([]); } }} style={{ display: 'flex' }}>
            <X className="w-3.5 h-3.5" />
          </span>
        )}
        <ChevronDown className="w-3.5 h-3.5" style={{ transform: aberto ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} />
      </button>
      {aberto && (
        <div className="vx-menu-flutuante" style={{ left: 0, right: 'auto', top: 44, minWidth: 240, maxHeight: 280, overflowY: 'auto', background: C.painel }}>
          {selected.length > 0 && (
            <button onClick={() => onChange([])} className="vx-menu-item" style={{ color: '#F4A3A3' }}><X className="w-3.5 h-3.5" /> Limpar seleção</button>
          )}
          {options.length === 0 && <p style={{ padding: '8px 12px', fontSize: 12, color: C.muted }}>Nenhuma opção</p>}
          {options.map(o => {
            const sel = selected.includes(o);
            return (
              <button key={o} onClick={() => alternar(o)} className="vx-menu-item" style={{ color: sel ? C.acc : C.txt, fontWeight: sel ? 600 : 400 }}>
                <span style={{ width: 14, height: 14, flex: 'none', borderRadius: 4, border: `1px solid ${sel ? C.acc : 'rgba(255,255,255,0.3)'}`, background: sel ? C.acc : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {sel && <svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="#0B111C" strokeWidth="3.5"><path d="M5 13l4 4L19 7" /></svg>}
                </span>
                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{o}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}