"""Converte o código do app VE Câmbio para dentro do portal (pasta src/cambio e funções cambio*).
Uso: python3 scripts/migrar_cambio_codigo.py <pasta com o código original do app de câmbio> <raiz do portal>
Executado uma vez na migração do câmbio para o portal (dez/2026)."""
import re, pathlib, sys
SRC = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(sys.argv[2])
LIBS = ['currencies','format','data','operations','quoteActions','defaultSettings','statusMeta','quotePdf','quotePayload','quoteEngine','fallbackRates','defaultTaxRules']
HOOKS = ['useSettings','useMarketHistory','useMarketRates','useCurrencies','useCountdown']
ENT = {'Quote':'CotacaoCambio','Currency':'MoedaCambio','TaxRule':'RegraCambio','RateAlert':'AlertaCambio','Settings':'ConfigCambio'}
FN = {'getMarketRates':'cambioMercado','sendQuoteEmail':'cambioEnviarCotacao','expireQuotes':'cambioExpirarCotacoes','checkRateAlerts':'cambioVerificarAlertas'}
mapa = {}
for l in LIBS: mapa[f'src/lib/{l}.js'] = f'src/cambio/lib/{l}.js'
for h in HOOKS: mapa[f'src/hooks/{h}.js'] = f'src/cambio/hooks/{h}.js'
for p in (SRC/'src/components/quote').glob('*.jsx'): mapa[str(p.relative_to(SRC))] = f'src/cambio/components/quote/{p.name}'
for p in (SRC/'src/components/market').glob('*.jsx'): mapa[str(p.relative_to(SRC))] = f'src/cambio/components/market/{p.name}'
mapa['src/components/MarketProvider.jsx'] = 'src/cambio/MarketProvider.jsx'
for pg, novo in {'Home':'Cotar','History':'Historico','Market':'Mercado','Settings':'Configuracoes','Clients':'Clientes','Dashboard':'Painel'}.items():
    mapa[f'src/pages/{pg}.jsx'] = f'src/cambio/paginas/{novo}.jsx'
for f in ['getMarketRates','sendQuoteEmail','expireQuotes','checkRateAlerts']:
    mapa[f'base44/functions/{f}/entry.ts'] = f'base44/functions/{FN[f]}/entry.ts'
mapa['base44/shared/marketRates.ts'] = 'base44/shared/cambioMercado.ts'
for p in (SRC/'base44/shared').glob('*.ts'):
    r = str(p.relative_to(SRC))
    if r not in mapa: mapa[r] = f'base44/shared/cambio_{p.name}'

def conv(t, ts=False):
    for l in LIBS: t = re.sub(rf"(['\"])@/lib/{l}\1", rf"\1@/cambio/lib/{l}\1", t)
    for h in HOOKS: t = re.sub(rf"(['\"])@/hooks/{h}\1", rf"\1@/cambio/hooks/{h}\1", t)
    t = t.replace("'@/components/quote/", "'@/cambio/components/quote/").replace("'@/components/market/", "'@/cambio/components/market/")
    t = t.replace("'@/components/MarketProvider'", "'@/cambio/MarketProvider'")
    for a, b in ENT.items():
        t = re.sub(rf"entities\.{a}\b", f"entities.{b}", t)
    t = re.sub(r"base44\.entities\.Client\b", "ClienteCambio", t)
    t = re.sub(r"asServiceRole\.entities\.Client\b", "asServiceRole.entities.Cliente", t)
    for a, b in FN.items(): t = t.replace(f"'{a}'", f"'{b}'").replace(f'"{a}"', f'"{b}"')
    if ts:
        t = t.replace("../../shared/marketRates.ts", "../../shared/cambioMercado.ts")
        for p in (SRC/'base44/shared').glob('*.ts'):
            if p.name != 'marketRates.ts': t = t.replace(f"/shared/{p.name}", f"/shared/cambio_{p.name}")
    if 'ClienteCambio' in t and 'cambio/lib/clientes' not in t:
        t = "import { ClienteCambio } from '@/cambio/lib/clientes';\n" + t
    return t

for orig, dest in mapa.items():
    o = SRC / orig
    if not o.exists(): print('FALTA', orig); continue
    d = OUT / dest; d.parent.mkdir(parents=True, exist_ok=True)
    d.write_text(conv(o.read_text(), ts=dest.endswith('.ts')))
print(len(mapa), 'arquivos')

# ── ajustes pós-conversão ──
C = OUT / 'src/cambio'
p = C / 'components/quote/ClientPicker.jsx'; s = p.read_text()
a = s.index("  const load = () => {"); b = s.index("  const selectClient")
s = s[:a] + """  // Busca na base de clientes do portal enquanto digita (nome ou CPF/CNPJ)
  const term = (form.clientName || '').trim();
  useEffect(() => {
    let vivo = true;
    const h = setTimeout(() => {
      ClienteCambio.buscar(term).then((r) => { if (vivo) setClients(r); }).catch(() => {});
    }, 250);
    return () => { vivo = false; clearTimeout(h); };
  }, [term]);
  const suggestions = useMemo(() => clients.slice(0, 6), [clients]);

""" + s[b:]
p.write_text(s)
for f in C.rglob('*.jsx'):
    s = f.read_text()
    n = s.replace("user?.role === 'admin'", "(user?.role === 'admin' || user?.permissao_admin === true)")
    n = n.replace("    navigate('/');", "    window.dispatchEvent(new CustomEvent('vx-cambio-aba', { detail: 'cotar' }));")
    if n != s: f.write_text(n)
