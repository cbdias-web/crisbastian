import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';
import { jsPDF } from 'npm:jspdf@4.0.0';
import { createJarvisPdfLayout } from '../../shared/jarvisPdfLayout.ts';
import { renderJarvisPdfText } from '../../shared/jarvisPdfTexto.ts';
import { renderJarvisPdfTable } from '../../shared/jarvisPdfTabela.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(error => error.status === 401 ? null : Promise.reject(error));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'consulta') return Response.json({ error: 'Acesso não permitido para este perfil.' }, { status: 403 });

    const input = await req.json().catch(() => ({}));
    const { titulo, subtitulo, secoes } = input.payload || input;
    if (typeof titulo !== 'string' || !titulo.trim() || !Array.isArray(secoes) || !secoes.length) {
      return Response.json({ error: 'titulo e secoes são obrigatórios' }, { status: 400 });
    }
    if (secoes.some(section => !section || (section.colunas && (!Array.isArray(section.colunas) || !section.colunas.length || !Array.isArray(section.linhas) || section.linhas.some(row => !Array.isArray(row)))))) {
      return Response.json({ error: 'Informe as colunas e linhas de cada tabela.' }, { status: 400 });
    }

    const orientation = secoes[0].colunas?.length >= 5 ? 'landscape' : 'portrait';
    const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4', compress: true });
    const layout = createJarvisPdfLayout(doc, { titulo, subtitulo, orientation });
    for (const secao of secoes) {
      const hasTable = Array.isArray(secao.colunas) && Array.isArray(secao.linhas);
      // Tabelas largas recebem uma folha horizontal, sem reduzir a letra.
      // Os textos e as tabelas curtas voltam ao formato vertical de leitura.
      const nextOrientation = hasTable && secao.colunas.length >= 5 ? 'landscape' : 'portrait';
      if (layout.orientation !== nextOrientation) layout.newPage(nextOrientation);
      if (hasTable) renderJarvisPdfTable(layout, secao);
      else if (secao.titulo) layout.heading(secao.titulo);
      if (secao.texto) renderJarvisPdfText(layout, secao.texto);
    }
    layout.finish();
    const pdfBytes = doc.output('arraybuffer');

    // Faz upload do PDF para o storage e devolve uma URL pública para download
    const filename = titulo.replace(/[^a-zA-Z0-9]/g, '_') + '.pdf';
    let file_url = '';
    try {
      const file = new File([new Blob([pdfBytes], { type: 'application/pdf' })], filename, { type: 'application/pdf' });
      const uploaded = await base44.asServiceRole.integrations.Core.UploadFile({ file });
      file_url = uploaded?.file_url || '';
    } catch (e) {
      return Response.json({ error: 'PDF gerado, mas falha no upload: ' + (e?.message || e) }, { status: 500 });
    }

    return Response.json({
      success: true,
      file_url,
      filename,
      message: 'PDF gerado com sucesso! Inclua o link de download na sua resposta em markdown: [Baixar PDF](file_url)'
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}