import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { jwtVerify } from 'jose';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(supabaseUrl, supabaseServiceKey);
const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET_KEY || '');

async function autenticar(request) {
  const cookie = request.cookies.get('v5_session');
  if (!cookie) return null;
  try {
    const { payload } = await jwtVerify(cookie.value, JWT_SECRET);
    return payload.empresaId;
  } catch {
    return null;
  }
}

// PUT — atualizar porta (status, cliente, sinal)
export async function PUT(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const body = await request.json();
    if (!body.id) return NextResponse.json({ error: 'id da porta obrigatorio' }, { status: 400 });

    // Buscar porta atual para saber o splitter/cto
    const { data: portaAtual, error: errBusca } = await supabase
      .from('portas_cto')
      .select('*, splitters(cto_id)')
      .eq('id', body.id)
      .eq('empresa_id', empresaId)
      .single();

    if (errBusca || !portaAtual) {
      return NextResponse.json({ error: 'Porta nao encontrada' }, { status: 404 });
    }

    const ctoId = portaAtual.splitters?.cto_id;

    // Montar campos de update
    const campos = { updated_at: new Date().toISOString() };
    if (body.status !== undefined) campos.status = body.status;
    if (body.potencia_sinal !== undefined) campos.potencia_sinal = body.potencia_sinal;
    if (body.observacoes !== undefined) campos.observacoes = body.observacoes || null;

    // Lógica de vinculação cliente <-> porta
    const estaOcupando = body.status === 'ocupada' && body.cliente_id;
    const estaLiberando = body.status === 'livre';

    if (estaOcupando) {
      campos.cliente_id = body.cliente_id;

      // Se esse cliente já está em outra porta, liberar a porta antiga
      if (portaAtual.cliente_id && portaAtual.cliente_id !== body.cliente_id) {
        // Nada a fazer, a porta atual será sobrescrita
      }

      // Verificar se o cliente já está vinculado a outra porta
      const { data: outraPorta } = await supabase
        .from('portas_cto')
        .select('id')
        .eq('cliente_id', body.cliente_id)
        .neq('id', body.id)
        .maybeSingle();

      if (outraPorta) {
        // Liberar porta anterior do cliente
        await supabase
          .from('portas_cto')
          .update({ status: 'livre', cliente_id: null, updated_at: new Date().toISOString() })
          .eq('id', outraPorta.id);
      }

      // Atualizar cliente com cto_id e porta_id
      await supabase
        .from('clientes')
        .update({ cto_id: ctoId, porta_id: body.id })
        .eq('id', body.cliente_id)
        .eq('empresa_id', empresaId);

    } else if (estaLiberando) {
      // Limpar vinculação do cliente atual
      if (portaAtual.cliente_id) {
        await supabase
          .from('clientes')
          .update({ cto_id: null, porta_id: null })
          .eq('id', portaAtual.cliente_id)
          .eq('empresa_id', empresaId);
      }
      campos.cliente_id = null;

    } else if (body.cliente_id !== undefined) {
      campos.cliente_id = body.cliente_id;
    }

    // Atualizar porta
    const { data, error } = await supabase
      .from('portas_cto')
      .update(campos)
      .eq('id', body.id)
      .eq('empresa_id', empresaId)
      .select('*')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ sucesso: true, porta: data });
  } catch (err) {
    return NextResponse.json({ error: 'Erro interno: ' + err.message }, { status: 500 });
  }
}
