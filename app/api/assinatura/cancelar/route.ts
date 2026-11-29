// ================================================================================
// 🚫 ROTA DE CANCELAMENTO DE ASSINATURA - STRIPE (CANCEL AT PERIOD END)
// app/api/assinatura/cancelar/route.ts
// ================================================================================

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import Stripe from 'stripe';
import { logger } from '@/lib/logger';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2024-06-20',
});

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET_KEY);

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
);

export async function POST(request: NextRequest) {
  try {
    // 1. Validar sessão
    const cookieStore = await cookies();
    const token = cookieStore.get('v5_session')?.value;

    if (!token) {
      return NextResponse.json(
        { sucesso: false, mensagem: 'Não autenticado.' },
        { status: 401 }
      );
    }

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const empresaId = payload.empresaId as string || payload.empresa_id as string;
    const operadorEmail = String(payload.email || 'desconhecido');
    const operadorId = String(payload.sub || payload.id || payload.operador_id || '');

    if (!empresaId) {
      return NextResponse.json(
        { sucesso: false, mensagem: 'Sessão inválida: empresa não encontrada.' },
        { status: 400 }
      );
    }

    // 2. Verificar que o operador é gerente
    const { data: operador } = await supabaseAdmin
      .from('operadores')
      .select('role')
      .eq('id', operadorId)
      .maybeSingle();

    if (!operador || operador.role !== 'gerente') {
      return NextResponse.json(
        { sucesso: false, mensagem: 'Apenas o gerente pode cancelar a assinatura.' },
        { status: 403 }
      );
    }

    // 3. Validar corpo da requisição (confirmações)
    const body = await request.json();
    const { confirmacoes, fraseConfirmacao } = body;

    if (!confirmacoes || !Array.isArray(confirmacoes) || confirmacoes.length < 4) {
      return NextResponse.json(
        { sucesso: false, mensagem: 'Todas as confirmações são obrigatórias.' },
        { status: 400 }
      );
    }

    const fraseEsperada = 'CANCELAR MINHA ASSINATURA';
    if (!fraseConfirmacao || fraseConfirmacao.trim().toUpperCase() !== fraseEsperada) {
      return NextResponse.json(
        { sucesso: false, mensagem: 'A frase de confirmação não confere.' },
        { status: 400 }
      );
    }

    // 4. Buscar dados da empresa no Supabase
    const { data: empresa, error: errEmpresa } = await supabaseAdmin
      .from('empresas')
      .select('stripe_customer_id, plano, nome_empresa, status_assinatura')
      .eq('id', empresaId)
      .single();

    if (errEmpresa || !empresa) {
      return NextResponse.json(
        { sucesso: false, mensagem: 'Empresa não encontrada.' },
        { status: 404 }
      );
    }

    if (!empresa.stripe_customer_id) {
      return NextResponse.json(
        { sucesso: false, mensagem: 'Esta empresa não possui uma assinatura Stripe vinculada.' },
        { status: 400 }
      );
    }

    if (empresa.status_assinatura === 'cancelada') {
      return NextResponse.json(
        { sucesso: false, mensagem: 'A assinatura já está cancelada.' },
        { status: 400 }
      );
    }

    // 5. Buscar a assinatura ativa no Stripe
    const subscriptions = await stripe.subscriptions.list({
      customer: empresa.stripe_customer_id,
      status: 'active',
      limit: 1,
    });

    if (subscriptions.data.length === 0) {
      // Tentar buscar assinaturas com status "trialing" também
      const trialSubs = await stripe.subscriptions.list({
        customer: empresa.stripe_customer_id,
        status: 'trialing',
        limit: 1,
      });

      if (trialSubs.data.length === 0) {
        return NextResponse.json(
          { sucesso: false, mensagem: 'Nenhuma assinatura ativa encontrada no Stripe.' },
          { status: 404 }
        );
      }

      subscriptions.data = trialSubs.data;
    }

    const assinatura = subscriptions.data[0];

    // 6. Cancelar no final do período (não imediatamente)
    const assinaturaAtualizada = await stripe.subscriptions.update(assinatura.id, {
      cancel_at_period_end: true,
    }) as any;

    const dataFimPeriodo = new Date((assinaturaAtualizada.current_period_end || 0) * 1000);
    const dataFimFormatada = dataFimPeriodo.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });

    // 7. Atualizar status no Supabase
    await supabaseAdmin
      .from('empresas')
      .update({ status_assinatura: 'cancelamento_agendado' })
      .eq('id', empresaId);

    // 8. Log de auditoria
    const ip = request.headers.get('x-forwarded-for') || '127.0.0.1';
    await logger.info('ASSINATURA_CANCELAMENTO_AGENDADO', 'sistema',
      `Cancelamento agendado por [${operadorEmail}] ➔ Plano: ${empresa.plano?.toUpperCase()} | Empresa: ${empresa.nome_empresa} | Acesso até: ${dataFimFormatada}`,
      {
        empresaId,
        operadorId,
        operadorEmail,
        ip,
        auditoria: {
          responsavel: operadorEmail,
          planoAnterior: empresa.plano,
          dataFimAcesso: dataFimFormatada,
          stripeSubscriptionId: assinatura.id,
        },
      }
    );

    return NextResponse.json({
      sucesso: true,
      mensagem: `Cancelamento agendado com sucesso. Você terá acesso até ${dataFimFormatada}.`,
      dataFimAcesso: dataFimFormatada,
    });

  } catch (error: any) {
    console.error('❌ Erro ao cancelar assinatura:', error.message);
    return NextResponse.json(
      { sucesso: false, mensagem: error.message || 'Erro interno ao processar o cancelamento.' },
      { status: 500 }
    );
  }
}
