// ================================================================================
// ⭐ AVALIAÇÕES DO CLIENTE PELO TÉCNICO (mútuo, igual Uber)
// app/api/avaliacoes-cliente/route.ts
// ================================================================================

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { jwtVerify } from 'jose';
import { cookies } from 'next/headers';

// ---------------------------------------------------------------------------
// Supabase
// ---------------------------------------------------------------------------
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase =
  supabaseUrl && supabaseServiceKey
    ? createClient(supabaseUrl, supabaseServiceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

// ---------------------------------------------------------------------------
// JWT
// ---------------------------------------------------------------------------
function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET_KEY;
  if (!secret) throw new Error('JWT_SECRET_KEY não configurada.');
  return new TextEncoder().encode(secret);
}

type UsuarioLogado = { email: string; id: string; empresaId: string };

async function getUsuarioLogado(): Promise<UsuarioLogado | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('v5_session')?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, getJwtSecret());
    return {
      email: String(payload.email || ''),
      id: String(payload.sub || payload.id || payload.operador_id || ''),
      empresaId: String(payload.empresa_id || payload.empresaId || ''),
    };
  } catch {
    return null;
  }
}

const naoAutorizado = () =>
  NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

// ---------------------------------------------------------------------------
// POST — Técnico avalia o cliente
// ---------------------------------------------------------------------------
export async function POST(req: NextRequest) {
  if (!supabase) return NextResponse.json({ error: 'DB indisponível' }, { status: 500 });

  const usuario = await getUsuarioLogado();
  if (!usuario) return naoAutorizado();

  try {
    const body = await req.json();
    const { ordem_servico_id, nota, comentario } = body;

    if (!ordem_servico_id || !nota || nota < 1 || nota > 5) {
      return NextResponse.json({ error: 'Dados inválidos. Nota deve ser de 1 a 5.' }, { status: 400 });
    }

    // Buscar a OS para pegar o cliente_id e validar que pertence à empresa
    const { data: os, error: osErr } = await supabase
      .from('ordens_servico')
      .select('id, cliente_id, empresa_id')
      .eq('id', ordem_servico_id)
      .eq('empresa_id', usuario.empresaId)
      .single();

    if (osErr || !os) {
      return NextResponse.json({ error: 'OS não encontrada.' }, { status: 404 });
    }

    // Inserir avaliação (upsert pelo índice único ordem_servico_id + tecnico_id)
    const { data, error } = await supabase
      .from('avaliacoes_cliente')
      .upsert(
        {
          empresa_id: usuario.empresaId,
          ordem_servico_id,
          cliente_id: os.cliente_id,
          tecnico_id: usuario.id,
          nota,
          comentario: comentario || null,
        },
        { onConflict: 'ordem_servico_id,tecnico_id' }
      )
      .select()
      .single();

    if (error) {
      console.error('Erro ao salvar avaliação do cliente:', error);
      return NextResponse.json({ error: 'Erro ao salvar avaliação.' }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (e) {
    console.error('Erro na rota avaliacoes-cliente:', e);
    return NextResponse.json({ error: 'Erro interno.' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// GET — Buscar avaliações de um cliente (para exibir na área da empresa)
// ---------------------------------------------------------------------------
export async function GET(req: NextRequest) {
  if (!supabase) return NextResponse.json({ error: 'DB indisponível' }, { status: 500 });

  const usuario = await getUsuarioLogado();
  if (!usuario) return naoAutorizado();

  const { searchParams } = new URL(req.url);
  const clienteId = searchParams.get('cliente_id');

  try {
    let query = supabase
      .from('avaliacoes_cliente')
      .select('id, nota, comentario, created_at, tecnico_id, cliente_id, ordem_servico_id')
      .eq('empresa_id', usuario.empresaId)
      .order('created_at', { ascending: false });

    if (clienteId) {
      query = query.eq('cliente_id', clienteId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Erro ao buscar avaliações:', error);
      return NextResponse.json({ error: 'Erro ao buscar avaliações.' }, { status: 500 });
    }

    return NextResponse.json(data || []);
  } catch (e) {
    console.error('Erro na rota avaliacoes-cliente GET:', e);
    return NextResponse.json({ error: 'Erro interno.' }, { status: 500 });
  }
}
