import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useMotionValue, animate } from 'framer-motion';
import confetti from 'canvas-confetti';
import html2canvas from 'html2canvas';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { X, ChevronLeft, ChevronRight, Download, RotateCcw, Sparkles, Loader2, Check } from 'lucide-react';

// ─────────────────────────────────────────────────────────────────────────────
// "Sua Jornada {ano}" — retrospectiva interativa (inspirada no Spotify Wrapped)
// Capítulos com imagem em movimento, palpites, quizzes, revelações e uma coleção
// de peças que se monta até o cartão final compartilhável.
// ─────────────────────────────────────────────────────────────────────────────

// Cores do tema ativo (variáveis CSS definidas no painel; padrão = ouro clássico)
const OURO = 'var(--j-acc)';
const OURO_CLARO = 'var(--j-claro)';
// Moedas são sempre de ouro, independentemente do tema
const OURO_HEX = '#D9BE7F';
const OURO_CLARO_HEX = '#F3DFA8';
const SERIF = "'Fraunces', 'Playfair Display', Georgia, serif";
const MIDIA = 'https://media.base44.com/images/public/698a1739c50002e4d14fa547/';
export const IMAGENS_JORNADA = {
  ondas: MIDIA + 'f768a259ae59d6f8143397abb232f84f_generated_e706c24c.jpg',
  ampulheta: MIDIA + '335d98176b69991b32c303d041714d2e_generated_20cb70c8.jpg',
  avioes: MIDIA + '6ab2bc7cf5499947a7e539ae6eb8054e_generated_93706375.jpg',
  fios: MIDIA + 'f02ea12710aeedd8156aafb5f91ee5c3_generated_8b02f4d2.jpg',
  escada: MIDIA + '0efbfcecb91fc7a009b7ed85e811e569_generated_b704033b.jpg',
  moedas: MIDIA + '4218dd8b8f94836cbad4f4bc1cccee37_generated_6ef2104e.jpg',
  alvo: MIDIA + 'bea558b3018ca42c9a1a04cb4263bab4_generated_a3c37a36.jpg',
  confete: MIDIA + 'e591df86b0cea110b07f67760d793e72_generated_d3fba2c3.jpg',
};
const IMG = IMAGENS_JORNADA;

const fmt = (n) => Number(n || 0).toLocaleString('pt-BR');
const brl = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const dataBR = (d) => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }) : '');
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const embaralhar = (xs) => xs.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const GRAO = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='.55'/></svg>\")";

// Perfil do ano (selo) e a "moeda do ano" — a brincadeira equivalente à "idade musical"
const SELOS = {
  prospeccao: { titulo: 'Máquina de Prospecção', frase: 'Ninguém fica sem resposta com você por perto.' },
  vendas: { titulo: 'Fechador Nato', frase: 'Você transformou conversas em contratos como poucos.' },
  relacionamento: { titulo: 'Guardião da Carteira', frase: 'Seus clientes sabem que podem contar com você.' },
  cambio: { titulo: 'Mestre do Câmbio', frase: 'Cotação, spread e liquidação: você domina o vaivém das moedas.' },
  estrategista: { titulo: 'Estrategista', frase: 'Estudos e propostas bem amarrados. Você pensa antes, o cliente ganha depois.' },
  aprendiz: { titulo: 'Eterno Aprendiz', frase: 'Você investiu em conhecimento como ninguém.' },
  presenca: { titulo: 'Presença Constante', frase: 'Dia após dia, você esteve lá. Consistência constrói resultado.' },
};
const MOEDAS = {
  vendas: { simbolo: '$', nome: 'Dólar', bandeira: '🇺🇸', frase: 'Forte, desejado e referência para todo mundo à sua volta.' },
  prospeccao: { simbolo: '¥', nome: 'Iene', bandeira: '🇯🇵', frase: 'Alto volume e circulação constante. Você não para.' },
  relacionamento: { simbolo: '₣', nome: 'Franco Suíço', bandeira: '🇨🇭', frase: 'Confiança inabalável. O porto seguro dos seus clientes.' },
  cambio: { simbolo: '€', nome: 'Euro', bandeira: '🇪🇺', frase: 'Cruza fronteiras com naturalidade e fala vários idiomas.' },
  estrategista: { simbolo: '£', nome: 'Libra', bandeira: '🇬🇧', frase: 'Sofisticação e estratégia de longo prazo.', artigo: 'a' },
  aprendiz: { simbolo: 'S$', nome: 'Dólar de Singapura', bandeira: '🇸🇬', frase: 'Disciplina, inovação e crescimento constante. Você não para de evoluir.' },
  presenca: { simbolo: 'R$', nome: 'Real', bandeira: '🇧🇷', frase: 'Presente todos os dias, em cada transação.' },
};

// Temas: cada moeda do ano tem paleta e imagens próprias. A jornada começa em ouro clássico e
// assume o tema da pessoa no momento em que a moeda é revelada (logo no início).
const img = (h) => MIDIA + h + '.jpg';
const TEMAS = {
  vendas: { nome: 'Ouro Clássico', acc: '#D9BE7F', claro: '#F3DFA8', rgb: '217,190,127', brilho: '#FBF0CF', sombra: '#8a6d2c', tinta: '#4a3a14',
    img: { hero: IMG.ampulheta, movimento: IMG.avioes, conexao: IMG.fios, conquista: IMG.escada, meta: IMG.alvo, celebracao: IMG.confete } },
  prospeccao: { nome: 'Laca', acc: '#E0644F', claro: '#F7B9A6', rgb: '224,100,79', brilho: '#FFE0D6', sombra: '#7a2418', tinta: '#4a1610',
    img: { hero: img('70b5ea26a1c17bf639dca556f223ecd2_generated_c506b068'), movimento: img('3a90708fbb39e8a336a27ecd10abb01f_generated_ccd3ad4a'), conexao: img('2b22c724b927dd69100a82585aa18983_generated_6c67a2df'), celebracao: img('3392e08062b0acffa4b4c237b3bf57a2_generated_0b519f2e') } },
  relacionamento: { nome: 'Esmeralda Alpina', acc: '#3CC9A4', claro: '#B5F2DF', rgb: '60,201,164', brilho: '#E3FFF6', sombra: '#14624f', tinta: '#0d3b30',
    img: { hero: img('46540f4d5ee3123f6e1b96faa8977637_generated_94ed84c5'), movimento: img('6087e679b9ae3bf05842e62ea61e768c_generated_c8ca04df'), conexao: img('eab3f6498f09c3f01e5c2a73008f771a_generated_40865ad7'), celebracao: img('52a36dd957c732fb5bf4b640fb07a866_generated_2a3bfb82') } },
  cambio: { nome: 'Cobalto', acc: '#6F95FF', claro: '#C9D8FF', rgb: '111,149,255', brilho: '#EEF3FF', sombra: '#26409a', tinta: '#15245a',
    img: { hero: img('707587f4cc7dc3909587d222edc065ec_generated_abf5fa6c'), movimento: img('72d922691bd14521cb86e2481d4f73da_generated_66981e09'), conexao: img('20f9bd5f9255a1024864a21cc8bc95b6_generated_04c5f1d9'), celebracao: img('8f1cf93ce60c71503e773819502d9dff_generated_beca9cca') } },
  estrategista: { nome: 'Bordô Britânico', acc: '#D06A82', claro: '#F4C3CF', rgb: '208,106,130', brilho: '#FFE9EF', sombra: '#6e2236', tinta: '#3e1320',
    img: { hero: img('c8092c484014c134dfacc9c5f3b09fa9_generated_5ed08db7'), movimento: img('e5ab03d9231a42c6affa24206de8f903_generated_8747c596'), conexao: img('982bbf822cf881b5fe7fbe13b0515425_generated_c781d474'), celebracao: img('a2b173452e6eea81459cad0866b09b8c_generated_03cf5eb9') } },
  aprendiz: { nome: 'Jade Futurista', acc: '#43CFD2', claro: '#BDF4F4', rgb: '67,207,210', brilho: '#E6FFFF', sombra: '#16696b', tinta: '#0c3a3c',
    img: { hero: img('e879f50a9006fee08a14bb0f16e472c3_generated_22bed2ec'), movimento: img('fd97440ae6fbd6e55378e41a93467360_generated_3c9a7452'), conexao: img('bf31fdeadc44f643bd80154be8520f5d_generated_06f1a25b'), celebracao: img('7f1e186cff4f18bdd910aa9297c0b512_generated_f228ba4c') } },
  presenca: { nome: 'Tropical', acc: '#E9C84A', claro: '#FFF0A6', rgb: '233,200,74', brilho: '#FFF9DC', sombra: '#1f6b43', tinta: '#123d27',
    img: { hero: img('3c38a9af19cd71ad45f817998cf52065_generated_03c729da'), movimento: img('842435e4d68dcde82067f340e159fa7b_generated_8a8492db'), conexao: img('196a7906e611e7084ebf0c03dba5401b_generated_05530677'), celebracao: img('cb314b533dab0478177a16eade2813e4_generated_6e0f074c') } },
};
const imagemDoTema = (tema, chave) => tema.img[chave] || (chave === 'conquista' ? tema.img.hero : chave === 'meta' ? tema.img.movimento : null) || IMG[chave] || null;
const varsDoTema = (t) => ({ '--j-acc': t.acc, '--j-claro': t.claro, '--j-rgb': t.rgb, '--j-brilho': t.brilho, '--j-sombra': t.sombra, '--j-tinta': t.tinta });
let temaDoConfete = TEMAS.vendas;
const coresConfete = () => [temaDoConfete.acc, temaDoConfete.claro, '#ffffff', temaDoConfete.brilho];

// ── Peças visuais ─────────────────────────────────────────────────────────────
function Contador({ valor, formato = fmt, duracao = 1.6, atraso = 0 }) {
  const mv = useMotionValue(0);
  const [v, setV] = useState(0);
  useEffect(() => {
    const c = animate(mv, valor, { duration: duracao, delay: atraso, ease: [0.16, 1, 0.3, 1], onUpdate: (x) => setV(x) });
    return () => c.stop();
  }, [valor, duracao, atraso, mv]);
  return <>{formato(Math.round(v))}</>;
}

