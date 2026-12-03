const TZ = 'America/Sao_Paulo';

export const parseAmount = (value) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (value === null || value === undefined) return 0;
  const raw = String(value).trim().replace(/\s/g, '');
  if (!raw) return 0;
  const normalized = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw;
  const parsed = parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const toNumber = (value) => {
  const parsed = typeof value === 'number' ? value : parseFloat(String(value ?? '').replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : 0;
};

export const num = (value, digits = 2) => {
  const n = typeof value === 'number' ? value : toNumber(value);
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number.isFinite(n) ? n : 0);
};

export const brl = (value, digits = 2) => `R$ ${num(value, digits)}`;

export const fx = (value, code = '', digits = 2) => `${code} ${num(value, digits)}`.trim();

export const pct = (value, digits = 2) => `${num(value, digits)}%`;

export const signedPct = (value, digits = 2) => {
  const n = toNumber(value);
  return `${n > 0 ? '+' : ''}${num(n, digits)}%`;
};

const formatWith = (value, options) => {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, ...options }).format(date);
};

export const dateTimeBR = (value) =>
  formatWith(value, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export const dateBR = (value) =>
  formatWith(value, { day: '2-digit', month: '2-digit', year: 'numeric' });

export const timeBR = (value) =>
  formatWith(value, { hour: '2-digit', minute: '2-digit' });

export const clockBR = (value) =>
  formatWith(value, { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export const mmss = (seconds) => {
  const total = Math.max(0, Math.floor(seconds || 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};