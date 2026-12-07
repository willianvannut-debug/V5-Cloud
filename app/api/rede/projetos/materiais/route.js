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

// GET — listar materiais de um projeto (BOM) com join no catálogo
export async function GET(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const projetoId = searchParams.get('projeto_id');

    if (!projetoId) return NextResponse.json({ error: 'projeto_id obrigatorio' }, { status: 400 });

    const { data, error } = await supabase
      .from('materiais_projeto')
      .select('*, materiais_rede(id, nome, tipo, marca, modelo, unidade, preco_unitario)')
      .eq('projeto_id', projetoId)
      .eq('empresa_id', empresaId)
      .order('created_at');

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST — adicionar material ao projeto
export async function POST(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const body = await request.json();
    const { projeto_id, material_id, quantidade, observacoes } = body;

    if (!projeto_id || !material_id) {
      return NextResponse.json({ error: 'projeto_id e material_id obrigatorios' }, { status: 400 });
    }

    const registro = {
      empresa_id: empresaId,
      projeto_id,
      material_id,
      quantidade: Number(quantidade) || 1,
      observacoes: observacoes?.trim() || null,
    };

    const { data, error } = await supabase
      .from('materiais_projeto')
      .insert([registro])
      .select('*, materiais_rede(id, nome, tipo, marca, modelo, unidade, preco_unitario)')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// PUT — atualizar quantidade/obs de um material no projeto
export async function PUT(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const body = await request.json();
    const { id, quantidade, observacoes } = body;

    if (!id) return NextResponse.json({ error: 'ID obrigatorio' }, { status: 400 });

    const campos = {};
    if (quantidade !== undefined) campos.quantidade = Number(quantidade);
    if (observacoes !== undefined) campos.observacoes = observacoes?.trim() || null;

    const { data, error } = await supabase
      .from('materiais_projeto')
      .update(campos)
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('*, materiais_rede(id, nome, tipo, marca, modelo, unidade, preco_unitario)')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// DELETE — remover material do projeto
export async function DELETE(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) return NextResponse.json({ error: 'ID obrigatorio' }, { status: 400 });

    const { error } = await supabase
      .from('materiais_projeto')
      .delete()
      .eq('id', id)
      .eq('empresa_id', empresaId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
