// Perfis de acesso restrito: o usuário só enxerga as páginas listadas, sem capa/células, sem Jarvis
// e sem atalhos de inserção. `somenteLeitura` deixa as telas em modo consulta (sem lançar, editar ou excluir).
//
// Formas de restringir:
//  1) papel "consulta" (escolhido no convite, em Usuários): só Dashboard e Gestão de Vendas, em consulta.
//     É o caminho principal — as regras de acesso das tabelas e as funções do servidor também bloqueiam esse papel;
//  2) pelo e-mail, aqui no código (reforço para casos específicos);
//  3) pelo cadastro do usuário: perfil_acesso = 'restrito' + menus_acesso = ['Dashboard', 'Vendas', ...].
const RESTRITOS_POR_EMAIL = {
  'igor.santos@villelabrasillabs.com': { paginas: ['Dashboard', 'Vendas'], somenteLeitura: true },
};

export function perfilRestrito(user) {
  if (!user) return null;
  if (user.role === 'admin' || user.permissao_admin === true) return null;
  if (user.role === 'consulta') return { paginas: ['Dashboard', 'Vendas'], somenteLeitura: true, inicio: 'Dashboard' };
  const email = String(user.email || '').trim().toLowerCase();
  const porEmail = RESTRITOS_POR_EMAIL[email];
  if (porEmail) return { ...porEmail, inicio: porEmail.paginas[0] };
  if (user.perfil_acesso === 'restrito') {
    const paginas = Array.isArray(user.menus_acesso) && user.menus_acesso.length ? user.menus_acesso : ['Dashboard'];
    return { paginas, somenteLeitura: user.somente_leitura !== false, inicio: paginas[0] };
  }
  return null;
}
