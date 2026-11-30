// Perfis de acesso restrito: o usuário só enxerga as páginas listadas, sem capa/células, sem Jarvis
// e sem atalhos de inserção. `somenteLeitura` deixa as telas em modo consulta (sem lançar, editar ou excluir).
//
// Duas formas de restringir:
//  1) pelo e-mail, aqui no código (vale desde o primeiro acesso, antes de existir o cadastro do usuário);
//  2) pelo cadastro do usuário: perfil_acesso = 'restrito' + menus_acesso = ['Dashboard', 'Vendas', ...].
const RESTRITOS_POR_EMAIL = {
  'igor.santos@villelabrasillabs.com': { paginas: ['Dashboard', 'Vendas'], somenteLeitura: true },
};

export function perfilRestrito(user) {
  if (!user) return null;
  if (user.role === 'admin' || user.permissao_admin === true) return null;
  const email = String(user.email || '').trim().toLowerCase();
  const porEmail = RESTRITOS_POR_EMAIL[email];
  if (porEmail) return { ...porEmail, inicio: porEmail.paginas[0] };
  if (user.perfil_acesso === 'restrito') {
    const paginas = Array.isArray(user.menus_acesso) && user.menus_acesso.length ? user.menus_acesso : ['Dashboard'];
    return { paginas, somenteLeitura: user.somente_leitura !== false, inicio: paginas[0] };
  }
  return null;
}