const Aparece = ({ children, atraso = 0, y = 24, className = '' }) => (
  <motion.div className={className} initial={{ opacity: 0, y, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
    transition={{ delay: atraso, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>{children}</motion.div>
);

// Título com revelação palavra a palavra
function Manchete({ texto, atraso = 0, tamanho = 'clamp(34px, 8.6vw, 50px)', italico = false }) {
  const palavras = String(texto).split(' ');
  return (
    <div style={{ fontFamily: SERIF, fontSize: tamanho, lineHeight: 1.02, fontStyle: italico ? 'italic' : 'normal', fontWeight: 500, letterSpacing: '-0.02em' }} className="text-white">
      {palavras.map((p, i) => (
        <span key={i} className="inline-block overflow-hidden align-bottom mr-[0.22em]">
          <motion.span className="inline-block" initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ delay: atraso + i * 0.07, duration: 0.75, ease: [0.16, 1, 0.3, 1] }}>{p}</motion.span>
        </span>
      ))}
    </div>
  );
}

const Sobretitulo = ({ children, atraso = 0 }) => (
  <Aparece atraso={atraso} y={10}>
    <div className="flex items-center gap-2.5 mb-4">
      <span className="h-px w-7" style={{ background: OURO }} />
      <span className="text-[11px] tracking-[0.32em] uppercase font-semibold" style={{ color: OURO }}>{children}</span>
    </div>
  </Aparece>
);

const NumeroGigante = ({ children, atraso = 0, tamanho = 'clamp(76px, 22vw, 132px)' }) => (
  <Aparece atraso={atraso}>
    <div style={{ fontFamily: SERIF, fontSize: tamanho, lineHeight: 0.9, fontWeight: 600, letterSpacing: '-0.04em',
      background: `linear-gradient(180deg, #fff 0%, ${OURO_CLARO} 55%, ${OURO} 100%)`, WebkitBackgroundClip: 'text', color: 'transparent' }}>{children}</div>
  </Aparece>
);

const Corpo = ({ children, atraso = 0, className = '' }) => (
  <Aparece atraso={atraso}><div className={`text-[17px] leading-relaxed text-white/80 ${className}`}>{children}</div></Aparece>
);

// Fundo de cada cena: imagem com zoom lento (Ken Burns), véu escuro, grão e partículas douradas
function Cena({ imagem, foco = 'center', children, escuro = 0.55 }) {
  const particulas = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ i, x: Math.random() * 100, d: 6 + Math.random() * 8, s: 2 + Math.random() * 3, a: Math.random() * 4 })), []);
  return (
    <div className="absolute inset-0 overflow-hidden">
      {imagem && (
        <motion.div className="absolute inset-[-4%] bg-cover" style={{ backgroundImage: `url(${imagem})`, backgroundPosition: foco }}
          initial={{ scale: 1.15, opacity: 0 }} animate={{ scale: 1.02, opacity: 1 }} transition={{ duration: 14, ease: 'easeOut', opacity: { duration: 1.2 } }} />
      )}
      <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, rgba(7,10,18,${escuro * 0.55}) 0%, rgba(7,10,18,${escuro * 0.5}) 35%, rgba(7,10,18,${Math.min(0.97, escuro + 0.35)}) 72%, rgba(7,10,18,.98) 100%)` }} />
      <div className="absolute inset-0 mix-blend-overlay opacity-[0.22] pointer-events-none" style={{ backgroundImage: GRAO }} />
      {particulas.map((p) => (
        <motion.span key={p.i} className="absolute rounded-full pointer-events-none" style={{ left: `${p.x}%`, bottom: -10, width: p.s, height: p.s, background: OURO_CLARO, boxShadow: `0 0 8px ${OURO}` }}
          animate={{ y: [0, -900], opacity: [0, 0.9, 0] }} transition={{ duration: p.d, delay: p.a, repeat: Infinity, ease: 'linear' }} />
      ))}
      <div className="relative h-full">{children}</div>
    </div>
  );
}

// Faixa de texto correndo (marquee)
const Faixa = ({ texto }) => (
  <div className="absolute left-0 right-0 overflow-hidden pointer-events-none" style={{ top: '18%' }}>
    <motion.div className="whitespace-nowrap" animate={{ x: ['0%', '-50%'] }} transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
      style={{ fontFamily: SERIF, fontSize: 120, fontStyle: 'italic', fontWeight: 300, color: 'transparent', WebkitTextStroke: '1px rgba(var(--j-rgb),.28)', lineHeight: 1 }}>
      {Array.from({ length: 6 }).map(() => texto + ' · ').join('')}
    </motion.div>
  </div>
);

const BotaoOuro = ({ children, onClick, className = '', disabled }) => (
  <motion.button whileTap={{ scale: 0.96 }} whileHover={{ scale: 1.02 }} onClick={onClick} disabled={disabled}
    className={`relative overflow-hidden rounded-full px-7 py-3.5 text-[15px] font-bold disabled:opacity-40 ${className}`}
    style={{ color: '#0B111C', background: `linear-gradient(135deg, var(--j-brilho) 0%, ${OURO} 50%, var(--j-sombra) 100%)`, boxShadow: '0 18px 40px -16px rgba(var(--j-rgb),.8), inset 0 1px 0 rgba(255,255,255,.6)' }}>
    <span className="relative z-10 flex items-center justify-center gap-2">{children}</span>
    <motion.span className="absolute inset-0" style={{ background: 'linear-gradient(110deg, transparent 30%, rgba(255,255,255,.6) 50%, transparent 70%)' }}
      animate={{ x: ['-120%', '120%'] }} transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 1.2 }} />
  </motion.button>
);
const BotaoVidro = ({ children, onClick, className = '' }) => (
  <motion.button whileTap={{ scale: 0.97 }} onClick={onClick}
    className={`rounded-full px-6 py-3 text-[14px] font-semibold text-white border border-white/20 bg-white/[0.08] backdrop-blur-md hover:bg-white/[0.14] ${className}`}>{children}</motion.button>
);

// Layout padrão de cena: conteúdo ancorado embaixo, ações no rodapé
const Palco = ({ children, acoes }) => (
  <div className="h-full overflow-y-auto overscroll-contain" style={{ scrollbarWidth: 'none' }}>
    <div className="min-h-full flex flex-col justify-end px-7 pb-8 pt-24">
      <div>{children}</div>
      {acoes && <div className="mt-7">{acoes}</div>}
    </div>
  </div>
);

// ── Interações ────────────────────────────────────────────────────────────────

// Quiz de múltipla escolha: o usuário escolhe, vê se acertou e então a resposta é revelada
function Quiz({ pergunta, opcoes, correta, onFim, revelar, sobretitulo, atrasoInicial = 0.2 }) {
  const [escolha, setEscolha] = useState(null);
  const acertou = escolha !== null && escolha === correta;
  const responder = (o) => {
    if (escolha !== null) return;
    setEscolha(o);
    if (o === correta) confetti({ particleCount: 70, spread: 70, origin: { y: 0.7 }, colors: coresConfete(), zIndex: 3000 });
    onFim?.(o === correta);
  };
  return (
    <>
      <Sobretitulo atraso={atrasoInicial}>{sobretitulo}</Sobretitulo>
      {escolha === null ? (
        <>
          <Manchete texto={pergunta} atraso={atrasoInicial + 0.1} tamanho="clamp(30px, 7.6vw, 42px)" />
          <div className="mt-7 space-y-2.5">
            {opcoes.map((o, i) => (
              <Aparece key={o} atraso={atrasoInicial + 0.6 + i * 0.09} y={14}>
                <motion.button whileTap={{ scale: 0.98 }} whileHover={{ x: 4 }} onClick={() => responder(o)}
                  className="w-full text-left rounded-2xl px-5 py-4 border border-white/15 bg-white/[0.06] backdrop-blur-md text-white text-[16px] font-semibold flex items-center gap-3 j-borda-hover">
                  <span className="w-7 h-7 rounded-full border border-white/25 flex items-center justify-center text-[12px] text-white/70">{'ABCD'[i]}</span>
                  {o}
                </motion.button>
              </Aparece>
            ))}
          </div>
        </>
      ) : (
        <>
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[13px] font-bold mb-5"
            style={acertou ? { background: OURO, color: '#0B111C' } : { background: 'rgba(255,255,255,.12)', color: '#fff' }}>
            {acertou ? <><Check className="w-4 h-4" /> Acertou em cheio!</> : <>Quase! Você chutou {escolha}</>}
          </motion.div>
          {revelar}
        </>
      )}
    </>
  );
}

// Palpite numérico com controle deslizante
function Palpite({ pergunta, sobretitulo, real, max, unidade, onFim, revelar }) {
  const [valor, setValor] = useState(Math.round(max / 2));
  const [confirmado, setConfirmado] = useState(false);
  const diff = Math.abs(valor - real);
  const perto = diff <= Math.max(3, real * 0.15);
  const confirmar = () => {
    setConfirmado(true);
    if (perto) confetti({ particleCount: 60, spread: 60, origin: { y: 0.7 }, colors: coresConfete(), zIndex: 3000 });
    onFim?.(perto);
  };
  if (confirmado) return (
    <>
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
        className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[13px] font-bold mb-5"
        style={perto ? { background: OURO, color: '#0B111C' } : { background: 'rgba(255,255,255,.12)', color: '#fff' }}>
        {perto ? <><Check className="w-4 h-4" /> Na mosca! Você chutou {fmt(valor)}</> : <>Você chutou {fmt(valor)} · {valor < real ? 'foi mais!' : 'foi menos'}</>}
      </motion.div>
      {revelar}
    </>
  );
  return (
    <>
      <Sobretitulo atraso={0.2}>{sobretitulo}</Sobretitulo>
      <Manchete texto={pergunta} atraso={0.3} tamanho="clamp(30px, 7.6vw, 42px)" />
      <Aparece atraso={0.9}>
        <div className="mt-8 text-center">
          <div style={{ fontFamily: SERIF, fontSize: 64, fontWeight: 600, color: OURO_CLARO, lineHeight: 1 }}>{fmt(valor)}</div>
          <div className="text-white/50 text-sm mt-1">{unidade}</div>
          <input type="range" min={0} max={max} value={valor} onChange={(e) => setValor(Number(e.target.value))} onClick={(e) => e.stopPropagation()}
            className="jornada-range w-full mt-6" style={{ '--p': `${(valor / max) * 100}%` }} />
          <div className="flex justify-between text-[11px] text-white/40 mt-1"><span>0</span><span>{fmt(max)}</span></div>
        </div>
      </Aparece>
      <Aparece atraso={1.1}><div className="mt-6"><BotaoOuro onClick={confirmar} className="w-full">Cravar meu palpite</BotaoOuro></div></Aparece>
    </>
  );
}

// Segurar para revelar (anel que enche)
function SegurarParaRevelar({ rotulo = 'Segure para revelar', onRevelar }) {
  const [p, setP] = useState(0);
  const raf = useRef(null);
  const inicio = useRef(0);
  const comecar = (e) => {
    e.preventDefault();
    inicio.current = performance.now() - p * 1400;
    const passo = (t) => {
      const v = Math.min(1, (t - inicio.current) / 1400);
      setP(v);
      if (v >= 1) { onRevelar(); return; }
      raf.current = requestAnimationFrame(passo);
    };
    raf.current = requestAnimationFrame(passo);
  };
  const parar = () => { cancelAnimationFrame(raf.current); if (p < 1) setP(0); };
  const C = 2 * Math.PI * 46;
  return (
    <div className="flex flex-col items-center">
      <button onPointerDown={comecar} onPointerUp={parar} onPointerLeave={parar} className="relative w-28 h-28 rounded-full touch-none select-none">
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
          <circle cx="50" cy="50" r="46" fill="rgba(255,255,255,.06)" stroke="rgba(255,255,255,.15)" strokeWidth="2" />
          <circle cx="50" cy="50" r="46" fill="none" stroke={OURO} strokeWidth="4" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - p)} />
        </svg>
        <motion.div className="absolute inset-3 rounded-full flex items-center justify-center" animate={{ scale: [1, 1.06, 1] }} transition={{ duration: 1.4, repeat: Infinity }}
          style={{ background: `radial-gradient(circle at 35% 30%, var(--j-brilho), ${OURO} 60%, var(--j-sombra))` }}>
          <Sparkles className="w-8 h-8 text-[#0B111C]" />
        </motion.div>
      </button>
      <div className="mt-4 text-white/70 text-sm">{rotulo}</div>
    </div>
  );
}

// Relógio comercial (hora de pico)
function Relogio({ hora }) {
  const ang = ((hora % 12) / 12) * 360;
  return (
    <svg viewBox="0 0 200 200" className="w-44 h-44">
      <defs><radialGradient id="rg" cx="40%" cy="35%"><stop offset="0" stopColor="#1d2638" /><stop offset="1" stopColor="#0B111C" /></radialGradient></defs>
      <circle cx="100" cy="100" r="92" fill="url(#rg)" stroke={OURO} strokeWidth="2" />
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * 2 * Math.PI;
        return <line key={i} x1={100 + Math.sin(a) * 78} y1={100 - Math.cos(a) * 78} x2={100 + Math.sin(a) * (i % 3 ? 84 : 72)} y2={100 - Math.cos(a) * (i % 3 ? 84 : 72)} stroke={i % 3 ? 'rgba(255,255,255,.35)' : OURO} strokeWidth={i % 3 ? 1.5 : 3} />;
      })}
      {/* o círculo invisível faz o centro do grupo coincidir com o centro do relógio */}
      <motion.g initial={{ rotate: 0 }} animate={{ rotate: ang + 720 }} transition={{ duration: 2.4, ease: [0.16, 1, 0.3, 1], delay: 0.5 }}>
        <circle cx="100" cy="100" r="92" fill="none" />
        <line x1="100" y1="100" x2="100" y2="48" stroke={OURO_CLARO} strokeWidth="5" strokeLinecap="round" />
      </motion.g>
      <motion.g initial={{ rotate: 0 }} animate={{ rotate: 360 * 8 }} transition={{ duration: 2.4, ease: [0.16, 1, 0.3, 1], delay: 0.5 }}>
        <circle cx="100" cy="100" r="92" fill="none" />
        <line x1="100" y1="100" x2="100" y2="30" stroke="rgba(255,255,255,.7)" strokeWidth="2" strokeLinecap="round" />
      </motion.g>
      <circle cx="100" cy="100" r="6" fill={OURO} />
    </svg>
  );
}

// Moeda 3D que gira e revela a "moeda do ano"
function MoedaGiratoria({ moeda, revelada, onGirar }) {
  return (
    <div className="flex flex-col items-center" style={{ perspective: 900 }}>
      <motion.button onClick={onGirar} disabled={revelada} className="relative w-48 h-48" style={{ transformStyle: 'preserve-3d' }}
        animate={revelada ? { rotateY: 360 * 5 + 180 } : { rotateY: [0, 18, -18, 0], y: [0, -6, 0] }}
        transition={revelada ? { duration: 2.2, ease: [0.2, 0.9, 0.2, 1] } : { duration: 3, repeat: Infinity }}>
        {[0, 180].map((rot) => (
          <div key={rot} className="absolute inset-0 rounded-full flex items-center justify-center"
            style={{ transform: `rotateY(${rot}deg)`, backfaceVisibility: 'hidden',
              background: `radial-gradient(circle at 32% 28%, #FFF6DA 0%, ${OURO_CLARO_HEX} 25%, ${OURO_HEX} 55%, #7d6026 100%)`,
              boxShadow: 'inset 0 0 0 6px rgba(255,255,255,.25), inset 0 0 0 10px rgba(125,96,38,.5), 0 40px 80px -30px rgba(var(--j-rgb),.8)' }}>
            {rot === 0
              ? <span style={{ fontFamily: SERIF, fontSize: 70, fontWeight: 700, color: '#5a4418' }}>?</span>
              : <span style={{ fontFamily: SERIF, fontSize: moeda.simbolo.length > 1 ? 58 : 84, fontWeight: 700, color: '#4a3712', textShadow: '0 1px 0 rgba(255,255,255,.5)' }}>{moeda.simbolo}</span>}
          </div>
        ))}
      </motion.button>
      {!revelada && <div className="mt-5 text-white/70 text-sm">Toque na moeda para jogar</div>}
    </div>
  );
}

