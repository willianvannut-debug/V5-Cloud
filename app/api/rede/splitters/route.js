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

// GET — listar splitters de uma CTO (query param cto_id)
export async function GET(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const ctoId = searchParams.get('cto_id');
    if (!ctoId) return NextResponse.json({ error: 'cto_id obrigatorio' }, { status: 400 });

    const { data, error } = await supabase
      .from('splitters')
      .select('*, portas_cto(*, clientes(id, nome))')
      .eq('empresa_id', empresaId)
      .eq('cto_id', ctoId)
      .order('created_at');

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json(data || []);
  } catch (err) {
    return NextResponse.json({ error: 'Erro interno: ' + err.message }, { status: 500 });
  }
}

// POST — criar splitter + gerar portas automaticamente
export async function POST(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const body = await request.json();
    if (!body.cto_id || !body.tipo) {
      return NextResponse.json({ error: 'cto_id e tipo sao obrigatorios' }, { status: 400 });
    }

    // Criar splitter
    const { data: splitter, error: errSplitter } = await supabase
      .from('splitters')
      .insert({
        empresa_id: empresaId,
        cto_id: body.cto_id,
        tipo: body.tipo,
        nome: body.nome || null,
        balanceado: body.balanceado !== false,
        nivel: body.nivel || 'primario',
        observacoes: body.observacoes || null,
      })
      .select()
      .single();

    if (errSplitter) return NextResponse.json({ sucesso: false, erro: errSplitter.message }, { status: 500 });

    // Gerar portas automaticamente
    const portCount = parseInt(body.tipo.split(':')[1]) || 8;
    const portas = Array.from({ length: portCount }, (_, i) => ({
      empresa_id: empresaId,
      splitter_id: splitter.id,
      numero: i + 1,
      status: 'livre',
    }));

    const { error: errPortas } = await supabase.from('portas_cto').insert(portas);
    if (errPortas) {
      // Rollback: apagar splitter se portas falharam
      await supabase.from('splitters').delete().eq('id', splitter.id);
      return NextResponse.json({ sucesso: false, erro: 'Erro ao criar portas: ' + errPortas.message }, { status: 500 });
    }

    // Retornar splitter com portas
    const { data: completo } = await supabase
      .from('splitters')
      .select('*, portas_cto(*, clientes(id, nome))')
      .eq('id', splitter.id)
      .single();

    return NextResponse.json({ sucesso: true, dados: completo }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ sucesso: false, erro: 'Erro interno: ' + err.message }, { status: 500 });
  }
}

// PUT — atualizar splitter
export async function PUT(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const body = await request.json();
    if (!body.id) return NextResponse.json({ error: 'id obrigatorio' }, { status: 400 });

    const campos = {};
    if (body.tipo !== undefined) campos.tipo = body.tipo;
    if (body.balanceado !== undefined) campos.balanceado = body.balanceado;
    if (body.nivel !== undefined) campos.nivel = body.nivel;
    if (body.observacoes !== undefined) campos.observacoes = body.observacoes;

    const { data, error } = await supabase
      .from('splitters')
      .update(campos)
      .eq('id', body.id)
      .eq('empresa_id', empresaId)
      .select('*, portas_cto(*, clientes(id, nome))')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: 'Erro interno: ' + err.message }, { status: 500 });
  }
}

// DELETE — remover splitter (cascade deleta portas)
export async function DELETE(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'id obrigatorio' }, { status: 400 });

    // Verificar se há portas ocupadas antes de deletar
    const { data: portasOcupadas } = await supabase
      .from('portas_cto')
      .select('id')
      .eq('splitter_id', id)
      .eq('status', 'ocupada');

    if (portasOcupadas && portasOcupadas.length > 0) {
      return NextResponse.json(
        { error: `Nao e possivel excluir: ${portasOcupadas.length} porta(s) ocupada(s)` },
        { status: 409 }
      );
    }

    const { error } = await supabase
      .from('splitters')
      .delete()
      .eq('id', id)
      .eq('empresa_id', empresaId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: 'Erro interno: ' + err.message }, { status: 500 });
  }
}
