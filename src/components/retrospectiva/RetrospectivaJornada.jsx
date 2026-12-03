import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import html2canvas from 'html2canvas';
import { base44 } from '@/api/base44Client';
import { X, ChevronLeft, ChevronRight, Pause, Play, Download, RotateCcw, Sparkles, Loader2 } from 'lucide-react';

// "Sua Jornada {ano}" — retrospectiva em stories (estilo Spotify Wrapped) para gerentes e vendedores.
// Os números vêm da função retrospectivaJornada (calculada no servidor, só do próprio usuário).

const DURACAO = 7000;
const OURO = '#D9BE7F';
const fmt = (n) => Number(n || 0).toLocaleString('pt-BR');
const brl = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const dataBR = (d) => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }) : '');

const SELOS = {
  prospeccao: { titulo: 'Máquina de Prospecção', frase: 'Ninguém fica sem resposta com você por perto. Seu ritmo de contatos puxou o ano.', emoji: '🚀' },
  vendas: { titulo: 'Fechador Nato', frase: 'Você transformou conversas em contratos como poucos. O ano foi de assinaturas.', emoji: '🏆' },
  relacionamento: { titulo: 'Guardião da Carteira', frase: 'Seus clientes sabem que podem contar com você. Relacionamento é o seu superpoder.', emoji: '🤝' },
  cambio: { titulo: 'Mestre do Câmbio', frase: 'Cotação, spread e liquidação: você domina o vaivém das moedas.', emoji: '💱' },
  estrategista: { titulo: 'Estrategista', frase: 'Estudos e propostas bem amarrados. Você pensa antes, para o cliente ganhar depois.', emoji: '🧭' },
  aprendiz: { titulo: 'Eterno Aprendiz', frase: 'Você investiu em conhecimento como ninguém. E isso aparece em cada atendimento.', emoji: '🎓' },
  presenca: { titulo: 'Presença Constante', frase: 'Dia após dia, você esteve lá. Consistência é o que constrói resultado.', emoji: '⭐' },
};

// Fundos de cada cartão: grafite com luzes de cor
const FUNDOS = [
  ['#0B111C', '#3a2f12', '#CFAE68'], ['#0B111C', '#0d3b36', '#2BB39A'], ['#0B111C', '#1d2a55', '#6C8CFF'],
  ['#0B111C', '#45213a', '#E07AB5'], ['#0B111C', '#3b2a12', '#F0A04B'], ['#0B111C', '#123a2a', '#4CC38A'],
];

function Contador({ valor, formato = fmt, duracao = 1400 }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf; const t0 = performance.now();
    const passo = (t) => {
      const p = Math.min(1, (t - t0) / duracao);
      setV(valor * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [valor, duracao]);
  return <>{formato(Math.round(v))}</>;
}

const Rotulo = ({ children }) => (
  <div className="text-[11px] tracking-[0.28em] uppercase font-semibold mb-5" style={{ color: OURO }}>{children}</div>
);
const Grande = ({ children }) => (
  <div className="font-black leading-[0.95] tracking-tight text-white" style={{ fontSize: 'clamp(54px, 15vw, 96px)' }}>{children}</div>
);
const Texto = ({ children, className = '' }) => (
  <div className={`text-[19px] leading-snug text-white/85 ${className}`}>{children}</div>
);
const Linha = ({ rotulo, valor }) => (
  <div className="flex items-baseline justify-between gap-4 py-2.5 border-b border-white/10">
    <span className="text-white/65 text-[15px]">{rotulo}</span>
    <span className="text-white font-bold text-[17px] text-right">{valor}</span>
  </div>
);
const Aparece = ({ children, atraso = 0 }) => (
  <motion.div initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: atraso, duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }}>{children}</motion.div>
);

