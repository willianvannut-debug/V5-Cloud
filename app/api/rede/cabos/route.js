import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { jwtVerify } from 'jose';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(supabaseUrl, supabaseServiceKey);
const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET_KEY || '');

async function getEmpresaId(request) {
  const cookie = request.cookies.get('v5_session');
  if (!cookie) return null;
  try {
    const { payload } = await jwtVerify(cookie.value, JWT_SECRET);
    return payload.empresaId;
  } catch {
    return null;
  }
}

// GET - Listar cabos de fibra (opcionalmente filtrar por projeto_id)
export async function GET(request) {
  try {
    const empresaId = await getEmpresaId(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const projetoId = searchParams.get('projeto_id');

    let query = supabase
      .from('cabos_fibra')
      .select('*')
      .eq('empresa_id', empresaId)
      .order('created_at', { ascending: false });

    if (projetoId) {
      query = query.eq('projeto_id', projetoId);
    }

    const { data, error } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json(data || []);
  } catch (err) {
    return NextResponse.json({ error: 'Erro interno: ' + err.message }, { status: 500 });
  }
}

// POST - Criar cabo de fibra
export async function POST(request) {
  try {
    const empresaId = await getEmpresaId(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const body = await request.json();
    if (!body.nome) return NextResponse.json({ error: 'Nome e obrigatorio' }, { status: 400 });
    if (!body.coordenadas || !Array.isArray(body.coordenadas) || body.coordenadas.length < 2) {
      return NextResponse.json({ error: 'Coordenadas devem ter pelo menos 2 pontos' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('cabos_fibra')
      .insert({
        empresa_id: empresaId,
        projeto_id: body.projeto_id || null,
        nome: body.nome.trim(),
        tipo: body.tipo || 'drop',
        fibras: body.fibras || 2,
        metragem: body.metragem || null,
        cor: body.cor || '#FF6B00',
        coordenadas: body.coordenadas,
        origem_tipo: body.origem_tipo || null,
        origem_id: body.origem_id || null,
        destino_tipo: body.destino_tipo || null,
        destino_id: body.destino_id || null,
        status: body.status || 'ativo',
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: 'Erro interno: ' + err.message }, { status: 500 });
  }
}

// PUT - Atualizar cabo de fibra
export async function PUT(request) {
  try {
    const empresaId = await getEmpresaId(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const body = await request.json();
    if (!body.id) return NextResponse.json({ error: 'ID e obrigatorio' }, { status: 400 });

    const updateData = {};
    if (body.nome !== undefined) updateData.nome = body.nome.trim();
    if (body.tipo !== undefined) updateData.tipo = body.tipo;
    if (body.fibras !== undefined) updateData.fibras = body.fibras;
    if (body.metragem !== undefined) updateData.metragem = body.metragem;
    if (body.cor !== undefined) updateData.cor = body.cor;
    if (body.coordenadas !== undefined) updateData.coordenadas = body.coordenadas;
    if (body.projeto_id !== undefined) updateData.projeto_id = body.projeto_id || null;
    if (body.origem_tipo !== undefined) updateData.origem_tipo = body.origem_tipo;
    if (body.origem_id !== undefined) updateData.origem_id = body.origem_id;
    if (body.destino_tipo !== undefined) updateData.destino_tipo = body.destino_tipo;
    if (body.destino_id !== undefined) updateData.destino_id = body.destino_id;
    if (body.status !== undefined) updateData.status = body.status;

    const { data, error } = await supabase
      .from('cabos_fibra')
      .update(updateData)
      .eq('id', body.id)
      .eq('empresa_id', empresaId)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: 'Cabo nao encontrado' }, { status: 404 });

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: 'Erro interno: ' + err.message }, { status: 500 });
  }
}

// DELETE - Remover cabo de fibra
export async function DELETE(request) {
  try {
    const empresaId = await getEmpresaId(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'ID e obrigatorio' }, { status: 400 });

    const { error } = await supabase
      .from('cabos_fibra')
      .delete()
      .eq('id', id)
      .eq('empresa_id', empresaId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: 'Erro interno: ' + err.message }, { status: 500 });
  }
}