// Carta que vira ao toque
function CartaVirar({ frente, verso, atraso = 0, onVirar }) {
  const [virada, setVirada] = useState(false);
  return (
    <Aparece atraso={atraso} y={18}>
      <div style={{ perspective: 800 }} className="h-[112px]">
        <motion.button onClick={() => { if (!virada) { setVirada(true); onVirar?.(); } }} className="relative w-full h-full" style={{ transformStyle: 'preserve-3d' }}
          animate={{ rotateY: virada ? 180 : 0 }} transition={{ duration: 0.7, ease: [0.3, 1.4, 0.4, 1] }}>
          <div className="absolute inset-0 rounded-2xl border j-borda-40 flex flex-col items-center justify-center gap-1.5"
            style={{ backfaceVisibility: 'hidden', background: 'linear-gradient(150deg, rgba(var(--j-rgb),.22), rgba(255,255,255,.04))' }}>
            <div className="text-2xl">{frente.icone}</div>
            <div className="text-white/80 text-[12px] font-semibold">{frente.rotulo}</div>
          </div>
          <div className="absolute inset-0 rounded-2xl flex flex-col items-center justify-center px-2"
            style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', background: `linear-gradient(150deg, ${OURO_CLARO}, ${OURO})` }}>
            <div style={{ fontFamily: SERIF, fontSize: 30, fontWeight: 700, color: '#0B111C', lineHeight: 1 }}>{verso.valor}</div>
            <div className="text-[#0B111C]/75 text-[11px] font-semibold mt-1 text-center leading-tight">{verso.rotulo}</div>
          </div>
        </motion.button>
      </div>
    </Aparece>
  );
}

// Lista estilo "top artistas"
function Ranking({ itens, atraso = 0.6 }) {
  const max = Math.max(...itens.map((i) => i.valor), 1);
  return (
    <div className="space-y-2.5">
      {itens.map((it, i) => (
        <Aparece key={it.nome} atraso={atraso + i * 0.14} y={16}>
          <div className="flex items-center gap-4">
            <div style={{ fontFamily: SERIF, fontSize: i === 0 ? 44 : 30, fontWeight: 600, color: i === 0 ? OURO : 'rgba(255,255,255,.45)', width: 40, lineHeight: 1 }}>{i + 1}</div>
            <div className="flex-1 min-w-0">
              <div className={`text-white truncate ${i === 0 ? 'text-[19px] font-bold' : 'text-[15px] font-semibold'}`}>{it.nome}</div>
              <div className="mt-1.5 h-1 rounded-full bg-white/10 overflow-hidden">
                <motion.div className="h-full rounded-full" style={{ background: i === 0 ? `linear-gradient(90deg, ${OURO}, ${OURO_CLARO})` : 'rgba(255,255,255,.4)' }}
                  initial={{ width: 0 }} animate={{ width: `${(it.valor / max) * 100}%` }} transition={{ delay: atraso + 0.3 + i * 0.14, duration: 1 }} />
              </div>
            </div>
            <div className="text-white/60 text-[13px] tabular-nums">{it.legenda}</div>
          </div>
        </Aparece>
      ))}
    </div>
  );
}