p = C / 'paginas/Historico.jsx'; s = p.read_text()
old = "const updated = await base44.entities.CotacaoCambio.update(quote.id, { status, audit });"
assert old in s
p.write_text(s.replace(old, "const extra = status === 'liquidada' && !quote.liquidada_em ? { liquidada_em: new Date().toISOString().slice(0, 10) } : {};\n      const updated = await base44.entities.CotacaoCambio.update(quote.id, { status, audit, ...extra });"))
(C / 'paginas/Clientes.jsx').unlink(missing_ok=True)
ALVO = 'const base44 = createClientFromRequest(req);'
G = ALVO + " // bloqueio-perfil-consulta\n    if ((await base44.auth.me().catch(() => null))?.role === 'consulta') return Response.json({ error: 'Acesso não permitido para este perfil.' }, { status: 403 });"
for f in (OUT / 'base44/functions').glob('cambio*/entry.ts'):
    s = f.read_text()
    if ALVO in s and 'bloqueio-perfil-consulta' not in s: f.write_text(s.replace(ALVO, G, 1))
print('ajustes ok')

# ── tabelas do câmbio no portal (a partir dos schemas do app original) ──
import json
E = SRC / 'base44/entities'; EO = OUT / 'base44/entities'
EQUIPE = {"$or": [{"user_condition": {"role": "admin"}}, {"user_condition": {"role": "user"}}]}
ADMIN = {"user_condition": {"role": "admin"}}
for a, b in ENT.items():
    d = json.loads(re.sub(r'(?m)^\s*//.*$', '', (E / f'{a}.jsonc').read_text()))
    d['name'] = b
    if b == 'CotacaoCambio':
        d['properties'].update({
            'banco_liquidante': {'type': 'string', 'description': 'Banco que liquidou a operação'},
            'liquidada_em': {'type': 'string', 'format': 'date', 'description': 'Data da liquidação'},
            'recebimento_id': {'type': 'string', 'description': 'Recebimento (fechamento com o banco) que cobriu esta operação'},
            'recebida': {'type': 'boolean', 'default': False, 'description': 'Operação já paga pelo banco (prêmio/comissão)'},
        })
    if b in ('MoedaCambio', 'RegraCambio', 'ConfigCambio'):
        d['rls'] = {'read': EQUIPE, 'create': ADMIN, 'update': ADMIN, 'delete': ADMIN}
    elif b == 'AlertaCambio':
        dono = {"$or": [{"created_by_id": "{{user.id}}"}, ADMIN]}
        d['rls'] = {'read': dono, 'create': EQUIPE, 'update': dono, 'delete': dono}
    else:
        d['rls'] = {'read': EQUIPE, 'create': EQUIPE, 'update': EQUIPE, 'delete': ADMIN}
    (EO / f'{b}.jsonc').write_text(json.dumps(d, ensure_ascii=False, indent=2) + '\n')
rec = {"name": "RecebimentoCambio", "type": "object", "properties": {
    "competencia": {"type": "string", "description": "Mês de referência (AAAA-MM)"},
    "banco": {"type": "string", "description": "Banco liquidante que pagou o prêmio/comissão"},
    "data_recebimento": {"type": "string", "format": "date"},
    "valor_recebido": {"type": "number", "description": "Valor cheio recebido do banco (conforme NF/relatório)"},
    "receita_estimada": {"type": "number", "description": "Soma da receita estimada das operações cobertas"},
    "forma_pagamento": {"type": "string", "default": "TED"},
    "nf_url": {"type": "string"}, "nf_nome": {"type": "string"},
    "relatorio_url": {"type": "string"}, "relatorio_nome": {"type": "string"},
    "cotacao_ids": {"type": "array", "items": {"type": "string"}, "default": []},
    "rateio": {"type": "array", "default": [], "items": {"type": "object", "properties": {"gerente_email": {"type": "string"}, "gerente_nome": {"type": "string"}, "vendedor_id": {"type": "string"}, "valor": {"type": "number"}, "percentual": {"type": "number"}}}},
    "venda_ids": {"type": "array", "items": {"type": "string"}, "default": []},
    "observacoes": {"type": "string"},
    "status": {"type": "string", "enum": ["rascunho", "enviado_vendas"], "default": "rascunho"}},
    "required": ["banco", "valor_recebido"],
    "rls": {"read": EQUIPE, "create": EQUIPE, "update": EQUIPE, "delete": ADMIN}}
(EO / 'RecebimentoCambio.jsonc').write_text(json.dumps(rec, ensure_ascii=False, indent=2) + '\n')
print('tabelas ok')
