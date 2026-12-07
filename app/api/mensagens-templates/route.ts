import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { createClient } from '@supabase/supabase-js';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET_KEY);

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
);

const TEMPLATE_PADRAO = `Olá {nome}!

Segue sua fatura:

📋 {descricao}
💰 Valor: *{valor}*
📅 Vencimento: {vencimento}
💳 Forma: {tipo}
{link_pagamento}

Em caso de duvidas, entre em contato.
Obrigado! 🙏`;

async function getEmpresaId(request: NextRequest) {
  const cookieSessao = request.cookies.get('v5_session');
  if (!cookieSessao?.value) return null;
  try {
    const { payload } = await jwtVerify(cookieSessao.value, JWT_SECRET);
    return (payload as any).empresaId as string;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const empresaId = await getEmpresaId(request);
  if (!empresaId) {
    return NextResponse.json({ erro: 'Não autorizado' }, { status: 401 });
  }

  const tipo = request.nextUrl.searchParams.get('tipo') || 'whatsapp_boleto';

  const { data, error } = await supabaseAdmin
    .from('mensagens_templates')
    .select('*')
    .eq('empresa_id', empresaId)
    .eq('tipo', tipo)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ erro: error.message }, { status: 500 });
  }

  return NextResponse.json({
    template: data?.template || TEMPLATE_PADRAO,
    salvo: !!data
  });
}

export async function PUT(request: NextRequest) {
  const empresaId = await getEmpresaId(request);
  if (!empresaId) {
    return NextResponse.json({ erro: 'Não autorizado' }, { status: 401 });
  }

  const body = await request.json();
  const { template, tipo = 'whatsapp_boleto' } = body;

  if (!template) {
    return NextResponse.json({ erro: 'Template é obrigatório' }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from('mensagens_templates')
    .upsert(
      {
        empresa_id: empresaId,
        tipo,
        template,
        updated_at: new Date().toISOString()
      },
      { onConflict: 'empresa_id,tipo' }
    );

  if (error) {
    console.error('Erro upsert mensagens_templates:', error);
    return NextResponse.json({ erro: error.message }, { status: 500 });
  }

  return NextResponse.json({ sucesso: true });
}