// ── Montagem dos capítulos a partir dos dados ─────────────────────────────────
// Cada capítulo pode render(ctx) e, ao ser concluído, entrega uma "peça" para a coleção do cartão final.
function montarCapitulos(d) {
  const caps = [];
  const p = d.presenca || {}, pr = d.prospeccao || {}, rel = d.relacionamento || {}, v = d.vendas || {};
  const ano = d.ano;
  const nome = d.pessoa?.nome || '';
  const selo = d.selo || 'presenca';

  const pes = d.pessoa || {};
  const anoEntrada = pes.desde ? Number(String(pes.desde).slice(0, 4)) : null;
  const anosDeCasa = anoEntrada ? Math.max(0, ano - anoEntrada) : 0;
  caps.push({ id: 'abertura', imagem: IMG.ondas, render: ({ avancar }) => (
    <>
      <Faixa texto={String(ano)} />
      <Palco acoes={<Aparece atraso={1.8}><BotaoOuro onClick={avancar} className="w-full">Começar minha jornada</BotaoOuro></Aparece>}>
        <Sobretitulo atraso={0.3}>Villela Exchange apresenta</Sobretitulo>
        <Manchete texto={pes.novato
          ? `${nome ? nome + ', ' : ''}este foi o seu primeiro ano com a gente.`
          : `${nome ? nome + ', ' : ''}mais um ano de história na Villela Exchange.`} atraso={0.5} tamanho="clamp(38px, 9.6vw, 56px)" />
        <Corpo atraso={1.3} className="mt-5">{pes.novato
          ? 'Cada primeira vez conta: o primeiro login, o primeiro cliente, a primeira venda. Vamos relembrar como foi a sua estreia.'
          : `${anosDeCasa >= 1 ? `Você está com a gente desde ${anoEntrada}. ` : ''}Vamos relembrar o que ${ano} teve de melhor — com palpites, quiz e algumas surpresas.`}</Corpo>
      </Palco>
    </>
  ) });

  const moeda = MOEDAS[selo];
  caps.push({ id: 'moeda', imagem: IMG.moedas, foco: 'top', interativo: true, tempo: 10000, peca: { icone: moeda.bandeira, rotulo: moeda.nome },
    render: ({ concluir, avancar, concluido }) => (
      <Palco acoes={concluido && <Aparece atraso={3}><BotaoOuro onClick={avancar} className="w-full">Seguir com o meu tema</BotaoOuro></Aparece>}>
        <Sobretitulo atraso={0.2}>Antes de começar</Sobretitulo>
        {!concluido && <>
          <Manchete texto={`Se o seu ${ano} fosse uma moeda, qual seria?`} atraso={0.3} tamanho="clamp(30px, 7.6vw, 42px)" />
          <Corpo atraso={0.9} className="mt-3">Jogue a moeda. Ela vai dar o tom e as cores de toda a sua jornada.</Corpo>
        </>}
        <div className="my-7"><MoedaGiratoria moeda={moeda} revelada={concluido} onGirar={() => {
          concluir(true);
          setTimeout(() => confetti({ particleCount: 150, spread: 90, origin: { y: 0.45 }, colors: coresConfete(), zIndex: 3000 }), 2100);
        }} /></div>
        {concluido && (
          <Aparece atraso={2.2}><div className="text-center">
            <div style={{ fontFamily: SERIF, fontSize: 44, fontWeight: 600, color: '#fff', lineHeight: 1 }}>{moeda.bandeira} {moeda.nome}</div>
            <div className="mt-3 text-white/80 text-[16px]">{moeda.frase}</div>
            <div className="mt-4 text-[13px]" style={{ color: OURO_CLARO }}>Sua jornada agora tem as cores {moeda.artigo === 'a' ? 'da' : 'do'} {moeda.nome}. No final, você descobre por quê.</div>
          </div></Aparece>
        )}
      </Palco>
    ) });

  if (pes.novato && pes.desde) caps.push({ id: 'estreia', imagem: 'hero', foco: 'bottom', peca: { icone: '🌱', rotulo: 'estreia' },
    render: ({ avancar }) => (
      <Palco acoes={<Aparece atraso={2.2}><BotaoOuro onClick={avancar} className="w-full">Continuar</BotaoOuro></Aparece>}>
        <Sobretitulo atraso={0.2}>Sua estreia</Sobretitulo>
        <Manchete texto={`Tudo começou em ${dataBR(pes.desde)}.`} atraso={0.3} tamanho="clamp(32px, 8vw, 46px)" />
        {pes.dias_ate_primeira_venda !== null && pes.dias_ate_primeira_venda !== undefined && v.primeira_venda ? <>
          <Corpo atraso={1} className="mt-4">Do primeiro acesso à primeira venda, foram</Corpo>
          <NumeroGigante atraso={1.2}><Contador valor={pes.dias_ate_primeira_venda} atraso={1.2} /></NumeroGigante>
          <Corpo atraso={1.5}>dias. O primeiro cliente foi <b className="text-white">{v.primeira_venda.cliente}</b>. Um começo para lembrar.</Corpo>
        </> : <Corpo atraso={1} className="mt-4">Desde então, você aprendeu o portal, conheceu os produtos e começou a construir a sua carteira. Veja só o que já dá para contar.</Corpo>}
        {d.carteira_herdada && <Aparece atraso={2}>
          <div className="mt-5 rounded-2xl px-4 py-3 bg-white/[0.06] border border-white/10 text-[14px] text-white/80">
            🤝 Você também assumiu uma carteira com <b className="text-white">{fmt(d.carteira_herdada.clientes)} clientes</b>. A partir daqui, contamos só o que aconteceu desde a sua chegada.
          </div>
        </Aparece>}
      </Palco>
    ) });

  if (p.dias_ativos > 0) caps.push({ id: 'presenca', imagem: 'hero', peca: { icone: '⏳', rotulo: `${fmt(p.dias_ativos)} dias` }, interativo: true,
    render: ({ concluir, avancar, concluido }) => (
      <Palco acoes={concluido && <Aparece atraso={0.4}><BotaoOuro onClick={avancar} className="w-full">Continuar</BotaoOuro></Aparece>}>
        <Palpite sobretitulo="Aquecimento" pergunta={`Em quantos dias de ${ano} você abriu o portal?`} real={p.dias_ativos} max={Math.max(260, p.dias_ativos + 40)} unidade="dias" onFim={concluir}
          revelar={<>
            <NumeroGigante><Contador valor={p.dias_ativos} /></NumeroGigante>
            <Corpo atraso={0.3}>dias com a Villela Exchange aberta{p.horas > 0 ? <> — somando <b className="text-white">{fmt(p.horas)} horas</b> de dedicação.</> : '.'}</Corpo>
          </>} />
      </Palco>
    ) });

  if (p.hora_pico !== null && p.hora_pico !== undefined) caps.push({ id: 'relogio', imagem: null, peca: { icone: '🕰️', rotulo: `${String(p.hora_pico).padStart(2, '0')}h` },
    render: ({ avancar }) => (
      <Palco acoes={<Aparece atraso={2.8}><BotaoOuro onClick={avancar} className="w-full">Continuar</BotaoOuro></Aparece>}>
        <Sobretitulo atraso={0.2}>Seu relógio comercial</Sobretitulo>
        <div className="flex justify-center my-4"><Relogio hora={p.hora_pico} /></div>
        <Manchete texto={`Seu relógio comercial marca ${String(p.hora_pico).padStart(2, '0')}h.`} atraso={2.2} tamanho="clamp(30px, 7.6vw, 42px)" />
        <Corpo atraso={2.6} className="mt-3">
          {p.coruja ? 'Coruja de plantão: seus melhores momentos vieram depois das 20h. ' : p.madrugador ? 'Madrugador: você começava antes de todo mundo. ' : 'É nesse horário que você mais trabalhou no portal. '}
          {p.dia_pico && <>E o seu dia mais forte foi <b className="text-white">{p.dia_pico}</b>.</>}
        </Corpo>
      </Palco>
    ) });

  if (p.top_paginas?.length >= 2) caps.push({ id: 'telas', imagem: 'hero', foco: 'top',
    render: ({ avancar }) => (
      <Palco acoes={<Aparece atraso={1.6}><BotaoOuro onClick={avancar} className="w-full">Continuar</BotaoOuro></Aparece>}>
        <Sobretitulo atraso={0.2}>Seu top do portal</Sobretitulo>
        <Manchete texto="As telas que mais tocaram no seu ano" atraso={0.3} tamanho="clamp(30px, 7.6vw, 42px)" />
        <div className="mt-7"><Ranking atraso={0.9} itens={p.top_paginas.map((t) => ({ nome: t.pagina, valor: t.acessos, legenda: `${fmt(t.acessos)}×` }))} /></div>
      </Palco>
    ) });

  if (pr.contatos > 0) {
    const real = pr.contatos;
    const opcoes = real >= 10 ? embaralhar([real, Math.max(1, Math.round(real * 0.55)), Math.round(real * 1.75)].map(fmt)) : null;
    caps.push({ id: 'prospeccao', imagem: 'movimento', peca: { icone: '✈️', rotulo: `${fmt(real)} contatos` }, interativo: !!opcoes,
      render: ({ concluir, avancar, concluido }) => {
        const revelar = <>
          <NumeroGigante><Contador valor={real} /></NumeroGigante>
          <Corpo atraso={0.3}>contatos com leads ao longo do ano.</Corpo>
          {(pr.ligacoes > 0 || pr.whatsapp > 0) && <Aparece atraso={0.8}>
            <div className="mt-6">
              <div className="flex h-2.5 rounded-full overflow-hidden bg-white/10">
                <motion.div style={{ background: OURO }} initial={{ width: 0 }} animate={{ width: `${(pr.ligacoes / Math.max(1, pr.ligacoes + pr.whatsapp)) * 100}%` }} transition={{ delay: 1, duration: 1 }} />
                <motion.div style={{ background: '#2BB39A' }} initial={{ width: 0 }} animate={{ width: `${(pr.whatsapp / Math.max(1, pr.ligacoes + pr.whatsapp)) * 100}%` }} transition={{ delay: 1.3, duration: 1 }} />
              </div>
              <div className="flex justify-between text-[13px] mt-2 text-white/70"><span>📞 {fmt(pr.ligacoes)} ligações</span><span>💬 {fmt(pr.whatsapp)} WhatsApp</span></div>
            </div>
          </Aparece>}
          {pr.dia_recorde && <Corpo atraso={1.2} className="mt-4 text-[15px]">Seu dia mais intenso foi {dataBR(pr.dia_recorde)}, com {fmt(pr.dia_recorde_qtd)} contatos.{pr.leads_convertidos > 0 ? ` E ${fmt(pr.leads_convertidos)} leads viraram clientes.` : ''}</Corpo>}
        </>;
        return (
          <Palco acoes={(concluido || !opcoes) && <Aparece atraso={opcoes ? 0.6 : 1.6}><BotaoOuro onClick={avancar} className="w-full">Continuar</BotaoOuro></Aparece>}>
            {opcoes
              ? <Quiz sobretitulo="Prospecção" pergunta="Quantos contatos você acha que fez este ano?" opcoes={opcoes} correta={fmt(real)} onFim={concluir} revelar={revelar} />
              : <><Sobretitulo>Prospecção</Sobretitulo>{revelar}</>}
          </Palco>
        );
      } });
  }

  const tops = rel.top_clientes || [];
  if (rel.interacoes > 0 && tops.length) {
    const opcoes = tops.length >= 3 ? embaralhar(tops.slice(0, 3).map((t) => t.nome)) : null;
    caps.push({ id: 'relacionamento', imagem: 'conexao', peca: { icone: '🤝', rotulo: `${fmt(rel.clientes_unicos)} clientes` }, interativo: !!opcoes,
      render: ({ concluir, avancar, concluido }) => {
        const revelar = <>
          <Manchete texto={tops[0].nome} atraso={0.1} tamanho="clamp(30px, 8vw, 44px)" italico />
          <Corpo atraso={0.4} className="mt-2">foi quem mais ouviu a sua voz: {fmt(tops[0].qtd)} interações. No total, você cuidou de <b className="text-white">{fmt(rel.clientes_unicos)} clientes</b>.</Corpo>
          {tops.length > 1 && <div className="mt-6"><Ranking atraso={0.9} itens={tops.slice(0, 5).map((t) => ({ nome: t.nome, valor: t.qtd, legenda: fmt(t.qtd) }))} /></div>}
        </>;
        return (
          <Palco acoes={(concluido || !opcoes) && <Aparece atraso={opcoes ? 1.4 : 1.8}><BotaoOuro onClick={avancar} className="w-full">Continuar</BotaoOuro></Aparece>}>
            {opcoes
              ? <Quiz sobretitulo="Relacionamento" pergunta="Quem foi o seu cliente nº 1 em conversas?" opcoes={opcoes} correta={tops[0].nome} onFim={concluir} revelar={revelar} />
              : <><Sobretitulo>Relacionamento</Sobretitulo>{revelar}</>}
          </Palco>
        );
      } });
  }

  if (v.produto_top) {
    const outros = (v.produtos_portal || []).filter((x) => x && x !== v.produto_top.produto);
    const opcoes = outros.length >= 1 ? embaralhar([v.produto_top.produto, ...embaralhar(outros).slice(0, 3)]) : null;
    caps.push({ id: 'produto', imagem: 'conquista', peca: { icone: '🏆', rotulo: v.produto_top.produto }, interativo: !!opcoes,
      render: ({ concluir, avancar, concluido }) => {
        const revelar = <>
          <div className="text-white/60 text-sm mb-1">Seu produto do ano</div>
          <Manchete texto={v.produto_top.produto} atraso={0.1} tamanho="clamp(40px, 11vw, 64px)" />
          <Corpo atraso={0.5} className="mt-3">{fmt(v.produto_top.vendas)} {v.produto_top.vendas === 1 ? 'venda' : 'vendas'} com a sua assinatura. Ao todo, você conquistou <b className="text-white">{fmt(v.clientes_conquistados)} clientes</b>{v.primeira_venda ? <> — o primeiro foi <b className="text-white">{v.primeira_venda.cliente}</b>, em {dataBR(v.primeira_venda.data)}</> : ''}.</Corpo>
        </>;
        return (
          <Palco acoes={(concluido || !opcoes) && <Aparece atraso={opcoes ? 1 : 1.4}><BotaoOuro onClick={avancar} className="w-full">Continuar</BotaoOuro></Aparece>}>
            {opcoes
              ? <Quiz sobretitulo="Vendas" pergunta="Qual foi o seu produto campeão de vendas?" opcoes={opcoes} correta={v.produto_top.produto} onFim={concluir} revelar={revelar} />
              : <><Sobretitulo>Vendas</Sobretitulo>{revelar}</>}
          </Palco>
        );
      } });
  }

  if (v.recebido > 0 && v.melhor_mes) caps.push({ id: 'mes', imagem: null, peca: { icone: '📈', rotulo: v.melhor_mes.mes }, interativo: true,
    render: ({ concluir, avancar, concluido }) => <CapituloMes v={v} ano={ano} concluir={concluir} avancar={avancar} concluido={concluido} /> });

  if (d.comissoes?.total > 0 || v.recebido > 0) caps.push({ id: 'cofre', imagem: IMG.moedas, interativo: true, tempo: 10000,
    render: ({ avancar, concluir }) => <CapituloCofre v={v} comissao={d.comissoes?.total || 0} ano={ano} avancar={avancar} concluir={concluir} /> });

  if (d.metas?.meses_com_meta > 0) caps.push({ id: 'metas', imagem: 'meta', foco: 'bottom', peca: { icone: '🎯', rotulo: `${d.metas.meses_batidos}/${d.metas.meses_com_meta} metas` },
    render: ({ avancar }) => (
      <Palco acoes={<Aparece atraso={2}><BotaoOuro onClick={avancar} className="w-full">Continuar</BotaoOuro></Aparece>}>
        <Sobretitulo atraso={0.2}>Metas</Sobretitulo>
        <div className="flex items-end gap-3">
          <NumeroGigante atraso={0.3}><Contador valor={d.metas.meses_batidos} /></NumeroGigante>
          <Aparece atraso={0.5}><div style={{ fontFamily: SERIF, fontSize: 44, color: 'rgba(255,255,255,.35)' }}>/ {d.metas.meses_com_meta}</div></Aparece>
        </div>
        <Corpo atraso={0.6}>{d.metas.meses_batidos ? 'meses com a meta batida. Cada um deles foi uma vitória.' : 'meses com meta. 2027 é a vez de virar esse jogo.'}</Corpo>
        <div className="mt-6 grid grid-cols-6 gap-2">
          {Array.from({ length: d.metas.meses_com_meta }).map((_, i) => (
            <motion.div key={i} initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 1 + i * 0.08, type: 'spring', stiffness: 260, damping: 14 }}
              className="aspect-square rounded-full flex items-center justify-center text-sm font-bold"
              style={i < d.metas.meses_batidos ? { background: `radial-gradient(circle at 35% 30%, var(--j-brilho), ${OURO})`, color: '#0B111C' } : { border: '1px dashed rgba(255,255,255,.25)', color: 'rgba(255,255,255,.3)' }}>
              {i < d.metas.meses_batidos ? '✓' : ''}
            </motion.div>
          ))}
        </div>
      </Palco>
    ) });

  const bonus = [
    d.cambio?.cotacoes > 0 && { frente: { icone: '💱', rotulo: 'Câmbio' }, verso: { valor: fmt(d.cambio.cotacoes), rotulo: d.cambio.liquidadas ? `cotações · ${fmt(d.cambio.liquidadas)} liquidadas` : 'cotações emitidas' } },
    d.estudos?.estudos > 0 && { frente: { icone: '🧭', rotulo: 'Estudos' }, verso: { valor: fmt(d.estudos.estudos), rotulo: 'estudos de viabilidade' } },
    d.estudos?.propostas > 0 && { frente: { icone: '📜', rotulo: 'Propostas' }, verso: { valor: fmt(d.estudos.propostas), rotulo: d.estudos.propostas_aceitas ? `propostas · ${fmt(d.estudos.propostas_aceitas)} avançaram` : 'propostas técnicas' } },
    d.treinamento?.aulas > 0 && { frente: { icone: '🎓', rotulo: 'Treinamento' }, verso: { valor: fmt(d.treinamento.aulas), rotulo: 'aulas concluídas' } },
    rel.interacoes > 0 && { frente: { icone: '💬', rotulo: 'Interações' }, verso: { valor: fmt(rel.interacoes), rotulo: 'interações registradas' } },
    pr.tempo_medio_primeiro_toque_min && { frente: { icone: '⚡', rotulo: 'Agilidade' }, verso: { valor: `${fmt(pr.tempo_medio_primeiro_toque_min)}min`, rotulo: 'até o 1º toque, em média' } },
  ].filter(Boolean).slice(0, 4);
  if (bonus.length >= 2) caps.push({ id: 'bonus', imagem: null, peca: { icone: '🃏', rotulo: 'bastidores' }, interativo: true,
    render: ({ concluir, avancar, concluido }) => <CapituloCartas bonus={bonus} concluir={concluir} avancar={avancar} concluido={concluido} /> });

  const ant = d.anterior;
  if (ant) {
    const linhasEvol = [
      ant.clientes_conquistados > 0 || v.clientes_conquistados > 0 ? { r: 'Clientes conquistados', a: ant.clientes_conquistados, b: v.clientes_conquistados || 0 } : null,
      ant.contatos > 0 || pr.contatos > 0 ? { r: 'Contatos com leads', a: ant.contatos, b: pr.contatos || 0 } : null,
      ant.recebido > 0 || v.recebido > 0 ? { r: 'Vendas registradas', a: ant.recebido, b: v.recebido || 0, rs: true } : null,
    ].filter(Boolean);
    if (linhasEvol.length) caps.push({ id: 'evolucao', imagem: 'movimento', foco: 'bottom', peca: { icone: '📊', rotulo: `${ano - 1} → ${ano}` },
      render: ({ avancar }) => (
        <Palco acoes={<Aparece atraso={2}><BotaoOuro onClick={avancar} className="w-full">Continuar</BotaoOuro></Aparece>}>
          <Sobretitulo atraso={0.2}>Você contra você</Sobretitulo>
          <Manchete texto={`${ano - 1} ou ${ano}: quem venceu?`} atraso={0.3} tamanho="clamp(32px, 8vw, 46px)" />
          <div className="mt-7 space-y-3">
            {linhasEvol.map((l, k) => {
              const delta = l.a > 0 ? Math.round(((l.b - l.a) / l.a) * 100) : null;
              const f = l.rs ? brl : fmt;
              return (
                <Aparece key={l.r} atraso={0.8 + k * 0.25}>
                  <div className="rounded-2xl p-4 bg-white/[0.06] border border-white/10">
                    <div className="text-white/60 text-[13px]">{l.r}</div>
                    <div className="flex items-baseline justify-between gap-3 mt-1">
                      <div className="text-white/45 text-[15px]">{ano - 1}: {f(l.a)}</div>
                      <div className="text-white text-[20px] font-bold">{ano}: {f(l.b)}</div>
                    </div>
                    {delta !== null && <div className="mt-1 text-[13px] font-bold" style={{ color: delta >= 0 ? OURO_CLARO : 'rgba(255,255,255,.55)' }}>
                      {delta >= 0 ? `▲ ${delta}% de crescimento` : `▼ ${Math.abs(delta)}% — fôlego para ${ano + 1}`}
                    </div>}
                  </div>
                </Aparece>
              );
            })}
          </div>
        </Palco>
      ) });
  }

  if (v.top_percent && v.top_percent <= 50) caps.push({ id: 'ranking', imagem: 'celebracao', peca: { icone: '🥇', rotulo: `top ${v.top_percent}%` }, interativo: true,
    render: ({ concluir, avancar, concluido }) => (
      <Palco acoes={concluido && <Aparece atraso={1.6}><BotaoOuro onClick={avancar} className="w-full">Continuar</BotaoOuro></Aparece>}>
        <Sobretitulo atraso={0.2}>O momento da verdade</Sobretitulo>
        {!concluido ? (
          <>
            <Manchete texto="Pronto para saber onde você ficou entre os gerentes?" atraso={0.3} tamanho="clamp(30px, 7.6vw, 42px)" />
            <Aparece atraso={1}><div className="mt-10 mb-4"><SegurarParaRevelar onRevelar={() => {
              concluir(true);
              confetti({ particleCount: 180, spread: 100, origin: { y: 0.6 }, colors: coresConfete(), zIndex: 3000 });
            }} /></div></Aparece>
          </>
        ) : (
          <>
            <Corpo>Você ficou entre os</Corpo>
            <NumeroGigante tamanho="clamp(110px, 32vw, 190px)"><Contador valor={v.top_percent} />%</NumeroGigante>
            <Corpo atraso={0.6}>que mais venderam na Villela Exchange em {ano}{v.ranking_proporcional ? ' — na média por mês, proporcional ao seu tempo de casa' : ''}.</Corpo>
          </>
        )}
      </Palco>
    ) });

  const motivoSelo = {
    vendas: `${fmt(v.clientes_conquistados)} clientes conquistados no ano`,
    prospeccao: `${fmt(pr.contatos)} contatos com leads no ano`,
    relacionamento: `${fmt(rel.interacoes)} interações com ${fmt(rel.clientes_unicos)} clientes`,
    cambio: `${fmt(d.cambio?.cotacoes)} cotações de câmbio emitidas`,
    estrategista: `${fmt((d.estudos?.estudos || 0) + (d.estudos?.propostas || 0))} estudos e propostas`,
    aprendiz: `${fmt(d.treinamento?.aulas)} aulas concluídas`,
    presenca: `${fmt(p.dias_ativos)} dias de portal aberto`,
  }[selo];
  caps.push({ id: 'perfil', imagem: 'celebracao', foco: 'top', peca: { icone: '⭐', rotulo: SELOS[selo].titulo },
    render: ({ avancar }) => <CapituloPerfil selo={selo} moeda={moeda} motivo={motivoSelo} avancar={avancar} /> });
  caps.push({ id: 'montagem', imagem: null, final: true });
  return caps;
}

