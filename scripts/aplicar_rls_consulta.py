"""Aplica as regras de acesso (RLS) que isolam o perfil "consulta" (ex.: Igor — só Dash e Gestão de Vendas).

Equipe = papéis admin, user e indicador: continuam com exatamente o mesmo acesso de antes.
Perfil consulta (role = "consulta"):
  - LEITURA  apenas das tabelas que o Dash e a Gestão de Vendas usam (lista LEITURA_CONSULTA);
  - ESCRITA  apenas nos próprios registros de aceite dos termos, leitura de comunicados e navegação;
  - nada mais (as demais tabelas ficam fechadas para leitura e escrita).

Só mexe em tabelas sem regra (abertas) e no `read` aberto de CelulaComentario; tabelas que já têm regras
por dono/admin já não expõem nada ao perfil consulta e ficam como estão.
"""
import json, pathlib, sys

PASTA = pathlib.Path(__file__).resolve().parent.parent / 'base44' / 'entities'
EQUIPE = {"$or": [{"user_condition": {"role": "admin"}}, {"user_condition": {"role": "user"}}, {"user_condition": {"role": "indicador"}}]}
DONO_OU_EQUIPE = {"$or": [{"user_condition": {"role": "admin"}}, {"user_condition": {"role": "user"}},
                          {"user_condition": {"role": "indicador"}}, {"created_by_id": "{{user.id}}"}]}

# Leitura liberada ao perfil consulta (dados que o Dash e a Gestão de Vendas exibem + avisos do portal)
LEITURA_CONSULTA = {'Venda', 'Vendedor', 'Meta', 'Comissao', 'ParcelaVenda', 'Produto',
                    'VersaoApp', 'MarketNews', 'Comunicado', 'AlertaSistema'}
# Registros do próprio usuário (aceite dos termos, leitura de comunicados, navegação)
PROPRIOS = {'AceiteUsuario', 'ComunicadoLeitura', 'NavegacaoUsuario'}
IGNORAR = {'User'}

simular = '--simular' in sys.argv
mudou = []
for arq in sorted(PASTA.glob('*.jsonc')):
    nome = arq.stem
    if nome in IGNORAR:
        continue
    d = json.loads(arq.read_text(encoding='utf-8'))
    rls = d.get('rls')
    if rls:
        if nome == 'CelulaComentario' and not rls.get('read'):
            rls = {**rls, 'read': EQUIPE}
        else:
            continue
    elif nome in LEITURA_CONSULTA:
        rls = {'create': EQUIPE, 'update': EQUIPE, 'delete': EQUIPE}
    elif nome in PROPRIOS:
        rls = {'read': DONO_OU_EQUIPE, 'create': {}, 'update': DONO_OU_EQUIPE, 'delete': EQUIPE}
    else:
        rls = {'read': EQUIPE, 'create': EQUIPE, 'update': EQUIPE, 'delete': EQUIPE}
    d['rls'] = rls
    mudou.append(nome)
    if not simular:
        arq.write_text(json.dumps(d, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

print(('SIMULAÇÃO — ' if simular else '') + f'{len(mudou)} tabelas:', ', '.join(mudou))
