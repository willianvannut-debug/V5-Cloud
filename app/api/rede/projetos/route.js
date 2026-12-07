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

export async function GET(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const { data, error } = await supabase
      .from('projetos_rede')
      .select('*')
      .eq('empresa_id', empresaId)
      .order('created_at', { ascending: false });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const body = await request.json();
    const { nome, descricao, status, cor } = body;

    if (!nome || !nome.trim()) {
      return NextResponse.json({ error: 'Nome do projeto e obrigatorio' }, { status: 400 });
    }

    const { responsavel } = body;
    const registro = {
      empresa_id: empresaId,
      nome: nome.trim(),
      descricao: descricao?.trim() || null,
      status: status || 'planejamento',
      cor: cor || '#3B82F6',
      responsavel: responsavel?.trim() || null,
    };

    const { data, error } = await supabase
      .from('projetos_rede')
      .insert([registro])
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const body = await request.json();
    const { id, ...campos } = body;

    if (!id) return NextResponse.json({ error: 'ID do projeto e obrigatorio' }, { status: 400 });

    if (campos.nome) campos.nome = campos.nome.trim();
    if (campos.descricao) campos.descricao = campos.descricao.trim();
    campos.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('projetos_rede')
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

export async function DELETE(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) return NextResponse.json({ error: 'ID do projeto e obrigatorio' }, { status: 400 });

    const { error } = await supabase
      .from('projetos_rede')
      .delete()
      .eq('id', id)
      .eq('empresa_id', empresaId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