// Capítulo: o perfil do ano — explica por que a moeda caiu daquele lado
function CapituloPerfil({ selo, moeda, motivo, avancar }) {
  useEffect(() => {
    const t = setTimeout(() => confetti({ particleCount: 170, spread: 100, origin: { y: 0.5 }, colors: coresConfete(), zIndex: 3000 }), 900);
    return () => clearTimeout(t);
  }, []);
  return (
    <Palco acoes={<Aparece atraso={2.4}><BotaoOuro onClick={avancar} className="w-full">Montar meu cartão</BotaoOuro></Aparece>}>
      <Sobretitulo atraso={0.2}>O seu perfil do ano</Sobretitulo>
      <motion.div initial={{ scale: 0.3, rotate: -25, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 150, damping: 12, delay: 0.4 }}
        className="w-32 h-32 rounded-full flex items-center justify-center mb-7"
        style={{ background: `radial-gradient(circle at 32% 28%, var(--j-brilho), ${OURO} 58%, var(--j-sombra))`, boxShadow: '0 30px 80px -20px rgba(var(--j-rgb),.8), inset 0 0 0 5px rgba(255,255,255,.25)' }}>
        <span style={{ fontFamily: SERIF, fontSize: moeda.simbolo.length > 1 ? 44 : 62, fontWeight: 700, color: 'rgba(0,0,0,.55)' }}>{moeda.simbolo}</span>
      </motion.div>
      <Manchete texto={SELOS[selo].titulo} atraso={0.9} tamanho="clamp(40px, 10.5vw, 60px)" />
      <Corpo atraso={1.5} className="mt-4">{SELOS[selo].frase}</Corpo>
      <Aparece atraso={1.9}>
        <div className="mt-5 rounded-2xl px-4 py-3 bg-white/[0.06] border border-white/10 text-[14px] text-white/80">
          Por isso a sua moeda foi {moeda.artigo === 'a' ? 'a' : 'o'} <b className="text-white">{moeda.bandeira} {moeda.nome}</b>: {motivo}.
        </div>
      </Aparece>
    </Palco>
  );
}

