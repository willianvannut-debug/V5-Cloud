// ================================================================================
// 📋 COMPONENTE DE VERIFICAÇÃO DE CADASTRO PJ OBRIGATÓRIO
// components/CadastroPJObrigatorio.tsx
// - Mostra popup com 2 botões dentro dos 7 dias (Fazer depois + Ir para config)
// - Após 7 dias, botão "Fazer depois" some — obrigatório preencher
// ================================================================================

"use client";
import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter, usePathname } from 'next/navigation';
import { AlertTriangle, Clock, FileText, X, ArrowRight } from 'lucide-react';

export function CadastroPJObrigatorio() {
  const { empresa } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [fechado, setFechado] = useState(false);

  const cadastroPJ = empresa?.cadastroPJ ?? null;
  const preenchido = cadastroPJ?.preenchido ?? true;
  const diasRestantes = cadastroPJ?.diasRestantes ?? 0;
  const prazoExpirado = cadastroPJ?.prazoExpirado ?? false;
  const estaNoConfig = pathname === '/dashboard/config';

  // Após 7 dias não pode mais fechar — reset se tentar
  useEffect(() => {
    if (prazoExpirado) setFechado(false);
  }, [prazoExpirado]);

  // Se já preencheu, sem dados, ou está na página de config → não mostra
  if (!cadastroPJ || preenchido || estaNoConfig) {
    return null;
  }

  // Se ainda tem prazo e o usuário fechou → não mostra
  if (!prazoExpirado && fechado) {
    return null;
  }

  // Pode fechar? Só se ainda tem prazo
  const podeFazerDepois = !prazoExpirado && diasRestantes > 0;

  return (
    <div className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md flex items-center justify-center p-4">
      <div className={`bg-zinc-900 border ${prazoExpirado ? 'border-red-500/40' : 'border-amber-500/40'} rounded-2xl w-full max-w-lg overflow-hidden ${prazoExpirado ? 'shadow-[0_0_60px_rgba(239,68,68,0.3)]' : 'shadow-[0_0_40px_rgba(245,158,11,0.2)]'}`}>
        {/* Header */}
        <div className={`${prazoExpirado ? 'bg-red-950/50 border-b border-red-500/30' : 'bg-amber-950/40 border-b border-amber-500/30'} px-6 py-5 flex items-center gap-4`}>
          <div className={`p-3 rounded-xl ${prazoExpirado ? 'bg-red-500/20 border border-red-500/30' : 'bg-amber-500/20 border border-amber-500/30'}`}>
            <AlertTriangle className={`w-7 h-7 ${prazoExpirado ? 'text-red-400' : 'text-amber-400'}`} />
          </div>
          <div>
            <h2 className={`text-lg font-bold font-mono ${prazoExpirado ? 'text-red-400' : 'text-amber-400'} uppercase tracking-wider`}>
              {prazoExpirado ? 'Sistema Bloqueado' : 'Complete seu Cadastro'}
            </h2>
            <p className={`text-xs ${prazoExpirado ? 'text-red-300/70' : 'text-amber-300/60'} font-mono mt-0.5`}>
              {prazoExpirado ? 'Cadastro obrigatório não finalizado' : 'Dados de Pessoa Jurídica'}
            </p>
          </div>
        </div>

        {/* Conteúdo */}
        <div className="px-6 py-6 space-y-4">
          {prazoExpirado ? (
            <>
              <p className="text-sm text-zinc-300 font-mono leading-relaxed">
                O prazo de <strong className="text-white">7 dias</strong> para completar o cadastro de{' '}
                <strong className="text-white">Pessoa Jurídica</strong> expirou.
              </p>
              <p className="text-sm text-zinc-400 font-mono leading-relaxed">
                Para continuar utilizando o sistema, é necessário preencher os dados obrigatórios da sua empresa:
                <strong className="text-zinc-200"> CNPJ, Razão Social, Responsável Legal e CPF</strong>.
              </p>
            </>
          ) : (
            <p className="text-sm text-zinc-300 font-mono leading-relaxed">
              Para utilizar todas as funcionalidades do sistema, é necessário preencher os{' '}
              <strong className="text-white">dados da Pessoa Jurídica</strong> nas configurações.
            </p>
          )}

          <div className={`${prazoExpirado ? 'bg-red-950/30 border border-red-500/20' : 'bg-amber-950/30 border border-amber-500/20'} rounded-xl p-4 flex items-start gap-3`}>
            <Clock className={`w-5 h-5 ${prazoExpirado ? 'text-red-400' : 'text-amber-400'} mt-0.5 flex-shrink-0`} />
            <div>
              {prazoExpirado ? (
                <p className="text-xs text-red-300 font-mono">
                  Todas as funcionalidades estão suspensas até que os dados sejam preenchidos nas Configurações.
                </p>
              ) : (
                <>
                  <p className={`text-xs text-amber-300 font-mono font-bold`}>
                    {diasRestantes === 1
                      ? 'Resta 1 dia para preencher'
                      : `Restam ${diasRestantes} dias para preencher`}
                  </p>
                  <p className="text-xs text-amber-300/70 font-mono mt-1">
                    Após o prazo, o sistema será bloqueado até que os dados sejam preenchidos.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Botões */}
        <div className="px-6 pb-6 flex items-center gap-3">
          {podeFazerDepois && (
            <button
              onClick={() => setFechado(true)}
              className="flex-1 px-4 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-mono uppercase font-bold cursor-pointer transition-colors"
            >
              Fazer depois
            </button>
          )}
          <button
            onClick={() => { setFechado(true); router.push('/dashboard/config'); }}
            className={`${podeFazerDepois ? 'flex-1' : 'w-full'} px-6 py-3.5 rounded-xl ${prazoExpirado ? 'bg-red-600 hover:bg-red-500 shadow-[0_0_20px_rgba(239,68,68,0.4)]' : 'bg-emerald-600 hover:bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.3)]'} text-white text-sm font-mono font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer`}
          >
            <FileText className="w-4 h-4" />
            Ir para Configurações e Preencher
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
