import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { FileText, ExternalLink, User, Landmark, Loader2, ScrollText } from 'lucide-react';

// Contrato + cadastro do cliente em leitura: o implantador (padrinho ou gerente) precisa
// consultar o que foi negociado e os dados do cliente sem sair da implantação.
const AURORA = {
  surface2: '#17223A',
  border: 'rgba(255,255,255,0.08)',
  accent: '#00D4AA',
  accentDim: 'rgba(0,212,170,0.1)',
  text: '#e6edf3',
  textMuted: 'rgba(230,237,243,0.55)',
};

const brl = (v) => (v != null && v !== '' ? Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—');
const dataBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
const txt = (v) => (v != null && String(v).trim() !== '' ? String(v) : '—');
const STATUS_CT = { rascunho: 'Rascunho', gerado: 'PDF gerado', assinado: 'Assinado', aguardando_pagamento: 'Aguardando pagamento', pago: 'Pago', no_pipeline: 'Enviado para Vendas', cancelado: 'Cancelado' };

function Campo({ label, valor }) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: AURORA.textMuted }}>{label}</p>
      <p className="text-sm break-words" style={{ color: AURORA.text }}>{valor || '—'}</p>
    </div>
  );
}

export default function ContratoCadastroCliente({ contratoId, clienteId, cpfCnpj }) {
  const [contrato, setContrato] = useState(null);
  const [cliente, setCliente] = useState(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    let vivo = true;
    (async () => {
      setCarregando(true);
      const [c, cl] = await Promise.all([
        contratoId ? base44.entities.Contrato.get(contratoId).catch(() => null) : Promise.resolve(null),
        clienteId ? base44.entities.Cliente.get(clienteId).catch(() => null) : Promise.resolve(null),
      ]);
      let cadastro = cl;
      if (!cadastro && cpfCnpj) {
        const achados = await base44.entities.Cliente.filter({ cpf_cnpj: cpfCnpj }).catch(() => []);
        cadastro = (Array.isArray(achados) ? achados : achados?.items || [])[0] || null;
      }
      if (vivo) { setContrato(c); setCliente(cadastro); setCarregando(false); }
    })();
    return () => { vivo = false; };
  }, [contratoId, clienteId, cpfCnpj]);

  if (carregando) {
    return (
      <div className="rounded-xl p-4 flex items-center gap-2 text-xs" style={{ background: AURORA.surface2, border: `1px solid ${AURORA.border}`, color: AURORA.textMuted }}>
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Carregando contrato e cadastro do cliente…
      </div>
    );
  }
  if (!contrato && !cliente) return null;

  const doc = cliente || contrato || {};
  const endereco = [doc.endereco, doc.bairro, doc.cidade, doc.estado].filter(Boolean).join(' · ');
  const arquivos = [
    contrato?.pdf_url && { label: 'Contrato (PDF)', url: contrato.pdf_url },
    contrato?.contrato_assinado_url && { label: 'Contrato assinado', url: contrato.contrato_assinado_url },
    contrato?.boleto_url && { label: 'Boleto', url: contrato.boleto_url },
    contrato?.link_pagamento && { label: 'Link de pagamento', url: contrato.link_pagamento },
    contrato?.link_assinatura && { label: 'Link de assinatura', url: contrato.link_assinatura },
  ].filter(Boolean);

  return (
    <div className="rounded-2xl p-4 space-y-4" style={{ background: AURORA.surface2, border: `1px solid ${AURORA.border}` }}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <ScrollText className="w-3.5 h-3.5" style={{ color: AURORA.accent }} />
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: AURORA.accent }}>Contrato e cadastro do cliente</p>
        </div>
        {contrato?.id && (
          <a href={`/Contratos?legado=1&contrato=${contrato.id}`} target="_blank" rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg"
            style={{ background: AURORA.accentDim, color: AURORA.accent }}>
            <ExternalLink className="w-3.5 h-3.5" /> Abrir contrato completo
          </a>
        )}
      </div>

      {arquivos.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {arquivos.map((a) => (
            <a key={a.label} href={a.url} target="_blank" rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg"
              style={{ background: 'rgba(0,212,170,0.08)', color: AURORA.text, border: `1px solid ${AURORA.border}` }}>
              <FileText className="w-3.5 h-3.5" style={{ color: AURORA.accent }} /> {a.label}
            </a>
          ))}
        </div>
      )}

      {contrato && (
        <div>
          <div className="flex items-center gap-1.5 mb-2">
            <FileText className="w-3 h-3" style={{ color: AURORA.textMuted }} />
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: AURORA.textMuted }}>Contrato</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <Campo label="Produto" valor={txt(contrato.tipo)} />
            <Campo label="Status" valor={STATUS_CT[contrato.status] || txt(contrato.status)} />
            <Campo label="Data do contrato" valor={dataBR(contrato.data_contrato)} />
            <Campo label="Valor total" valor={brl(contrato.valor_total)} />
            <Campo label="Adesão / entrada" valor={brl(contrato.valor_adesao)} />
            <Campo label="Parcelas" valor={contrato.num_parcelas ? `${contrato.num_parcelas}× ${brl(contrato.valor_parcela)}` : 'À vista'} />
            <Campo label="Forma de pagamento" valor={txt(contrato.forma_pagamento)} />
            <Campo label="Moeda / cotação" valor={contrato.moeda ? `${contrato.moeda} ${contrato.valor_em_moeda ?? ''} · ${contrato.cotacao ?? '—'}` : '—'} />
            <Campo label="Nº do contrato" valor={txt(contrato.numero_contrato)} />
            <Campo label="Gerente" valor={txt(contrato.vendedor_nome)} />
            <Campo label="Indicadores" valor={(contrato.indicadores || []).map((i) => `${i.nome}${i.percentual != null ? ` (${i.percentual}%)` : ''}`).join(', ') || '—'} />
            <Campo label="Vendedor responsável" valor={txt(contrato.responsavel_legal)} />
          </div>
        </div>
      )}

      <div>
        <div className="flex items-center gap-1.5 mb-2">
          <User className="w-3 h-3" style={{ color: AURORA.textMuted }} />
          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: AURORA.textMuted }}>Cadastro do cliente</p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <Campo label="Nome / Razão social" valor={txt(doc.nome)} />
          <Campo label="CPF / CNPJ" valor={txt(doc.cpf_cnpj)} />
          <Campo label="RG / Documento" valor={txt(doc.rg)} />
          <Campo label="Nascimento" valor={dataBR(doc.nascimento)} />
          <Campo label="Estado civil" valor={txt(doc.estado_civil)} />
          <Campo label="Profissão" valor={txt(doc.profissao)} />
          <Campo label="Nacionalidade" valor={txt(doc.nacionalidade)} />
          <Campo label="E-mail" valor={txt(doc.email)} />
          <Campo label="Telefone" valor={txt(doc.telefone)} />
          <Campo label="Endereço" valor={txt(endereco)} />
          <Campo label="CEP" valor={txt(doc.cep)} />
          <Campo label="Responsável legal" valor={txt(doc.responsavel_legal)} />
          <Campo label="CPF do responsável" valor={txt(doc.cpf_responsavel)} />
        </div>
      </div>

      {(contrato?.banco || contrato?.agencia || contrato?.conta) && (
        <div>
          <div className="flex items-center gap-1.5 mb-2">
            <Landmark className="w-3 h-3" style={{ color: AURORA.textMuted }} />
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: AURORA.textMuted }}>Dados bancários</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Campo label="Banco" valor={txt(contrato.banco)} />
            <Campo label="Agência" valor={txt(contrato.agencia)} />
            <Campo label="Conta" valor={txt(contrato.conta)} />
          </div>
        </div>
      )}
    </div>
  );
}