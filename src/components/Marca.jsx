import React from 'react';

// Identidade visual: o símbolo azul do Grupo Villela é a marca da Villela Exchange,
// e o logo completo do Grupo Villela assina a comunicação institucional ("uma vertical do").
export const SIMBOLO_URL = '/marca/simbolo.png';
export const GRUPO_URL = '/marca/grupo-villela.png';
export const GRUPO_BRANCO_URL = '/marca/grupo-villela-branco.png';
// Endereços absolutos para relatórios impressos abertos em outra janela.
export const marcaAbs = (p) => `${typeof window !== 'undefined' ? window.location.origin : ''}${p}`;

export function SimboloVillela({ className = 'w-9 h-9' }) {
  return <img src={SIMBOLO_URL} alt="Villela Exchange" className={`${className} flex-shrink-0 object-contain`} />;
}

export function SeloGrupoVillela({ tema = 'escuro', className = '', altura = 'h-7' }) {
  const escuro = tema === 'escuro';
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <span className={`text-[10px] uppercase tracking-[0.14em] ${escuro ? 'text-white/50' : 'text-slate-500'}`}>Uma vertical do</span>
      <img src={escuro ? GRUPO_BRANCO_URL : GRUPO_URL} alt="Grupo Villela" className={`${altura} w-auto object-contain`} />
    </div>
  );
}

// Faixa de marca para páginas públicas (clientes, parceiros, indicadores).
export function BarraMarca({ subtitulo = 'Uma vertical do Grupo Villela', tema = 'escuro', className = '' }) {
  const escuro = tema === 'escuro';
  return (
    <div className={`flex items-center justify-between gap-4 ${className}`}>
      <div className="flex items-center gap-3">
        <SimboloVillela className="w-10 h-10" />
        <div className="leading-tight">
          <p className={`font-bold text-sm ${escuro ? 'text-white' : 'text-slate-900'}`}>Villela Exchange</p>
          <p className={`text-[11px] ${escuro ? 'text-white/55' : 'text-slate-500'}`}>{subtitulo}</p>
        </div>
      </div>
      <img src={escuro ? GRUPO_BRANCO_URL : GRUPO_URL} alt="Grupo Villela" className="hidden sm:block h-8 w-auto object-contain" />
    </div>
  );
}