// Capítulo: descubra o seu mês de ouro tocando no gráfico
function CapituloMes({ v, ano, concluir, avancar, concluido }) {
  const [toque, setToque] = useState(null);
  const serie = v.serie_mensal || [];
  const max = Math.max(...serie.map((x) => x || 0), 1);
  const certo = v.melhor_mes.indice;
  const temAntes = serie.some((x) => x === null);
  const escolher = (i) => {
    if (toque !== null || serie[i] === null) return;
    setToque(i);
    if (i === certo) confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 }, colors: coresConfete(), zIndex: 3000 });
    concluir(i === certo);
  };
  return (
    <Palco acoes={concluido && <Aparece atraso={1}><BotaoOuro onClick={avancar} className="w-full">Continuar</BotaoOuro></Aparece>}>
      <Sobretitulo atraso={0.2}>Seu mês de ouro</Sobretitulo>
      {toque === null
        ? <Manchete texto="Toque no mês em que você mais vendeu." atraso={0.3} tamanho="clamp(30px, 7.6vw, 42px)" />
        : <>
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[13px] font-bold mb-4"
            style={toque === certo ? { background: OURO, color: '#0B111C' } : { background: 'rgba(255,255,255,.12)', color: '#fff' }}>
            {toque === certo ? <><Check className="w-4 h-4" /> Você conhece o seu ano!</> : <>Você tocou em {MESES_CURTOS[toque]}</>}
          </motion.div>
          <Manchete texto={`${v.melhor_mes.mes.charAt(0).toUpperCase() + v.melhor_mes.mes.slice(1)} brilhou mais.`} tamanho="clamp(30px, 7.6vw, 42px)" />
        </>}
      <div className="mt-8 flex items-end gap-1.5 h-48">
        {serie.map((x, i) => {
          const revelado = toque !== null;
          const ehCerto = i === certo;
          // Meses antes da chegada do colaborador: tracejados e sem toque
          if (x === null) return (
            <div key={i} className="flex-1 h-full flex flex-col justify-end items-center gap-1.5" title="Antes de você chegar">
              <div className="w-full rounded-t-lg border border-dashed border-white/15" style={{ height: '18%' }} />
              <span className="text-[10px] text-white/25">{MESES_CURTOS[i]}</span>
            </div>
          );
          return (
            <button key={i} onClick={() => escolher(i)} className="flex-1 h-full flex flex-col justify-end items-center gap-1.5 group">
              <motion.div className="w-full rounded-t-lg relative" initial={{ height: 0 }}
                animate={{ height: revelado ? `${Math.max(4, (x / max) * 100)}%` : `${30 + ((i * 37) % 45)}%` }}
                transition={{ delay: revelado ? i * 0.05 : 0.6 + i * 0.05, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                style={{ background: revelado ? (ehCerto ? `linear-gradient(180deg, ${OURO_CLARO}, ${OURO})` : i === toque ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.16)') : 'rgba(var(--j-rgb),.28)',
                  boxShadow: revelado && ehCerto ? '0 0 30px rgba(var(--j-rgb),.7)' : 'none' }}>
                {!revelado && <span className="absolute inset-0 rounded-t-lg opacity-0 group-hover:opacity-100 transition" style={{ background: 'rgba(var(--j-rgb),.5)' }} />}
              </motion.div>
              <span className={`text-[10px] ${revelado && ehCerto ? 'font-bold' : ''}`} style={{ color: revelado && ehCerto ? OURO : 'rgba(255,255,255,.5)' }}>{MESES_CURTOS[i]}</span>
            </button>
          );
        })}
      </div>
      {toque === null && temAntes && <div className="mt-3 text-[12px] text-white/45">Os meses tracejados são de antes da sua chegada.</div>}
      {toque !== null && <Corpo atraso={0.8} className="mt-4 text-[15px]">Foram {brl(v.melhor_mes.valor)} em {v.melhor_mes.mes} de {ano}.</Corpo>}
    </Palco>
  );
}

// Capítulo: o cofre (valores em R$ — só para o próprio usuário, fora do cartão compartilhável)
function CapituloCofre({ v, comissao, ano, avancar, concluir }) {
  const [aberto, setAberto] = useState(false);
  return (
    <Palco acoes={aberto && <Aparece atraso={2}><BotaoOuro onClick={avancar} className="w-full">Continuar</BotaoOuro></Aparece>}>
      <Sobretitulo atraso={0.2}>Só entre nós</Sobretitulo>
      {!aberto ? (
        <>
          <Manchete texto="Os números que só você vai ver." atraso={0.3} tamanho="clamp(30px, 7.6vw, 42px)" />
          <Corpo atraso={0.8} className="mt-3">Os valores em reais ficam aqui, no seu cofre. Eles não aparecem no cartão que você pode compartilhar.</Corpo>
          <Aparece atraso={1.2}><div className="mt-8"><BotaoVidro onClick={() => { setAberto(true); concluir(); }} className="w-full">🔐 Abrir o cofre</BotaoVidro></div></Aparece>
        </>
      ) : (
        <>
          {v.recebido > 0 && <>
            <NumeroGigante tamanho="clamp(46px, 13vw, 78px)"><Contador valor={v.recebido} formato={brl} duracao={2} /></NumeroGigante>
            <Corpo atraso={0.3}>em vendas registradas em {ano}.</Corpo>
          </>}
          {comissao > 0 && <Aparece atraso={1}>
            <div className="mt-7 rounded-3xl p-5 border j-borda-40" style={{ background: 'linear-gradient(140deg, rgba(var(--j-rgb),.2), rgba(255,255,255,.03))' }}>
              <div className="text-white/60 text-[13px]">Suas comissões no ano</div>
              <div style={{ fontFamily: SERIF, fontSize: 40, fontWeight: 600, color: OURO_CLARO, lineHeight: 1.1 }}><Contador valor={comissao} formato={brl} atraso={1.1} /></div>
              <div className="text-white/70 text-[14px] mt-1">Cada contato valeu a pena.</div>
            </div>
          </Aparece>}
        </>
      )}
    </Palco>
  );
}

// Capítulo: bastidores (cartas para virar)
function CapituloCartas({ bonus, concluir, avancar, concluido }) {
  const [viradas, setViradas] = useState(0);
  useEffect(() => { if (viradas >= bonus.length && !concluido) concluir(true); }, [viradas, bonus.length, concluido, concluir]);
  return (
    <Palco acoes={<Aparece atraso={concluido ? 0.3 : 1.4}>{concluido
      ? <BotaoOuro onClick={avancar} className="w-full">Continuar</BotaoOuro>
      : <BotaoVidro onClick={() => concluir(true)} className="w-full">Pular</BotaoVidro>}</Aparece>}>
      <Sobretitulo atraso={0.2}>Bastidores do seu ano</Sobretitulo>
      <Manchete texto="Vire as cartas e descubra o que ficou por trás." atraso={0.3} tamanho="clamp(30px, 7.6vw, 42px)" />
      <div className="mt-7 grid grid-cols-2 gap-3">
        {bonus.map((b, i) => <CartaVirar key={i} {...b} atraso={0.8 + i * 0.12} onVirar={() => setViradas((n) => n + 1)} />)}
      </div>
    </Palco>
  );
}

// ── Cartão final compartilhável (sem valores em R$) ───────────────────────────
function CartaoFinal({ d, pecas, acertos, perguntas, refCartao }) {
  const selo = d.selo || 'presenca';
  const moeda = MOEDAS[selo];
  const destaques = [
    d.vendas?.clientes_conquistados > 0 && ['clientes conquistados', d.vendas.clientes_conquistados],
    d.prospeccao?.contatos > 0 && ['contatos com leads', d.prospeccao.contatos],
    d.relacionamento?.clientes_unicos > 0 && ['clientes atendidos', d.relacionamento.clientes_unicos],
    d.presenca?.dias_ativos > 0 && ['dias de portal', d.presenca.dias_ativos],
    d.metas?.meses_batidos > 0 && ['metas batidas', d.metas.meses_batidos],
    d.cambio?.cotacoes > 0 && ['cotações de câmbio', d.cambio.cotacoes],
  ].filter(Boolean).slice(0, 4);
  return (
    <div ref={refCartao} className="relative overflow-hidden rounded-[30px] p-6 w-full"
      style={{ background: 'radial-gradient(120% 80% at 100% 0%, rgba(var(--j-rgb),.38) 0%, transparent 55%), radial-gradient(90% 70% at 0% 100%, var(--j-tinta) 0%, transparent 60%), #0B111C', border: '1px solid rgba(var(--j-rgb),.45)' }}>
      <div data-html2canvas-ignore="true" className="absolute inset-0 opacity-[0.18] mix-blend-overlay" style={{ backgroundImage: GRAO }} />
      <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full flex items-center justify-center"
        style={{ background: `radial-gradient(circle at 32% 28%, #FFF6DA 0%, ${OURO_CLARO_HEX} 25%, ${OURO_HEX} 55%, #7d6026 100%)`, boxShadow: '0 30px 60px -20px rgba(var(--j-rgb),.7)' }}>
        <span style={{ fontFamily: SERIF, fontSize: moeda.simbolo.length > 1 ? 46 : 64, fontWeight: 700, color: '#4a3712', marginTop: 18, marginRight: 14 }}>{moeda.simbolo}</span>
      </div>
      <div className="relative">
        <div className="text-[10px] tracking-[0.34em] uppercase font-semibold" style={{ color: OURO }}>Villela Exchange · Sua Jornada</div>
        <div style={{ fontFamily: SERIF, fontSize: 64, fontStyle: 'italic', fontWeight: 400, color: '#fff', lineHeight: 0.95, marginTop: 10 }}>{d.ano}</div>
        <div className="text-white text-[20px] font-bold mt-2 leading-tight pr-24">{d.pessoa?.nome_completo || d.pessoa?.nome}</div>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="rounded-full px-3 py-1 text-[11px] font-bold" style={{ background: OURO, color: '#0B111C' }}>{SELOS[selo].titulo}</span>
          <span className="rounded-full px-3 py-1 text-[11px] font-semibold text-white border border-white/20">{moeda.bandeira} Moeda do ano: {moeda.nome}</span>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          {destaques.map(([r, n]) => (
            <div key={r} className="rounded-2xl p-3 bg-white/[0.06] border border-white/10">
              <div style={{ fontFamily: SERIF, fontSize: 30, fontWeight: 600, color: OURO_CLARO, lineHeight: 1 }}>{fmt(n)}</div>
              <div className="text-white/65 text-[11px] mt-1">{r}</div>
            </div>
          ))}
        </div>
        {pecas.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {pecas.map((p) => <span key={p.id} className="rounded-full px-2.5 py-1 text-[11px] text-white/85 bg-white/[0.07] border border-white/10">{p.icone} {p.rotulo}</span>)}
          </div>
        )}
        <div className="mt-4 flex items-center justify-between text-[11px] text-white/50">
          <span>{d.vendas?.top_percent && d.vendas.top_percent <= 50 ? `Top ${d.vendas.top_percent}% em vendas` : `Rumo a ${d.ano + 1}`}</span>
          {perguntas > 0 && <span>{acertos}/{perguntas} palpites certos</span>}
        </div>
      </div>
    </div>
  );
}

