// ================================================================================
// PÁGINA DE TRIAL EXPIRADO
// app/trial-expirado/page.tsx
// ================================================================================

"use client"
import React from 'react';
import { Clock, CreditCard, Zap, Shield } from 'lucide-react';

export default function TrialExpirado() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-4">
      <div className="max-w-md w-full text-center space-y-8">
        {/* Ícone */}
        <div className="w-24 h-24 rounded-3xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto">
          <Clock className="w-12 h-12 text-amber-400" />
        </div>

        {/* Título */}
        <div>
          <h1 className="text-3xl font-black text-white font-mono mb-3">
            Período de Teste Encerrado
          </h1>
          <p className="text-zinc-400 text-sm leading-relaxed">
            Seu teste gratuito de 7 dias chegou ao fim. Para continuar usando
            todos os recursos do V5 Cloud, escolha um plano.
          </p>
        </div>

        {/* Benefícios */}
        <div className="space-y-3">
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3 flex items-center gap-3">
            <Zap className="w-5 h-5 text-emerald-400 shrink-0" />
            <span className="text-zinc-300 text-sm text-left">Gestão completa de clientes e rede FTTH</span>
          </div>
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3 flex items-center gap-3">
            <Shield className="w-5 h-5 text-emerald-400 shrink-0" />
            <span className="text-zinc-300 text-sm text-left">Suporte técnico e atualizações contínuas</span>
          </div>
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3 flex items-center gap-3">
            <CreditCard className="w-5 h-5 text-emerald-400 shrink-0" />
            <span className="text-zinc-300 text-sm text-left">Seus dados estão salvos e seguros</span>
          </div>
        </div>

        {/* Botão */}
        <button
          onClick={() => window.location.href = '/planos'}
          className="w-full px-6 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black rounded-xl text-sm transition-all cursor-pointer"
        >
          VER PLANOS E ASSINAR
        </button>

        <p className="text-zinc-600 text-xs">
          Dúvidas? Entre em contato pelo suporte.
        </p>
      </div>
    </div>
  );
}
