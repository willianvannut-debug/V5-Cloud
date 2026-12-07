// ================================================================================
// STATUS DA ASSINATURA / TRIAL
// app/api/assinatura/status/route.ts
// ================================================================================

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { jwtVerify } from 'jose';
import { cookies } from 'next/headers';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
);

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET_KEY);

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('v5_session')?.value;

    if (!token) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const empresaId = payload.empresaId as string;

    const { data: empresa, error } = await supabaseAdmin
      .from('empresas')
      .select('id, plano, status_assinatura, trial_inicio, trial_fim, trial_ativo, stripe_customer_id, stripe_subscription_id')
      .eq('id', empresaId)
      .single();

    if (error || !empresa) {
      return NextResponse.json({ error: 'Empresa não encontrada' }, { status: 404 });
    }

    // Calcular dias restantes do trial
    let diasRestantes = null;
    if (empresa.trial_fim) {
      const fim = new Date(empresa.trial_fim);
      const agora = new Date();
      diasRestantes = Math.max(0, Math.ceil((fim.getTime() - agora.getTime()) / (1000 * 60 * 60 * 24)));
    }

    // Verificar se o trial expirou mas status não foi atualizado
    const trialExpirado = empresa.trial_ativo && diasRestantes !== null && diasRestantes <= 0;

    if (trialExpirado) {
      await supabaseAdmin
        .from('empresas')
        .update({
          trial_ativo: false,
          status_assinatura: 'expirado',
        })
        .eq('id', empresaId);
    }

    // Determinar se tem acesso
    const statusAtual = trialExpirado ? 'expirado' : empresa.status_assinatura;
    const temAcesso = ['ativo', 'trial', 'trial_expirando'].includes(statusAtual || '') ||
                      (empresa.trial_ativo && !trialExpirado);

    return NextResponse.json({
      plano: empresa.plano,
      status: statusAtual,
      trial_ativo: empresa.trial_ativo && !trialExpirado,
      trial_fim: empresa.trial_fim,
      dias_restantes: diasRestantes,
      tem_acesso: temAcesso,
      tem_stripe: !!empresa.stripe_customer_id,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