function CenaMontagem({ d, pecas, acertos, perguntas, onRever, onFim }) {
  const [fase, setFase] = useState('montando');
  const [baixando, setBaixando] = useState(false);
  const refCartao = useRef(null);
  useEffect(() => {
    const t = setTimeout(() => {
      setFase('pronto');
      confetti({ particleCount: 200, spread: 120, origin: { y: 0.5 }, colors: coresConfete(), zIndex: 3000 });
      onFim?.();
    }, 600 + pecas.length * 260 + 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const baixar = async () => {
    if (!refCartao.current) return;
    setBaixando(true);
    try {
      const canvas = await html2canvas(refCartao.current, { backgroundColor: '#0B111C', scale: 3 });
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `minha-jornada-${d.ano}.png`;
      a.click();
    } finally { setBaixando(false); }
  };
  return (
    <div className="h-full flex flex-col justify-center px-6 pt-20 pb-8">
      <AnimatePresence mode="wait">
        {fase === 'montando' ? (
          <motion.div key="m" exit={{ opacity: 0, scale: 0.9 }} className="text-center">
            <div className="text-[11px] tracking-[0.32em] uppercase font-semibold mb-6" style={{ color: OURO }}>Montando o seu cartão</div>
            <div className="flex flex-wrap justify-center gap-3 max-w-[320px] mx-auto">
              {pecas.map((p, i) => (
                <motion.div key={p.id} initial={{ opacity: 0, y: 60, scale: 0.4, rotate: (i % 2 ? 1 : -1) * 25 }} animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                  transition={{ delay: 0.3 + i * 0.26, type: 'spring', stiffness: 200, damping: 14 }}
                  className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl border j-borda-50"
                  style={{ background: 'linear-gradient(150deg, rgba(var(--j-rgb),.3), rgba(255,255,255,.04))' }}>{p.icone}</motion.div>
              ))}
            </div>
            <Loader2 className="w-6 h-6 animate-spin mx-auto mt-8" style={{ color: OURO }} />
          </motion.div>
        ) : (
          <motion.div key="c" initial={{ opacity: 0, scale: 0.85, rotateX: 20 }} animate={{ opacity: 1, scale: 1, rotateX: 0 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}>
            <CartaoFinal d={d} pecas={pecas} acertos={acertos} perguntas={perguntas} refCartao={refCartao} />
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <BotaoOuro onClick={baixar} disabled={baixando}>{baixando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Baixar</BotaoOuro>
              <BotaoVidro onClick={onRever}><span className="flex items-center justify-center gap-2"><RotateCcw className="w-4 h-4" /> Rever</span></BotaoVidro>
            </div>
            <div className="mt-3 text-center text-white/45 text-[11px]">O cartão mostra só contagens e o seu perfil — sem valores em R$.</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Hook de dados (pré-carregado pelo Layout ao entrar no portal) ─────────────
export function useJornada({ ano, vendedorId, habilitado }) {
  return useQuery({
    queryKey: ['sua-jornada', 4, ano, vendedorId || 'eu'],
    enabled: !!habilitado && !!ano,
    staleTime: 5 * 60 * 1000,
    gcTime: 2 * 60 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const r = await base44.functions.invoke('retrospectivaJornada', { ano, ...(vendedorId ? { vendedor_id: vendedorId } : {}) });
      const d = r?.data ?? r;
      if (d?.error) throw new Error(d.error);
      return d;
    },
  });
}

// Pré-carrega as imagens para a abertura não piscar
export function preCarregarImagensJornada(selo) {
  const fontes = [IMG.ondas, IMG.moedas, ...Object.values((TEMAS[selo] || TEMAS.vendas).img)];
  fontes.forEach((src) => { const i = new Image(); i.src = src; });
}

// ── Player principal ─────────────────────────────────────────────────────────
export default function RetrospectivaJornada({ ano, vendedorId, onClose }) {
  const { data: dados, error, isLoading, refetch } = useJornada({ ano, vendedorId, habilitado: true });
  // Ao abrir, busca de novo no servidor (que guarda o cálculo): nunca mostra uma versão antiga do navegador
  useEffect(() => { refetch(); }, [refetch]);
  const capitulos = useMemo(() => (dados?.disponivel ? montarCapitulos(dados) : []), [dados]);
  const [i, setI] = useState(0);
  const [concluidos, setConcluidos] = useState({});
  const [respostas, setRespostas] = useState({});
  const atual = capitulos[i];
  // Tema: ouro clássico até a moeda ser revelada; depois, o tema da moeda do ano
  const temaAtivo = dados?.disponivel && concluidos.moeda ? (TEMAS[dados.selo] || TEMAS.vendas) : TEMAS.vendas;
  temaDoConfete = temaAtivo;
  const imagemAtual = atual?.imagem ? (String(atual.imagem).startsWith('http') ? atual.imagem : imagemDoTema(temaAtivo, atual.imagem)) : null;

  // Avanço automático: depois que o capítulo foi respondido (ou visto, se não tem pergunta),
  // a barra do topo enche e a apresentação segue sozinha. Segurar o dedo/mouse na tela pausa.
  const [auto, setAuto] = useState(0);
  const autoRef = useRef(0);
  const [pausado, setPausado] = useState(false);
  const segurando = useRef(null);

  const ir = useCallback((n) => {
    autoRef.current = 0; setAuto(0); setPausado(false);
    setI((x) => Math.max(0, Math.min(capitulos.length - 1, x + n)));
  }, [capitulos.length]);
  const concluir = useCallback((id, acerto) => {
    setConcluidos((c) => (c[id] ? c : { ...c, [id]: true }));
    if (typeof acerto === 'boolean') setRespostas((r) => (id in r ? r : { ...r, [id]: acerto }));
  }, []);
  // Capítulos sem interação contam como concluídos ao serem vistos
  useEffect(() => { if (atual && !atual.interativo && !atual.final) concluir(atual.id); }, [atual, concluir]);

  useEffect(() => {
    const tecla = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && atual && (!atual.interativo || concluidos[atual.id]) && !atual.final) ir(1);
      else if (e.key === 'ArrowLeft') ir(-1);
    };
    window.addEventListener('keydown', tecla);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', tecla); document.body.style.overflow = overflow; };
  }, [ir, onClose, atual, concluidos]);

  const pecas = capitulos.filter((c) => c.peca && concluidos[c.id]).map((c) => ({ id: c.id, ...c.peca }));
  const perguntas = Object.keys(respostas).filter((k) => !['ranking', 'moeda', 'bonus'].includes(k));
  const acertos = perguntas.filter((k) => respostas[k]).length;
  const podeAvancar = atual && !atual.final && (!atual.interativo || concluidos[atual.id]);
  const autoAtivo = !!(atual && !atual.final && atual.id !== 'abertura' && concluidos[atual.id]);
  // Tempo de leitura: capítulos sem pergunta já começam a contar ao aparecer, então ganham mais fôlego
  const duracaoAuto = atual?.tempo || (atual?.interativo ? 9000 : 11000);

  useEffect(() => {
    if (!autoAtivo || pausado) return;
    let raf; let parado = false;
    const inicio = performance.now() - autoRef.current * duracaoAuto;
    const passo = (t) => {
      if (parado) return;
      if (document.hidden) { raf = requestAnimationFrame(passo); return; }
      const p = Math.min(1, (t - inicio) / duracaoAuto);
      autoRef.current = p; setAuto(p);
      if (p >= 1) { ir(1); return; }
      raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => { parado = true; cancelAnimationFrame(raf); };
  }, [i, autoAtivo, pausado, duracaoAuto, ir]);

  const segurar = () => { clearTimeout(segurando.current); segurando.current = setTimeout(() => setPausado(true), 220); };
  const soltar = () => { clearTimeout(segurando.current); setPausado(false); };

  const marcarAssistida = () => {
    if (vendedorId) return; // prévia do admin não conta
    base44.functions.invoke('retrospectivaJornada', { ano, acao: 'assistida' }).catch(() => {});
    try { localStorage.setItem(`vx-jornada-assistida-${ano}`, '1'); } catch { /* sem storage */ }
  };

  const msgErro = error?.message || (dados && dados.disponivel === false ? dados.motivo : '');

  return createPortal(
    <div className="fixed inset-0 z-[1000] flex items-center justify-center" style={{ background: 'rgba(2,4,9,.94)', backdropFilter: 'blur(14px)' }}>
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        onPointerDown={segurar} onPointerUp={soltar} onPointerCancel={soltar} onPointerLeave={soltar}
        className="group relative w-full h-full sm:h-[min(94vh,860px)] sm:w-[min(470px,96vw)] sm:rounded-[34px] overflow-hidden select-none"
        style={{ ...varsDoTema(temaAtivo), background: '#070A12', boxShadow: '0 60px 140px -40px rgba(var(--j-rgb),.35), 0 0 0 1px rgba(var(--j-rgb),.18)', transition: 'box-shadow 1s ease' }}>

        {/* Cena atual */}
        <AnimatePresence mode="wait">
          <motion.div key={atual?.id || 'carregando'} className="absolute inset-0"
            initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98, filter: 'blur(8px)' }} transition={{ duration: 0.55 }}>
            <Cena imagem={imagemAtual} foco={atual?.foco} escuro={imagemAtual ? 0.55 : 0.2}>
              {!imagemAtual && <div className="absolute inset-0" style={{ background: 'radial-gradient(90% 60% at 80% 0%, rgba(var(--j-rgb),.22), transparent 60%), radial-gradient(80% 60% at 0% 100%, rgba(43,179,154,.14), transparent 60%)' }} />}
              {(isLoading || (!dados && !error)) && (
                <div className="h-full flex flex-col items-center justify-center text-center px-8">
                  <motion.div animate={{ rotateY: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }} className="w-20 h-20 rounded-full mb-6"
                    style={{ background: `radial-gradient(circle at 32% 28%, #FFF6DA, ${OURO_HEX} 55%, #7d6026)` }} />
                  <div style={{ fontFamily: SERIF, fontSize: 26, color: '#fff', fontStyle: 'italic' }}>Reunindo o seu ano…</div>
                </div>
              )}
              {msgErro && (
                <div className="h-full flex flex-col items-center justify-center text-center px-8 text-white/85">
                  <div className="text-5xl mb-4">🗂️</div><div className="text-lg">{msgErro}</div>
                </div>
              )}
              {atual && (atual.final
                ? <CenaMontagem d={dados} pecas={pecas} acertos={acertos} perguntas={perguntas.length}
                    onRever={() => { setI(0); setConcluidos({}); setRespostas({}); }} onFim={marcarAssistida} />
                : atual.render({
                  avancar: () => ir(1),
                  concluir: (acerto) => concluir(atual.id, acerto),
                  concluido: !!concluidos[atual.id],
                }))}
            </Cena>
          </motion.div>
        </AnimatePresence>

        {/* Progresso por capítulos */}
        {capitulos.length > 0 && (
          <div className="absolute top-0 inset-x-0 z-30 flex gap-1 px-4 pt-4">
            {capitulos.map((c, k) => (
              <div key={c.id} className="h-[3px] flex-1 rounded-full bg-white/15 overflow-hidden">
                {k === i && autoAtivo
                  ? <div className="h-full rounded-full" style={{ background: OURO_CLARO, width: `${25 + auto * 75}%` }} />
                  : <motion.div className="h-full rounded-full" style={{ background: k === i ? OURO_CLARO : '#fff' }}
                    animate={{ width: k < i ? '100%' : k === i ? (c.final ? '100%' : '25%') : '0%' }} transition={{ duration: 0.6 }} />}
              </div>
            ))}
          </div>
        )}

        {pausado && autoAtivo && (
          <div className="absolute top-[66px] left-1/2 -translate-x-1/2 z-30 rounded-full px-3 py-1 text-[11px] font-semibold text-white/85 bg-black/40 backdrop-blur">⏸ Pausado · solte para continuar</div>
        )}

        {/* Topo */}
        <div className="absolute top-7 inset-x-0 z-30 flex items-center justify-between px-4">
          <div className="flex items-center gap-2 text-white/85 text-[12px] font-semibold tracking-wide">
            <Sparkles className="w-3.5 h-3.5" style={{ color: OURO }} /> Sua Jornada {ano}
          </div>
          <button onClick={onClose} className="p-2 rounded-full text-white/80 hover:bg-white/10 backdrop-blur" aria-label="Fechar"><X className="w-5 h-5" /></button>
        </div>

        {/* Coleção de peças */}
        {atual && !atual.final && i > 0 && pecas.length > 0 && (
          <div className="absolute top-[62px] right-4 z-30 flex -space-x-1.5">
            <AnimatePresence>
              {pecas.map((p) => (
                <motion.div key={p.id} initial={{ scale: 0, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 15 }}
                  title={p.rotulo} className="w-7 h-7 rounded-full flex items-center justify-center text-[13px] border j-borda-60"
                  style={{ background: 'rgba(11,17,28,.8)', backdropFilter: 'blur(6px)' }}>{p.icone}</motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}

        {/* Navegação lateral (desktop) */}
        {atual && i > 0 && !atual.final && (
          <button onClick={() => ir(-1)} className="hidden sm:flex absolute left-0 top-1/2 -translate-y-1/2 z-30 py-6 px-1 text-white opacity-0 group-hover:opacity-35 hover:!opacity-90 transition-opacity duration-300" aria-label="Anterior"><ChevronLeft className="w-5 h-5 drop-shadow" strokeWidth={1.5} /></button>
        )}
        {podeAvancar && i > 0 && (
          <button onClick={() => ir(1)} className="hidden sm:flex absolute right-0 top-1/2 -translate-y-1/2 z-30 py-6 px-1 text-white opacity-0 group-hover:opacity-35 hover:!opacity-90 transition-opacity duration-300" aria-label="Próximo"><ChevronRight className="w-5 h-5 drop-shadow" strokeWidth={1.5} /></button>
        )}
      </motion.div>
    </div>,
    document.body,
  );
}

// ── Convite (popup ao entrar no portal) ───────────────────────────────────────
export function ConviteJornada({ ano, dados, onAbrir, onDepois }) {
  const teaser = dados?.relacionamento?.clientes_unicos > 0
    ? `Você esteve ao lado de ${fmt(dados.relacionamento.clientes_unicos)} clientes em ${ano}. E tem muito mais para descobrir.`
    : dados?.prospeccao?.contatos > 0
      ? `Foram ${fmt(dados.prospeccao.contatos)} contatos em ${ano}. Quer ver o que eles construíram?`
      : `Preparamos uma retrospectiva com tudo o que você construiu em ${ano}.`;
  return createPortal(
    <div className="fixed inset-0 z-[950] flex items-end sm:items-center justify-center p-0 sm:p-6" style={{ background: 'rgba(2,4,9,.55)', backdropFilter: 'blur(4px)' }} onClick={onDepois}>
      <motion.div onClick={(e) => e.stopPropagation()} initial={{ opacity: 0, y: 60, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full sm:w-[420px] rounded-t-[30px] sm:rounded-[30px] overflow-hidden"
        style={{ boxShadow: '0 50px 120px -30px rgba(var(--j-rgb),.45), 0 0 0 1px rgba(var(--j-rgb),.3)' }}>
        <div className="relative h-[300px] overflow-hidden">
          <motion.div className="absolute inset-[-6%] bg-cover bg-center" style={{ backgroundImage: `url(${IMG.ondas})` }}
            animate={{ scale: [1.08, 1.18, 1.08] }} transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }} />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(7,10,18,.1) 0%, rgba(7,10,18,.45) 55%, #070A12 100%)' }} />
          <div className="absolute inset-0 opacity-20 mix-blend-overlay" style={{ backgroundImage: GRAO }} />
          <button onClick={onDepois} className="absolute top-4 right-4 p-2 rounded-full bg-black/30 text-white/85 hover:bg-black/50 backdrop-blur" aria-label="Fechar"><X className="w-4 h-4" /></button>
          <div className="absolute bottom-5 left-6 right-6">
            <div className="text-[11px] tracking-[0.32em] uppercase font-semibold" style={{ color: OURO }}>Chegou · Sua Jornada</div>
            <div style={{ fontFamily: SERIF, fontSize: 84, fontStyle: 'italic', fontWeight: 400, lineHeight: 0.9, color: '#fff' }}>{ano}</div>
          </div>
        </div>
        <div className="px-6 pb-6 pt-1" style={{ background: '#070A12' }}>
          <div className="text-white text-[22px] font-bold leading-tight" style={{ fontFamily: SERIF }}>{dados?.pessoa?.nome ? `${dados.pessoa.nome}, o seu ano em revista está pronto.` : 'O seu ano em revista está pronto.'}</div>
          <div className="text-white/70 text-[15px] mt-2 leading-relaxed">{teaser}</div>
          <div className="mt-5 flex gap-2.5">
            <BotaoOuro onClick={onAbrir} className="flex-1"><Sparkles className="w-4 h-4" /> Ver minha jornada</BotaoOuro>
            <BotaoVidro onClick={onDepois}>Depois</BotaoVidro>
          </div>
          <div className="mt-3 text-white/40 text-[11px] text-center">Leva 2 minutos · tem quiz, palpites e um cartão para baixar</div>
        </div>
      </motion.div>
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
