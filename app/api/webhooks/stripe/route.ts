// ================================================================================
// WEBHOOK DO STRIPE - GERENCIA TRIAL, ASSINATURAS E PAGAMENTOS
// app/api/webhooks/stripe/route.ts
// ================================================================================

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2024-06-20',
});

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
);

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json({ error: 'Sem assinatura' }, { status: 400 });
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err: any) {
    console.error('Erro ao verificar webhook:', err.message);
    return NextResponse.json({ error: 'Webhook inválido' }, { status: 400 });
  }

  try {
    switch (event.type) {
      // =============================================
      // TRIAL INICIADO (subscription criada com trial)
      // =============================================
      case 'customer.subscription.created': {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = subscription.customer as string;
        const empresaId = subscription.metadata?.empresaId;

        if (!empresaId) {
          // Tentar encontrar pelo stripe_customer_id
          const { data: empresa } = await supabaseAdmin
            .from('empresas')
            .select('id')
            .eq('stripe_customer_id', customerId)
            .single();

          if (empresa) {
            await atualizarEmpresa(empresa.id, subscription);
          }
        } else {
          await atualizarEmpresa(empresaId, subscription);
        }
        break;
      }

      // =============================================
      // ASSINATURA ATUALIZADA (trial->ativa, upgrade, etc)
      // =============================================
      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = subscription.customer as string;

        const { data: empresa } = await supabaseAdmin
          .from('empresas')
          .select('id')
          .eq('stripe_customer_id', customerId)
          .single();

        if (empresa) {
          await atualizarEmpresa(empresa.id, subscription);
        }
        break;
      }

      // =============================================
      // ASSINATURA CANCELADA
      // =============================================
      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = subscription.customer as string;

        const { data: empresa } = await supabaseAdmin
          .from('empresas')
          .select('id')
          .eq('stripe_customer_id', customerId)
          .single();

        if (empresa) {
          await supabaseAdmin
            .from('empresas')
            .update({
              status_assinatura: 'cancelado',
              trial_ativo: false,
              stripe_subscription_id: subscription.id,
            })
            .eq('id', empresa.id);
        }
        break;
      }

      // =============================================
      // PAGAMENTO CONFIRMADO
      // =============================================
      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = invoice.customer as string;

        const { data: empresa } = await supabaseAdmin
          .from('empresas')
          .select('id')
          .eq('stripe_customer_id', customerId)
          .single();

        if (empresa) {
          await supabaseAdmin
            .from('empresas')
            .update({ status_assinatura: 'ativo' })
            .eq('id', empresa.id);
        }
        break;
      }

      // =============================================
      // PAGAMENTO FALHOU
      // =============================================
      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = invoice.customer as string;

        const { data: empresa } = await supabaseAdmin
          .from('empresas')
          .select('id')
          .eq('stripe_customer_id', customerId)
          .single();

        if (empresa) {
          await supabaseAdmin
            .from('empresas')
            .update({ status_assinatura: 'pagamento_falhou' })
            .eq('id', empresa.id);
        }
        break;
      }

      // =============================================
      // TRIAL VAI EXPIRAR (3 dias antes)
      // =============================================
      case 'customer.subscription.trial_will_end': {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = subscription.customer as string;

        const { data: empresa } = await supabaseAdmin
          .from('empresas')
          .select('id')
          .eq('stripe_customer_id', customerId)
          .single();

        if (empresa) {
          // Marcar que o trial está acabando (pode usar pra mostrar alerta urgente)
          await supabaseAdmin
            .from('empresas')
            .update({ status_assinatura: 'trial_expirando' })
            .eq('id', empresa.id);
        }
        break;
      }
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error: any) {
    console.error('Erro ao processar webhook:', error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// =============================================
// HELPER: Atualizar empresa com dados da subscription
// =============================================
async function atualizarEmpresa(empresaId: string, subscription: Stripe.Subscription) {
  const trialEnd = subscription.trial_end
    ? new Date(subscription.trial_end * 1000).toISOString()
    : null;

  const trialStart = subscription.trial_start
    ? new Date(subscription.trial_start * 1000).toISOString()
    : null;

  const isTrialing = subscription.status === 'trialing';
  const isActive = subscription.status === 'active';

  let statusAssinatura = 'inativo';
  if (isTrialing) statusAssinatura = 'trial';
  else if (isActive) statusAssinatura = 'ativo';
  else if (subscription.status === 'past_due') statusAssinatura = 'pagamento_falhou';
  else if (subscription.status === 'canceled') statusAssinatura = 'cancelado';

  await supabaseAdmin
    .from('empresas')
    .update({
      stripe_subscription_id: subscription.id,
      trial_inicio: trialStart,
      trial_fim: trialEnd,
      trial_ativo: isTrialing,
      status_assinatura: statusAssinatura,
    })
    .eq('id', empresaId);
}