function montarCartoes(d) {
  const c = [];
  const p = d.presenca || {}, pr = d.prospeccao || {}, rel = d.relacionamento || {}, v = d.vendas || {};
  const ano = d.ano;

  c.push({ id: 'abertura', render: () => (
    <div className="text-center">
      <Aparece><div className="text-6xl mb-6">✨</div></Aparece>
      <Aparece atraso={0.2}><div className="font-black text-white leading-tight" style={{ fontSize: 'clamp(38px, 10vw, 58px)' }}>{d.pessoa?.nome ? `${d.pessoa.nome},` : ''}<br />{ano} foi o seu ano.</div></Aparece>
      <Aparece atraso={0.7}><Texto className="mt-6">Preparamos uma retrospectiva da sua jornada na Villela Exchange. Toque para avançar.</Texto></Aparece>
    </div>
  ) });

  if (p.horas > 0 || p.dias_ativos > 0) c.push({ id: 'presenca', render: () => (
    <div>
      <Rotulo>Tempo no portal</Rotulo>
      <Aparece><Grande><Contador valor={p.horas || p.dias_ativos} /></Grande></Aparece>
      <Aparece atraso={0.3}><Texto className="mt-3">{p.horas > 0 ? 'horas dedicadas ao portal em ' + ano : 'dias de trabalho no portal em ' + ano}</Texto></Aparece>
      <Aparece atraso={0.8}>
        <div className="mt-8">
          {p.horas > 0 && <Linha rotulo="Dias ativos" valor={fmt(p.dias_ativos)} />}
          {p.dia_pico && <Linha rotulo="Seu dia mais forte" valor={p.dia_pico} />}
          {p.hora_pico !== null && p.hora_pico !== undefined && <Linha rotulo="Horário de pico" valor={`${String(p.hora_pico).padStart(2, '0')}h`} />}
          {p.primeiro_acesso && <Linha rotulo="Primeiro acesso do ano" valor={dataBR(p.primeiro_acesso)} />}
        </div>
      </Aparece>
      {(p.coruja || p.madrugador) && <Aparece atraso={1.4}><Texto className="mt-6 text-[17px]">{p.coruja ? '🦉 Coruja de plantão: seus melhores momentos vieram depois das 20h.' : '🌅 Madrugador: você começava antes de todo mundo.'}</Texto></Aparece>}
    </div>
  ) });

  if (p.top_paginas?.length) c.push({ id: 'paginas', render: () => (
    <div>
      <Rotulo>Seus lugares favoritos</Rotulo>
      <Aparece><div className="font-black text-white text-[34px] leading-tight mb-8">As telas que mais viram você passar</div></Aparece>
      {p.top_paginas.map((t, i) => (
        <Aparece key={t.pagina} atraso={0.4 + i * 0.35}>
          <div className="flex items-center gap-5 py-3">
            <div className="font-black text-[46px] w-12" style={{ color: OURO }}>{i + 1}</div>
            <div><div className="text-white font-bold text-[22px]">{t.pagina}</div><div className="text-white/60 text-sm">{fmt(t.acessos)} acessos</div></div>
          </div>
        </Aparece>
      ))}
    </div>
  ) });

  if (pr.contatos > 0) c.push({ id: 'prospeccao', render: () => (
    <div>
      <Rotulo>Prospecção</Rotulo>
      <Aparece><Grande><Contador valor={pr.contatos} /></Grande></Aparece>
      <Aparece atraso={0.3}><Texto className="mt-3">contatos com leads ao longo do ano</Texto></Aparece>
      <Aparece atraso={0.8}>
        <div className="mt-8">
          {pr.ligacoes > 0 && <Linha rotulo="Ligações" valor={fmt(pr.ligacoes)} />}
          {pr.whatsapp > 0 && <Linha rotulo="Mensagens de WhatsApp" valor={fmt(pr.whatsapp)} />}
          {pr.dia_recorde && <Linha rotulo="Dia recorde" valor={`${dataBR(pr.dia_recorde)} · ${fmt(pr.dia_recorde_qtd)}`} />}
          {pr.tempo_medio_primeiro_toque_min !== null && pr.tempo_medio_primeiro_toque_min !== undefined && <Linha rotulo="Tempo médio até o 1º toque" valor={`${fmt(pr.tempo_medio_primeiro_toque_min)} min`} />}
          {pr.leads_convertidos > 0 && <Linha rotulo="Leads que viraram clientes" valor={fmt(pr.leads_convertidos)} />}
        </div>
      </Aparece>
    </div>
  ) });

  if (rel.interacoes > 0) c.push({ id: 'relacionamento', render: () => (
    <div>
      <Rotulo>Relacionamento</Rotulo>
      <Aparece><Grande><Contador valor={rel.interacoes} /></Grande></Aparece>
      <Aparece atraso={0.3}><Texto className="mt-3">interações registradas com <b>{fmt(rel.clientes_unicos)}</b> clientes diferentes</Texto></Aparece>
      {rel.cliente_top && <Aparece atraso={1}>
        <div className="mt-10 rounded-2xl p-5 bg-white/[0.06] border border-white/10">
          <div className="text-white/60 text-sm mb-1">O cliente que mais ouviu a sua voz</div>
          <div className="text-white font-bold text-[22px] leading-tight">{rel.cliente_top}</div>
          <div className="text-sm mt-1" style={{ color: OURO }}>{fmt(rel.cliente_top_qtd)} interações</div>
        </div>
      </Aparece>}
    </div>
  ) });

  if (v.clientes_conquistados > 0 || v.lancamentos > 0) c.push({ id: 'vendas', render: () => (
    <div>
      <Rotulo>Vendas</Rotulo>
      <Aparece><Grande><Contador valor={v.clientes_conquistados || v.lancamentos} /></Grande></Aparece>
      <Aparece atraso={0.3}><Texto className="mt-3">{v.clientes_conquistados ? 'clientes conquistados em ' + ano : 'lançamentos de venda em ' + ano}</Texto></Aparece>
      {v.primeira_venda && <Aparece atraso={1}>
        <div className="mt-10 rounded-2xl p-5 bg-white/[0.06] border border-white/10">
          <div className="text-white/60 text-sm mb-1">Tudo começou em {dataBR(v.primeira_venda.data)}</div>
          <div className="text-white font-bold text-[20px] leading-tight">{v.primeira_venda.cliente}</div>
          {v.primeira_venda.produto && <div className="text-sm mt-1" style={{ color: OURO }}>{v.primeira_venda.produto}</div>}
        </div>
      </Aparece>}
    </div>
  ) });

  if (v.recebido > 0) c.push({ id: 'valores', render: () => {
    const max = Math.max(...(v.serie_mensal || [0]), 1);
    return (
      <div>
        <Rotulo>Resultado</Rotulo>
        <Aparece><div className="font-black text-white leading-none tracking-tight" style={{ fontSize: 'clamp(40px, 11vw, 70px)' }}><Contador valor={v.recebido} formato={brl} /></div></Aparece>
        <Aparece atraso={0.3}><Texto className="mt-3">em vendas registradas no ano</Texto></Aparece>
        <Aparece atraso={0.7}>
          <div className="mt-10 flex items-end gap-1.5 h-36">
            {(v.serie_mensal || []).map((x, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
                <motion.div className="w-full rounded-t-md" initial={{ height: 0 }} animate={{ height: `${Math.max(3, (x / max) * 120)}px` }}
                  transition={{ delay: 0.9 + i * 0.06, duration: 0.6 }}
                  style={{ background: v.melhor_mes && x === max ? `linear-gradient(180deg, #F3DFA8, ${OURO})` : 'rgba(255,255,255,0.18)' }} />
                <span className="text-[10px] text-white/50">{'JFMAMJJASOND'[i]}</span>
              </div>
            ))}
          </div>
        </Aparece>
        {v.melhor_mes && <Aparece atraso={1.8}><Texto className="mt-6 text-[17px]">Seu mês de ouro foi <b style={{ color: OURO }}>{v.melhor_mes.mes}</b>, com {brl(v.melhor_mes.valor)}.</Texto></Aparece>}
      </div>
    );
  } });

  if (v.produto_top) c.push({ id: 'produto', render: () => (
    <div className="text-center">
      <Rotulo>Seu produto do ano</Rotulo>
      <Aparece><div className="font-black text-white leading-tight" style={{ fontSize: 'clamp(40px, 11vw, 68px)' }}>{v.produto_top.produto}</div></Aparece>
      <Aparece atraso={0.5}><Texto className="mt-5">{fmt(v.produto_top.vendas)} {v.produto_top.vendas === 1 ? 'venda' : 'vendas'} com a sua assinatura{v.produtos_diferentes > 1 ? `, em um portfólio de ${v.produtos_diferentes} produtos que você vendeu.` : '.'}</Texto></Aparece>
    </div>
  ) });

  if (d.comissoes?.total > 0) c.push({ id: 'comissoes', render: () => (
    <div>
      <Rotulo>Comissões</Rotulo>
      <Aparece><div className="font-black text-white leading-none tracking-tight" style={{ fontSize: 'clamp(40px, 11vw, 70px)' }}><Contador valor={d.comissoes.total} formato={brl} /></div></Aparece>
      <Aparece atraso={0.4}><Texto className="mt-4">gerados em comissões para você em {ano}. Cada contato valeu a pena.</Texto></Aparece>
    </div>
  ) });

  if (d.metas?.meses_com_meta > 0) c.push({ id: 'metas', render: () => (
    <div>
      <Rotulo>Metas</Rotulo>
      <Aparece><Grande><Contador valor={d.metas.meses_batidos} /><span className="text-white/40">/{d.metas.meses_com_meta}</span></Grande></Aparece>
      <Aparece atraso={0.3}><Texto className="mt-3">{d.metas.meses_batidos ? 'meses com a meta batida' : 'meses com meta definida. 2027 é a vez de virar esse jogo!'}</Texto></Aparece>
      <Aparece atraso={0.8}>
        <div className="mt-8 flex flex-wrap gap-2">
          {Array.from({ length: d.metas.meses_com_meta }).map((_, i) => (
            <motion.div key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1 + i * 0.08 }}
              className="w-9 h-9 rounded-full flex items-center justify-center text-sm"
              style={{ background: i < d.metas.meses_batidos ? OURO : 'rgba(255,255,255,0.1)', color: '#0B111C' }}>{i < d.metas.meses_batidos ? '✓' : ''}</motion.div>
          ))}
        </div>
      </Aparece>
    </div>
  ) });

  if (d.estudos?.estudos > 0 || d.estudos?.propostas > 0) c.push({ id: 'estudos', render: () => (
    <div>
      <Rotulo>Estudos e propostas</Rotulo>
      <Aparece><Grande><Contador valor={d.estudos.estudos + d.estudos.propostas} /></Grande></Aparece>
      <Aparece atraso={0.3}><Texto className="mt-3">estudos e propostas técnicas com a sua participação</Texto></Aparece>
      <Aparece atraso={0.8}><div className="mt-8">
        <Linha rotulo="Estudos de viabilidade" valor={fmt(d.estudos.estudos)} />
        <Linha rotulo="Propostas técnicas" valor={fmt(d.estudos.propostas)} />
        {d.estudos.propostas_aceitas > 0 && <Linha rotulo="Aprovadas ou enviadas" valor={fmt(d.estudos.propostas_aceitas)} />}
      </div></Aparece>
    </div>
  ) });

  if (d.cambio?.cotacoes > 0) c.push({ id: 'cambio', render: () => (
    <div>
      <Rotulo>Câmbio</Rotulo>
      <Aparece><Grande><Contador valor={d.cambio.cotacoes} /></Grande></Aparece>
      <Aparece atraso={0.3}><Texto className="mt-3">cotações de câmbio emitidas</Texto></Aparece>
      {d.cambio.liquidadas > 0 && <Aparece atraso={0.8}><div className="mt-8">
        <Linha rotulo="Operações liquidadas" valor={fmt(d.cambio.liquidadas)} />
        <Linha rotulo="Volume operado" valor={brl(d.cambio.volume)} />
      </div></Aparece>}
    </div>
  ) });

  if (d.treinamento?.aulas > 0) c.push({ id: 'treino', render: () => (
    <div>
      <Rotulo>Treinamento</Rotulo>
      <Aparece><Grande><Contador valor={d.treinamento.aulas} /></Grande></Aparece>
      <Aparece atraso={0.3}><Texto className="mt-3">aulas concluídas. Conhecimento que vira resultado.</Texto></Aparece>
    </div>
  ) });

  if (v.top_percent) c.push({ id: 'ranking', render: () => (
    <div className="text-center">
      <Rotulo>Entre os destaques</Rotulo>
      <Aparece><Texto>Você ficou entre os</Texto></Aparece>
      <Aparece atraso={0.3}><div className="font-black leading-none my-3" style={{ fontSize: 'clamp(80px, 24vw, 150px)', color: OURO }}><Contador valor={v.top_percent} />%</div></Aparece>
      <Aparece atraso={0.7}><Texto>que mais venderam na Villela Exchange em {ano}.</Texto></Aparece>
    </div>
  ) });

  const selo = SELOS[d.selo] || SELOS.presenca;
  c.push({ id: 'selo', confete: true, render: () => (
    <div className="text-center">
      <Rotulo>Seu perfil do ano</Rotulo>
      <motion.div initial={{ scale: 0.3, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 12, delay: 0.2 }}
        className="mx-auto w-40 h-40 rounded-full flex items-center justify-center text-7xl mb-8"
        style={{ background: `radial-gradient(circle at 35% 30%, #F7E7BE, ${OURO} 55%, #8a6d2c)`, boxShadow: '0 30px 80px -20px rgba(217,190,127,.7)' }}>{selo.emoji}</motion.div>
      <Aparece atraso={0.7}><div className="font-black text-white text-[40px] leading-tight">{selo.titulo}</div></Aparece>
      <Aparece atraso={1.1}><Texto className="mt-4">{selo.frase}</Texto></Aparece>
    </div>
  ) });

  c.push({ id: 'resumo', final: true });
  return c;
}

