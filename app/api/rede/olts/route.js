// ================================================================================
// ROTA DE OLTs - SUPABASE (CRUD + MULTI-TENANT)
// app/api/rede/olts/route.js
// ================================================================================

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

// GET — listar todas OLTs da empresa
export async function GET(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const { data, error } = await supabase
      .from('olts')
      .select('*')
      .eq('empresa_id', empresaId)
      .order('nome', { ascending: true });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json(data || []);
  } catch (err) {
    return NextResponse.json({ error: 'Erro interno: ' + err.message }, { status: 500 });
  }
}

// POST — criar nova OLT
export async function POST(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const body = await request.json();
    if (!body.nome) return NextResponse.json({ error: 'Nome e obrigatorio' }, { status: 400 });

    const { data, error } = await supabase
      .from('olts')
      .insert([{
        empresa_id: empresaId,
        nome: body.nome,
        marca: body.marca || null,
        modelo: body.modelo || null,
        ip_gerencia: body.ip_gerencia || null,
        localizacao: body.localizacao || null,
        lat: body.lat || null,
        lon: body.lon || null,
        total_pons: body.total_pons || 8,
        status: body.status || 'ativa',
        observacoes: body.observacoes || null,
      }])
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: 'Erro interno: ' + err.message }, { status: 500 });
  }
}

// PUT — atualizar OLT existente
export async function PUT(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const body = await request.json();
    if (!body.id) return NextResponse.json({ error: 'ID e obrigatorio' }, { status: 400 });

    const campos = {};
    if (body.nome !== undefined) campos.nome = body.nome;
    if (body.marca !== undefined) campos.marca = body.marca;
    if (body.modelo !== undefined) campos.modelo = body.modelo;
    if (body.ip_gerencia !== undefined) campos.ip_gerencia = body.ip_gerencia;
    if (body.localizacao !== undefined) campos.localizacao = body.localizacao;
    if (body.lat !== undefined) campos.lat = body.lat;
    if (body.lon !== undefined) campos.lon = body.lon;
    if (body.total_pons !== undefined) campos.total_pons = body.total_pons;
    if (body.status !== undefined) campos.status = body.status;
    if (body.observacoes !== undefined) campos.observacoes = body.observacoes;
    campos.updated_at = new Date().toISOString();

    if (Object.keys(campos).length <= 1) {
      return NextResponse.json({ error: 'Nenhum campo para atualizar' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('olts')
      .update(campos)
      .eq('id', body.id)
      .eq('empresa_id', empresaId)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: 'OLT nao encontrada' }, { status: 404 });

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: 'Erro interno: ' + err.message }, { status: 500 });
  }
}

// DELETE — remover OLT
export async function DELETE(request) {
  try {
    const empresaId = await autenticar(request);
    if (!empresaId) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'ID e obrigatorio' }, { status: 400 });

    const { error } = await supabase
      .from('olts')
      .delete()
      .eq('id', id)
      .eq('empresa_id', empresaId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ sucesso: true });
  } catch (err) {
    return NextResponse.json({ error: 'Erro interno: ' + err.message }, { status: 500 });
  }
}
