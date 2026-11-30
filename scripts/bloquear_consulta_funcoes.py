"""Bloqueia o perfil "consulta" (role = consulta) em todas as funções do servidor, exceto as que o
Dash e o cabeçalho usam. As funções rodam com permissão total (service role), então sem este bloqueio
um usuário de consulta poderia chamá-las direto pela API e ler ou alterar dados fora do seu escopo.
Idempotente: não insere duas vezes."""
import pathlib, sys

PASTA = pathlib.Path(__file__).resolve().parent.parent / 'base44' / 'functions'
LIBERADAS = {'buscarDadosMercado', 'registrarAtividadeUsuario', 'registrarFimSessao'}
MARCA = '// bloqueio-perfil-consulta'
ALVO = 'const base44 = createClientFromRequest(req);'
GUARDA = (ALVO + ' ' + MARCA + "\n"
          "    if ((await base44.auth.me().catch(() => null))?.role === 'consulta') "
          "return Response.json({ error: 'Acesso não permitido para este perfil.' }, { status: 403 });")

simular = '--simular' in sys.argv
feitas, puladas = [], []
for arq in sorted(PASTA.glob('*/entry.ts')):
    nome = arq.parent.name
    t = arq.read_text(encoding='utf-8')
    if nome in LIBERADAS or MARCA in t or ALVO not in t:
        puladas.append(nome)
        continue
    novo = t.replace(ALVO, GUARDA, 1)
    feitas.append(nome)
    if not simular:
        arq.write_text(novo, encoding='utf-8')
print(('SIMULAÇÃO — ' if simular else '') + f'{len(feitas)} funções protegidas; puladas: {", ".join(puladas)}')
