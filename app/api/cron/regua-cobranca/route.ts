// app/api/cron/regua-cobranca/route.ts
// Roda todo dia às 11:30 UTC (08:30 de Brasília) pelo Vercel Cron (vercel.json).
// - Vercel Cron (Authorization: Bearer CRON_SECRET): envia de verdade para todos os provedores.
// - Operador logado: só simula (dry run) a régua da própria empresa, sem enviar nada.

import { NextRequest, NextResponse } from 'next/server';
import { getEmpresaDaSessao } from '@/lib/auth-server';
import { executarRegua } from '@/lib/regua/engine';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const ehCron = !!cronSecret && req.headers.get('authorization') === `Bearer ${cronSecret}`;

  if (!ehCron) {
    const sessao = await getEmpresaDaSessao(req);
    if (!sessao) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    try {
      const resultado = await executarRegua({ dryRun: true, empresaId: sessao.empresaId });
      return NextResponse.json({ ok: true, ...resultado });
    } catch (e: any) {
      return NextResponse.json({ ok: false, error: e?.message || String(e) }, { status: 500 });
    }
  }

  try {
    const dryRun = req.nextUrl.searchParams.get('dry_run') === 'true';
    const resultado = await executarRegua({ dryRun });
    console.log('[regua-cobranca]', JSON.stringify({ ...resultado, previa: resultado.previa.length }));
    return NextResponse.json({ ok: true, ...resultado, previa: dryRun ? resultado.previa : undefined });
  } catch (e: any) {
    console.error('[regua-cobranca] erro', e);
    return NextResponse.json({ ok: false, error: e?.message || String(e) }, { status: 500 });
  }
}
