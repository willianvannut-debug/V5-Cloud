// ================================================================================
// CHECKOUT STRIPE COM TRIAL DE 7 DIAS
// app/api/stripe/checkout/route.ts
// ================================================================================

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2024-06-20',
});

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
);

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET_KEY);

export async function POST(request: NextRequest) {
  try {
    // 1. Validar sessão
    const cookieStore = await cookies();
    const token = cookieStore.get('v5_session')?.value;

    if (!token) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const empresaId = payload.empresaId as string;

    if (!empresaId) {
      return NextResponse.json({ error: 'Sessão inválida' }, { status: 400 });
    }

    // 2. Buscar empresa
    const { data: empresa, error } = await supabaseAdmin
      .from('empresas')
      .select('id, nome_empresa, nome_fantasia, email, stripe_customer_id, stripe_subscription_id, plano')
      .eq('id', empresaId)
      .single();

    if (error || !empresa) {
      return NextResponse.json({ error: 'Empresa não encontrada' }, { status: 404 });
    }

    // 3. Pegar dados do body
    const body = await request.json();
    const { priceId, plano } = body;

    if (!priceId) {
      return NextResponse.json({ error: 'Price ID obrigatório' }, { status: 400 });
    }

    // 4. Criar ou buscar customer no Stripe
    let customerId = empresa.stripe_customer_id;

    if (!customerId) {
      const customer = await stripe.customers.create({
        email: empresa.email || undefined,
        name: empresa.nome_fantasia || empresa.nome_empresa || undefined,
        metadata: {
          empresaId: empresa.id,
        },
      });

      customerId = customer.id;

      // Salvar no banco
      await supabaseAdmin
        .from('empresas')
        .update({ stripe_customer_id: customerId })
        .eq('id', empresaId);
    }

    // 5. Verificar se já tem subscription ativa
    if (empresa.stripe_subscription_id) {
      try {
        const existingSub = await stripe.subscriptions.retrieve(empresa.stripe_subscription_id);
        if (['active', 'trialing'].includes(existingSub.status)) {
          return NextResponse.json({
            error: 'Já existe uma assinatura ativa. Use a página de upgrade.',
          }, { status: 400 });
        }
      } catch {
        // Subscription não existe mais, pode criar nova
      }
    }

    // 6. Criar Checkout Session com trial de 7 dias
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ['card'],
      mode: 'subscription',
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      subscription_data: {
        trial_period_days: 7,
        metadata: {
          empresaId: empresaId,
          plano: plano || 'essencial',
        },
      },
      metadata: {
        empresaId: empresaId,
        tipo: 'assinatura',
        plano: plano || 'essencial',
      },
      success_url: `${baseUrl}/dashboard?assinatura=sucesso`,
      cancel_url: `${baseUrl}/planos?cancelado=true`,
      allow_promotion_codes: true,
    });

    return NextResponse.json({ url: session.url }, { status: 200 });
  } catch (error: any) {
    console.error('Erro no checkout:', error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
