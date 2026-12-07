// ================================================================================
// 📊 ROTA DE RELATÓRIOS - SUPABASE (SERVICE ROLE + ISOLAMENTO POR EMPRESA)
// app/api/relatorios/route.ts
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
// GET /api/relatorios?tipo=clientes|os|avaliacoes|leads&dataInicio=&dataFim=&formato=json|csv
// ---------------------------------------------------------------------------
export async function GET(req: NextRequest) {
  const usuario = await getUsuarioLogado();
  if (!usuario) {
    return NextResponse.json({ erro: 'Não autorizado' }, { status: 401 });
  }
  if (!supabase) {
    return NextResponse.json({ erro: 'Supabase não configurado' }, { status: 500 });
  }

  const { searchParams } = new URL(req.url);
  const tipo = searchParams.get('tipo') || 'clientes';
  const dataInicio = searchParams.get('dataInicio') || '';
  const dataFim = searchParams.get('dataFim') || '';
  const formato = searchParams.get('formato') || 'json';

  const empresaId = usuario.empresaId;

  try {
    let dados: any[] = [];
    let colunas: string[] = [];

    switch (tipo) {
      case 'clientes': {
        let query = supabase
          .from('clientes')
          .select('id, nome, cpf, telefone, email, endereco, bairro, cidade, estado, cep, status, cto_id, porta_cto, onu_serial, created_at')
          .eq('empresa_id', empresaId)
          .order('created_at', { ascending: false });

        if (dataInicio) query = query.gte('created_at', `${dataInicio}T00:00:00`);
        if (dataFim) query = query.lte('created_at', `${dataFim}T23:59:59`);

        const { data, error } = await query;
        if (error) throw error;
        dados = data || [];
        colunas = ['nome', 'cpf', 'telefone', 'email', 'endereco', 'bairro', 'cidade', 'estado', 'cep', 'status', 'onu_serial', 'created_at'];
        break;
      }

      case 'os': {
        let query = supabase
          .from('ordens_servico')
          .select('id, numero, tipo, status, descricao, tecnico_id, agendada_para, iniciada_em, concluida_em, created_at')
          .eq('empresa_id', empresaId)
          .order('created_at', { ascending: false });

        if (dataInicio) query = query.gte('created_at', `${dataInicio}T00:00:00`);
        if (dataFim) query = query.lte('created_at', `${dataFim}T23:59:59`);

        const { data, error } = await query;
        if (error) throw error;
        dados = data || [];
        colunas = ['numero', 'tipo', 'status', 'descricao', 'agendada_para', 'iniciada_em', 'concluida_em', 'created_at'];
        break;
      }

      case 'avaliacoes': {
        let query = supabase
          .from('avaliacoes_tecnico')
          .select('id, ordem_servico_id, cliente_id, tecnico_id, nota, comentario, created_at')
          .eq('empresa_id', empresaId)
          .order('created_at', { ascending: false });

        if (dataInicio) query = query.gte('created_at', `${dataInicio}T00:00:00`);
        if (dataFim) query = query.lte('created_at', `${dataFim}T23:59:59`);

        const { data, error } = await query;
        if (error) throw error;
        dados = data || [];
        colunas = ['ordem_servico_id', 'cliente_id', 'tecnico_id', 'nota', 'comentario', 'created_at'];
        break;
      }

      case 'leads': {
        let query = supabase
          .from('leads')
          .select('id, nome, whatsapp, cep, perfil, status, atendente, tecnico, plano_escolhido, created_at')
          .eq('empresa_id', empresaId)
          .order('created_at', { ascending: false });

        if (dataInicio) query = query.gte('created_at', `${dataInicio}T00:00:00`);
        if (dataFim) query = query.lte('created_at', `${dataFim}T23:59:59`);

        const { data, error } = await query;
        if (error) throw error;
        dados = data || [];
        colunas = ['nome', 'whatsapp', 'cep', 'perfil', 'status', 'atendente', 'tecnico', 'plano_escolhido', 'created_at'];
        break;
      }

      default:
        return NextResponse.json({ erro: 'Tipo de relatório inválido' }, { status: 400 });
    }

    // --- Resumo ---
    const resumo = {
      total: dados.length,
      tipo,
      periodo: dataInicio && dataFim ? `${dataInicio} a ${dataFim}` : 'Todo o período',
    };

    // --- CSV ---
    if (formato === 'csv') {
      const header = colunas.join(';');
      const linhas = dados.map((item) =>
        colunas.map((col) => {
          const val = item[col];
          if (val === null || val === undefined) return '';
          const str = String(val).replace(/"/g, '""');
          return `"${str}"`;
        }).join(';')
      );
      const csv = [header, ...linhas].join('\n');

      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename=relatorio_${tipo}_${new Date().toISOString().slice(0, 10)}.csv`,
        },
      });
    }

    return NextResponse.json({ resumo, dados });
  } catch (err: any) {
    console.error('[RELATORIOS] Erro:', err);
    return NextResponse.json({ erro: err.message || 'Erro interno' }, { status: 500 });
  }
}
