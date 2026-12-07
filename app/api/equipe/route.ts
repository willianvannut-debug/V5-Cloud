// ================================================================================
// 👥 ROTA DE EQUIPE - SUPABASE (SERVICE ROLE + ISOLAMENTO POR EMPRESA)
// app/api/equipe/route.ts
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
  if (!secret) throw new Error('JWT_SECRET_KEY não está configurada.');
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
      email: payload.email as string,
      id: payload.id as string,
      empresaId: payload.empresaId as string,
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// GET /api/equipe — retorna membros com métricas de OS e avaliações
// ---------------------------------------------------------------------------
export async function GET(req: NextRequest) {
  const usuario = await getUsuarioLogado();
  if (!usuario) {
    return NextResponse.json({ erro: 'Não autorizado' }, { status: 401 });
  }
  if (!supabase) {
    return NextResponse.json({ erro: 'Supabase não configurado' }, { status: 500 });
  }

  const empresaId = usuario.empresaId;

  try {
    // 1. Buscar todos os operadores da empresa
    const { data: operadores, error: errOp } = await supabase
      .from('operadores')
      .select('id, nome, email, role, criado_em')
      .eq('empresa_id', empresaId)
      .order('criado_em', { ascending: true });

    if (errOp) throw errOp;
    if (!operadores || operadores.length === 0) {
      return NextResponse.json({ membros: [] });
    }

    // 2. Buscar avaliações agregadas por tecnico_id
    const { data: avaliacoes, error: errAv } = await supabase
      .from('avaliacoes_tecnico')
      .select('tecnico_id, nota')
      .eq('empresa_id', empresaId);

    if (errAv) throw errAv;

    // Agrupar avaliações por tecnico_id
    const avalMap: Record<string, { total: number; soma: number; notas: number[] }> = {};
    for (const av of avaliacoes || []) {
      if (!avalMap[av.tecnico_id]) {
        avalMap[av.tecnico_id] = { total: 0, soma: 0, notas: [] };
      }
      avalMap[av.tecnico_id].total++;
      avalMap[av.tecnico_id].soma += av.nota;
      avalMap[av.tecnico_id].notas.push(av.nota);
    }

    // 3. Buscar contagem de OS por tecnico_id
    const { data: osData, error: errOs } = await supabase
      .from('ordens_servico')
      .select('tecnico_id, status')
      .eq('empresa_id', empresaId);

    if (errOs) throw errOs;

    // Agrupar OS por tecnico_id
    const osMap: Record<string, { total: number; concluidas: number; abertas: number; canceladas: number }> = {};
    for (const os of osData || []) {
      if (!os.tecnico_id) continue;
      if (!osMap[os.tecnico_id]) {
        osMap[os.tecnico_id] = { total: 0, concluidas: 0, abertas: 0, canceladas: 0 };
      }
      osMap[os.tecnico_id].total++;
      const s = String(os.status).toLowerCase();
      if (s === 'concluida') osMap[os.tecnico_id].concluidas++;
      else if (s === 'cancelada') osMap[os.tecnico_id].canceladas++;
      else osMap[os.tecnico_id].abertas++;
    }

    // 4. Montar resultado
    const membros = operadores.map((op) => {
      const aval = avalMap[op.id] || { total: 0, soma: 0, notas: [] };
      const os = osMap[op.id] || { total: 0, concluidas: 0, abertas: 0, canceladas: 0 };
      const media = aval.total > 0 ? Math.round((aval.soma / aval.total) * 10) / 10 : null;

      return {
        id: op.id,
        nome: op.nome,
        email: op.email,
        role: op.role,
        criado_em: op.criado_em,
        avaliacoes: {
          media,
          total: aval.total,
          distribuicao: {
            5: aval.notas.filter((n) => n === 5).length,
            4: aval.notas.filter((n) => n === 4).length,
            3: aval.notas.filter((n) => n === 3).length,
            2: aval.notas.filter((n) => n === 2).length,
            1: aval.notas.filter((n) => n === 1).length,
          },
        },
        os: {
          total: os.total,
          concluidas: os.concluidas,
          abertas: os.abertas,
          canceladas: os.canceladas,
        },
      };
    });

    return NextResponse.json({ membros });
  } catch (err: any) {
    console.error('[EQUIPE] Erro:', err);
    return NextResponse.json({ erro: err.message || 'Erro interno' }, { status: 500 });
  }
}
