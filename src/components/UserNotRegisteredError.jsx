import React from 'react';
import { base44 } from '@/api/base44Client';

// Tela de quem entrou com uma conta que não foi convidada (ex.: um Gmail diferente do e-mail do convite).
// O acesso só existe para o e-mail convidado; outra conta fica aguardando liberação manual do administrador.
const UserNotRegisteredError = () => {
  const sair = () => { try { base44.auth.logout(); } catch { window.location.href = '/'; } };
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4" style={{ background: 'linear-gradient(180deg, #0B111C 0%, #111A2B 100%)' }}>
      <div className="max-w-md w-full p-8 rounded-2xl" style={{ background: '#111A2B', border: '1px solid rgba(217,190,127,0.25)', boxShadow: '0 40px 90px -40px rgba(0,0,0,.9)' }}>
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 mb-5 rounded-full" style={{ background: 'rgba(217,190,127,0.12)' }}>
            <svg className="w-7 h-7" fill="none" stroke="#D9BE7F" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 2m6-2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h1 className="text-2xl font-semibold mb-3" style={{ color: '#F4EFE3' }}>Acesso aguardando liberação</h1>
          <p className="text-sm mb-6" style={{ color: '#B8C0CC', lineHeight: 1.6 }}>
            Esta conta ainda não tem acesso ao portal Villela Exchange. A liberação é feita manualmente pelo administrador.
          </p>
          <div className="p-4 rounded-xl text-sm text-left" style={{ background: 'rgba(255,255,255,0.04)', color: '#B8C0CC' }}>
            <p className="mb-2" style={{ color: '#DCE2EA' }}>Recebeu um convite?</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Entre com o mesmo e-mail que recebeu o convite</li>
              <li>Outras contas (ex.: um Gmail pessoal) não têm acesso</li>
              <li>Em caso de dúvida, fale com o administrador do portal</li>
            </ul>
          </div>
          <button type="button" onClick={sair} className="mt-6 w-full h-11 rounded-full font-semibold text-sm"
            style={{ background: 'linear-gradient(135deg, #EAD49C 0%, #CFAE68 52%, #A9883F 100%)', color: '#1A1508' }}>
            Sair e entrar com o e-mail do convite
          </button>
        </div>
      </div>
    </div>
  );
};

export default UserNotRegisteredError;
