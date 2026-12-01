import React, { useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import CampoMascara from '@/components/ui/campo-mascara';
import { consultarCnpj } from '@/lib/cnpj';

// Campo de CNPJ: máscara brasileira + busca automática dos dados da empresa
// (razão social, atividade, endereço, contatos) assim que os 14 dígitos entram.
export default function CampoCnpj({ value, onChange, onDados, placeholder, style, className }) {
  const [buscando, setBuscando] = useState(false);
  const consultado = useRef('');

  const buscar = async (texto) => {
    const digitos = String(texto || '').replace(/\D/g, '');
    if (digitos.length !== 14 || consultado.current === digitos || buscando) return;
    consultado.current = digitos;
    setBuscando(true);
    try {
      const dados = await consultarCnpj(digitos);
      if (dados) {
        onDados?.(dados);
        toast.success('Dados da empresa preenchidos automaticamente.');
      }
    } catch (e) {
      consultado.current = '';
      toast.error(e?.response?.data?.error || e?.message || 'Não foi possível consultar o CNPJ.');
    }
    setBuscando(false);
  };

  return (
    <div className="relative">
      <CampoMascara
        tipo="cnpj"
        value={value || ''}
        placeholder={placeholder}
        onChange={(e) => { onChange?.(e.target.value); buscar(e.target.value); }}
        onBlur={(e) => buscar(e.target.value)}
        style={style}
        className={className}
      />
      {buscando && (
        <Loader2 className="w-3.5 h-3.5 animate-spin absolute right-2 top-1/2 -translate-y-1/2" style={{ color: '#00D4AA' }} />
      )}
    </div>
  );
}