// Cartão compartilhável: só contagens e o selo (sem valores em R$)
function CartaoResumo({ d, refCartao }) {
  const selo = SELOS[d.selo] || SELOS.presenca;
  const itens = [
    d.vendas?.clientes_conquistados > 0 && ['Clientes conquistados', d.vendas.clientes_conquistados],
    d.prospeccao?.contatos > 0 && ['Contatos com leads', d.prospeccao.contatos],
    d.relacionamento?.interacoes > 0 && ['Interações com clientes', d.relacionamento.interacoes],
    d.presenca?.dias_ativos > 0 && ['Dias ativos no portal', d.presenca.dias_ativos],
    d.metas?.meses_batidos > 0 && ['Meses com meta batida', d.metas.meses_batidos],
    d.cambio?.cotacoes > 0 && ['Cotações de câmbio', d.cambio.cotacoes],
    d.estudos?.estudos > 0 && ['Estudos de viabilidade', d.estudos.estudos],
    d.treinamento?.aulas > 0 && ['Aulas concluídas', d.treinamento.aulas],
  ].filter(Boolean).slice(0, 4);
  return (
    <div ref={refCartao} className="relative overflow-hidden rounded-[28px] p-7 w-full"
      style={{ background: 'linear-gradient(155deg, #1a1608 0%, #0B111C 45%, #0d1a2b 100%)', border: '1px solid rgba(217,190,127,.35)' }}>
      <div className="absolute -top-24 -right-20 w-64 h-64 rounded-full" style={{ background: 'radial-gradient(circle, rgba(217,190,127,.35), transparent 70%)' }} />
      <div className="relative">
        <div className="flex items-center justify-between">
          <div className="text-[11px] tracking-[0.3em] uppercase font-semibold" style={{ color: OURO }}>Villela Exchange</div>
          <div className="text-white/60 text-xs font-semibold">{d.ano}</div>
        </div>
        <div className="mt-5 text-white/70 text-sm">A jornada de</div>
        <div className="text-white font-black text-[30px] leading-tight">{d.pessoa?.nome_completo || d.pessoa?.nome}</div>
        <div className="mt-5 flex items-center gap-3 rounded-2xl px-4 py-3" style={{ background: 'rgba(217,190,127,.12)', border: '1px solid rgba(217,190,127,.3)' }}>
          <div className="text-3xl">{selo.emoji}</div>
          <div><div className="text-white/60 text-[11px] uppercase tracking-wider">Perfil do ano</div><div className="text-white font-bold text-[17px]">{selo.titulo}</div></div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          {itens.map(([r, n]) => (
            <div key={r} className="rounded-2xl p-3.5 bg-white/[0.05] border border-white/10">
              <div className="font-black text-[28px] leading-none" style={{ color: OURO }}>{fmt(n)}</div>
              <div className="text-white/70 text-[12px] mt-1.5 leading-tight">{r}</div>
            </div>
          ))}
        </div>
        {d.vendas?.top_percent && <div className="mt-4 text-white/80 text-sm">Entre os <b style={{ color: OURO }}>{d.vendas.top_percent}%</b> que mais venderam no ano.</div>}
        <div className="mt-5 text-white/45 text-[11px]">#SuaJornada{d.ano} · Rumo a {d.ano + 1}</div>
      </div>
    </div>
  );
}

