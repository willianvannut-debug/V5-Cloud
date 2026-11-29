// app/api/regua/envios/route.ts
// Histórico dos últimos envios da régua de cobrança da empresa logada.

import { NextRequest, NextResponse } from 'next/server';
import { getEmpresaDaSessao } from '@/lib/auth-server';
import { supabaseAdmin } from '@/lib/regua/engine';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const sessao = await getEmpresaDaSessao(req);
  if (!sessao) return NextResponse.json({ ok: false, error: 'Não autenticado' }, { status: 401 });

  const db = supabaseAdmin();
  const { data, error } = await db
    .from('regua_envios')
    .select('id, canal, destino, status, erro, enviado_em, clientes(nome), faturas(valor, amount, data_vencimento), billing_rule_steps(step_type, days_offset)')
    .eq('empresa_id', sessao.empresaId)
    .order('enviado_em', { ascending: false })
    .limit(50);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

  const desde = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const { data: mes } = await db
    .from('regua_envios').select('status').eq('empresa_id', sessao.empresaId).gte('enviado_em', desde);
  const resumo = { enviados: 0, erros: 0, semDestino: 0 };
  for (const e of mes || []) {
    if (e.status === 'enviado') resumo.enviados++;
    else if (e.status === 'sem_destino') resumo.semDestino++;
    else if (e.status === 'erro') resumo.erros++;
  }
  return NextResponse.json({ ok: true, envios: data || [], resumo30d: resumo });
}
