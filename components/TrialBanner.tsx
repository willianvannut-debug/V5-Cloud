// ================================================================================
// BANNER DE TRIAL - Mostra dias restantes e botão de assinar
// components/TrialBanner.tsx
// ================================================================================

"use client"
import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { Clock, Zap, X, CreditCard } from 'lucide-react';

export function TrialBanner() {
  const { empresa } = useAuth();
  const router = useRouter();
  const [diasRestantes, setDiasRestantes] = useState<number | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [fechado, setFechado] = useState(false);

  useEffect(() => {
    if (!empresa?.id) return;

    const verificar = async () => {
      try {
        const res = await fetch('/api/assinatura/status', { credentials: 'include' });
        if (!res.ok) return;

        const data = await res.json();
        setStatus(data.status);
        setDiasRestantes(data.dias_restantes);

        // Se expirou e não tem acesso, redirecionar
        if (!data.tem_acesso && data.status === 'expirado') {
          router.push('/trial-expirado');
        }
      } catch {
        // Silenciar - não impedir uso se a API falhar
      }
    };

    verificar();
  }, [empresa?.id, router]);

  // Não mostrar se não está em trial ou se fechou
  if (!status || !['trial', 'trial_expirando'].includes(status) || fechado) return null;

  const urgente = diasRestantes !== null && diasRestantes <= 2;
  const expirado = diasRestantes !== null && diasRestantes === 0;

  return (
    <div
      className={`
        w-full px-4 py-2.5 flex items-center justify-between gap-3 text-sm
        ${expirado
          ? 'bg-red-500/15 border-b border-red-500/30'
          : urgente
            ? 'bg-amber-500/15 border-b border-amber-500/30'
            : 'bg-emerald-500/10 border-b border-emerald-500/20'
        }
      `}
    >
      <div className="flex items-center gap-2 min-w-0">
        {expirado ? (
          <CreditCard className="w-4 h-4 text-red-400 shrink-0" />
        ) : urgente ? (
          <Clock className="w-4 h-4 text-amber-400 shrink-0" />
        ) : (
          <Zap className="w-4 h-4 text-emerald-400 shrink-0" />
        )}

        <span className={`font-medium truncate ${
          expirado ? 'text-red-300' : urgente ? 'text-amber-300' : 'text-emerald-300'
        }`}>
          {expirado
            ? 'Seu período de teste expirou. Assine para continuar usando.'
            : urgente
              ? `Seu teste gratuito acaba em ${diasRestantes} dia${diasRestantes! > 1 ? 's' : ''}!`
              : `Teste gratuito — ${diasRestantes} dias restantes`
          }
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={() => window.location.href = '/planos'}
          className={`
            px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer
            ${expirado || urgente
              ? 'bg-amber-500 hover:bg-amber-400 text-black'
              : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30'
            }
          `}
        >
          {expirado ? 'ASSINAR AGORA' : 'VER PLANOS'}
        </button>

        {!expirado && (
          <button
            onClick={() => setFechado(true)}
            className="p-1 hover:bg-white/5 rounded transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5 text-zinc-500" />
          </button>
        )}
      </div>
    </div>
  );
}