export default function RetrospectivaJornada({ ano, vendedorId, onClose }) {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState('');
  const [i, setI] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [progresso, setProgresso] = useState(0);
  const [baixando, setBaixando] = useState(false);
  const refCartao = useRef(null);
  const segurando = useRef(null);
  const segurou = useRef(false);
  const ignorarClique = useRef(false);

  useEffect(() => {
    let vivo = true;
    base44.functions.invoke('retrospectivaJornada', { ano, ...(vendedorId ? { vendedor_id: vendedorId } : {}) })
      .then((r) => {
        const d = r?.data ?? r;
        if (!vivo) return;
        if (d?.error) setErro(d.error);
        else if (d?.disponivel === false) setErro(d.motivo || 'Retrospectiva indisponível para este usuário.');
        else setDados(d);
      })
      .catch((e) => vivo && setErro(e?.response?.data?.error || 'Não foi possível montar sua retrospectiva agora.'));
    return () => { vivo = false; };
  }, [ano, vendedorId]);

  const cartoes = useMemo(() => (dados ? montarCartoes(dados) : []), [dados]);
  const atual = cartoes[i];
  const fundo = FUNDOS[i % FUNDOS.length];

  const ir = useCallback((n) => {
    setI((x) => Math.max(0, Math.min(cartoes.length - 1, x + n)));
    setProgresso(0);
  }, [cartoes.length]);

  // Autoavanço com barra de progresso
  useEffect(() => {
    if (!atual || atual.final || pausado) return;
    let raf; let t0 = performance.now() - progresso * DURACAO;
    const passo = (t) => {
      const p = (t - t0) / DURACAO;
      if (p >= 1) { ir(1); return; }
      setProgresso(p);
      raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, pausado, atual]);

  useEffect(() => {
    if (atual?.confete) {
      confetti({ particleCount: 140, spread: 90, origin: { y: 0.55 }, colors: ['#D9BE7F', '#F3DFA8', '#ffffff', '#2BB39A'], zIndex: 2000 });
    }
  }, [atual]);

  useEffect(() => {
    const tecla = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') ir(1);
      else if (e.key === 'ArrowLeft') ir(-1);
      else if (e.key === ' ') { e.preventDefault(); setPausado((p) => !p); }
    };
    window.addEventListener('keydown', tecla);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', tecla); document.body.style.overflow = overflow; };
  }, [ir, onClose]);

  const toque = (e) => {
    if (atual?.final) return;
    if (ignorarClique.current) { ignorarClique.current = false; return; }
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
    ir(x < e.currentTarget.clientWidth * 0.3 ? -1 : 1);
  };
  // Segurar o dedo pausa (como nos stories); soltar retoma
  const segurar = () => { segurando.current = setTimeout(() => { segurou.current = true; setPausado(true); }, 250); };
  const soltar = () => {
    clearTimeout(segurando.current);
    if (segurou.current) { segurou.current = false; ignorarClique.current = true; setPausado(false); }
  };

  const baixarImagem = async () => {
    if (!refCartao.current) return;
    setBaixando(true);
    try {
      const canvas = await html2canvas(refCartao.current, { backgroundColor: '#0B111C', scale: 3, useCORS: true });
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `minha-jornada-${dados.ano}.png`;
      a.click();
    } finally { setBaixando(false); }
  };

  return createPortal(
    <div className="fixed inset-0 z-[1000] flex items-center justify-center" style={{ background: 'rgba(3,6,12,.92)', backdropFilter: 'blur(10px)' }}>
      <div className="relative w-full h-full sm:h-[min(92vh,820px)] sm:w-[min(460px,94vw)] sm:rounded-[32px] overflow-hidden shadow-2xl select-none"
        style={{ background: `radial-gradient(120% 70% at 85% 0%, ${fundo[1]} 0%, transparent 60%), radial-gradient(90% 60% at 0% 100%, ${fundo[2]}33 0%, transparent 60%), ${fundo[0]}`, transition: 'background 0.8s ease' }}>

        {/* Barras de progresso */}
        {cartoes.length > 0 && (
          <div className="absolute top-0 inset-x-0 z-20 flex gap-1 px-4 pt-4">
            {cartoes.map((_, k) => (
              <div key={k} className="h-[3px] flex-1 rounded-full bg-white/20 overflow-hidden">
                <div className="h-full bg-white rounded-full" style={{ width: k < i ? '100%' : k === i ? `${(atual?.final ? 1 : progresso) * 100}%` : '0%' }} />
              </div>
            ))}
          </div>
        )}

        {/* Topo */}
        <div className="absolute top-7 inset-x-0 z-20 flex items-center justify-between px-4">
          <div className="flex items-center gap-2 text-white/80 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" style={{ color: OURO }} /> Sua Jornada {ano}
          </div>
          <div className="flex items-center gap-1">
            {atual && !atual.final && (
              <button onClick={() => setPausado((p) => !p)} className="p-2 rounded-full text-white/80 hover:bg-white/10" aria-label={pausado ? 'Continuar' : 'Pausar'}>
                {pausado ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>
            )}
            <button onClick={onClose} className="p-2 rounded-full text-white/80 hover:bg-white/10" aria-label="Fechar"><X className="w-5 h-5" /></button>
          </div>
        </div>

        {/* Conteúdo */}
        <div className="absolute inset-0 flex items-center px-8 pt-20 pb-14" onClick={toque} onPointerDown={segurar} onPointerUp={soltar} onPointerLeave={soltar}>
          {!dados && !erro && (
            <div className="w-full text-center text-white/80">
              <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" style={{ color: OURO }} />
              Reunindo os momentos do seu ano…
            </div>
          )}
          {erro && (
            <div className="w-full text-center text-white/85">
              <div className="text-5xl mb-4">🗂️</div>
              <div className="text-lg">{erro}</div>
            </div>
          )}
          <AnimatePresence mode="wait">
            {atual && (
              <motion.div key={atual.id} className="w-full" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.02 }} transition={{ duration: 0.35 }}>
                {atual.final ? (
                  <div onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
                    <Aparece><CartaoResumo d={dados} refCartao={refCartao} /></Aparece>
                    <Aparece atraso={0.4}>
                      <div className="mt-5 grid grid-cols-2 gap-2.5">
                        <button onClick={baixarImagem} disabled={baixando} className="vx-btn-primary rounded-full py-3 text-sm font-bold flex items-center justify-center gap-2"
                          style={{ '--vx-acc': OURO, '--vx-acc2': '#F3DFA8', '--vx-on-acc': '#0B111C', '--vx-glow': 'rgba(217,190,127,.6)' }}>
                          {baixando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Baixar imagem
                        </button>
                        <button onClick={() => { setI(0); setProgresso(0); setPausado(false); }} className="rounded-full py-3 text-sm font-semibold text-white bg-white/10 hover:bg-white/15 flex items-center justify-center gap-2">
                          <RotateCcw className="w-4 h-4" /> Rever
                        </button>
                      </div>
                      <div className="mt-4 text-center text-white/50 text-xs">A imagem mostra só contagens e o seu perfil — sem valores em R$.</div>
                    </Aparece>
                  </div>
                ) : atual.render()}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Setas (desktop) */}
        {atual && (
          <>
            {i > 0 && <button onClick={() => ir(-1)} className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Anterior"><ChevronLeft className="w-5 h-5" /></button>}
            {!atual.final && <button onClick={() => ir(1)} className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Próximo"><ChevronRight className="w-5 h-5" /></button>}
          </>
        )}
        {pausado && atual && !atual.final && <div className="absolute bottom-5 inset-x-0 text-center text-white/60 text-xs z-20">Pausado · toque no ▶ para continuar</div>}
      </div>
    </div>,
    document.body,
  );
}

// Período em que a retrospectiva fica disponível: dezembro do ano e janeiro do ano seguinte.
export function anoRetrospectivaAtiva(hoje = new Date()) {
  const m = hoje.getMonth();
  if (m === 11) return hoje.getFullYear();
  if (m === 0) return hoje.getFullYear() - 1;
  return null;
}
