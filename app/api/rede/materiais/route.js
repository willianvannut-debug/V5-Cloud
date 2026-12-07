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

// GET — listar materiais do catálogo
export async function GET(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const { data, error } = await supabase
      .from('materiais_rede')
      .select('*')
      .eq('empresa_id', empresaId)
      .order('tipo')
      .order('nome');

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST — cadastrar material
export async function POST(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const body = await request.json();
    const { nome, tipo, marca, modelo, unidade, preco_unitario, estoque } = body;

    if (!nome?.trim() || !tipo) {
      return NextResponse.json({ error: 'Nome e tipo sao obrigatorios' }, { status: 400 });
    }

    const registro = {
      empresa_id: empresaId,
      nome: nome.trim(),
      tipo,
      marca: marca?.trim() || null,
      modelo: modelo?.trim() || null,
      unidade: unidade || 'un',
      preco_unitario: Number(preco_unitario) || 0,
      estoque: Number(estoque) || 0,
    };

    const { data, error } = await supabase
      .from('materiais_rede')
      .insert([registro])
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// PUT — atualizar material
export async function PUT(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const body = await request.json();
    const { id, ...campos } = body;

    if (!id) return NextResponse.json({ error: 'ID obrigatorio' }, { status: 400 });

    if (campos.nome) campos.nome = campos.nome.trim();
    if (campos.marca) campos.marca = campos.marca.trim();
    if (campos.modelo) campos.modelo = campos.modelo.trim();
    if (campos.preco_unitario !== undefined) campos.preco_unitario = Number(campos.preco_unitario);
    if (campos.estoque !== undefined) campos.estoque = Number(campos.estoque);
    campos.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('materiais_rede')
      .update(campos)
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// DELETE — remover material
export async function DELETE(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) return NextResponse.json({ error: 'ID obrigatorio' }, { status: 400 });

    const { error } = await supabase
      .from('materiais_rede')
      .delete()
      .eq('id', id)
      .eq('empresa_id', empresaId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
