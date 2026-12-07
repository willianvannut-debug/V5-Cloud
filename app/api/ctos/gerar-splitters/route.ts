// Endpoint para gerar splitters em massa (tipo dinâmico)
// - CTOs sem splitter: cria com o tipo escolhido
// - CTOs com splitter diferente e sem portas ocupadas: troca pelo tipo escolhido
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { jwtVerify } from 'jose';
import { cookies } from 'next/headers';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
);

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET_KEY);

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('v5_session')?.value;
    if (!token) return NextResponse.json({ sucesso: false, erro: 'Não autorizado' }, { status: 401 });

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const empresaId = payload.empresaId as string;
    if (!empresaId) return NextResponse.json({ sucesso: false, erro: 'Empresa não encontrada' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const tipoEscolhido = body.tipo || '1:16';
    const numPortas = parseInt(tipoEscolhido.split(':')[1]) || 16;

    // Buscar todas as CTOs da empresa
    let todasCtos: any[] = [];
    let rangeInicio = 0;
    const tamanhoPagina = 1000;
    let buscarMais = true;
    while (buscarMais) {
      const { data, error } = await supabaseAdmin
        .from('ctos')
        .select('id')
        .eq('provedor_id', empresaId)
        .range(rangeInicio, rangeInicio + tamanhoPagina - 1);
      if (error) throw error;
      if (data && data.length > 0) {
        todasCtos = todasCtos.concat(data);
        rangeInicio += tamanhoPagina;
        if (data.length < tamanhoPagina) buscarMais = false;
      } else {
        buscarMais = false;
      }
    }

    // Buscar TODOS os splitters da empresa com info de portas ocupadas
    let todosSplitters: any[] = [];
    rangeInicio = 0;
    buscarMais = true;
    while (buscarMais) {
      const { data, error } = await supabaseAdmin
        .from('splitters')
        .select('id, cto_id, tipo, portas_cto(id, status, cliente_id)')
        .eq('empresa_id', empresaId)
        .range(rangeInicio, rangeInicio + tamanhoPagina - 1);
      if (error) throw error;
      if (data && data.length > 0) {
        todosSplitters = todosSplitters.concat(data);
        rangeInicio += tamanhoPagina;
        if (data.length < tamanhoPagina) buscarMais = false;
      } else {
        buscarMais = false;
      }
    }

    // Agrupar splitters por CTO
    const splittersPorCto: Record<string, any[]> = {};
    todosSplitters.forEach((sp: any) => {
      if (!splittersPorCto[sp.cto_id]) splittersPorCto[sp.cto_id] = [];
      splittersPorCto[sp.cto_id].push(sp);
    });

    // Classificar CTOs
    const ctosSemSplitter: string[] = [];
    const splittersParaRemover: string[] = [];
    const ctosParaTrocar: string[] = [];

    todasCtos.forEach((cto: any) => {
      const splitters = splittersPorCto[cto.id];
      if (!splitters || splitters.length === 0) {
        ctosSemSplitter.push(cto.id);
      } else {
        const temOcupada = splitters.some((sp: any) =>
          sp.portas_cto?.some((p: any) => p.status === 'ocupada' || p.cliente_id)
        );
        const todosNaoDoTipo = splitters.every((sp: any) => sp.tipo !== tipoEscolhido);

        if (todosNaoDoTipo && !temOcupada) {
          splitters.forEach((sp: any) => splittersParaRemover.push(sp.id));
          ctosParaTrocar.push(cto.id);
        }
      }
    });

    const ctosParaCriar = [...ctosSemSplitter, ...ctosParaTrocar];

    if (ctosParaCriar.length === 0) {
      return NextResponse.json({ sucesso: true, mensagem: `Todas as CTOs já possuem splitter ${tipoEscolhido}.`, total: 0, trocados: 0 });
    }

    // 1. Remover splitters antigos
    if (splittersParaRemover.length > 0) {
      for (let i = 0; i < splittersParaRemover.length; i += 500) {
        const lote = splittersParaRemover.slice(i, i + 500);
        await supabaseAdmin.from('portas_cto').delete().in('splitter_id', lote);
        await supabaseAdmin.from('splitters').delete().in('id', lote);
      }
    }

    // 2. Criar splitters em lotes
    let totalCriados = 0;
    const tamLote = 500;
    for (let i = 0; i < ctosParaCriar.length; i += tamLote) {
      const lote = ctosParaCriar.slice(i, i + tamLote);
      const splittersNovos = lote.map((ctoId: string) => ({
        empresa_id: empresaId,
        cto_id: ctoId,
        tipo: tipoEscolhido,
        nome: null,
        balanceado: true,
        nivel: 'primario',
      }));

      const { data: inseridos, error: errIns } = await supabaseAdmin
        .from('splitters')
        .insert(splittersNovos)
        .select('id');

      if (errIns) throw errIns;

      if (inseridos && inseridos.length > 0) {
        const portasParaCriar: any[] = [];
        inseridos.forEach((sp: any) => {
          for (let p = 1; p <= numPortas; p++) {
            portasParaCriar.push({
              empresa_id: empresaId,
              splitter_id: sp.id,
              numero: p,
              status: 'livre',
            });
          }
        });

        for (let j = 0; j < portasParaCriar.length; j += 500) {
          await supabaseAdmin.from('portas_cto').insert(portasParaCriar.slice(j, j + 500));
        }

        totalCriados += inseridos.length;
      }
    }

    return NextResponse.json({
      sucesso: true,
      mensagem: `Pronto! ${ctosSemSplitter.length} CTOs receberam splitter ${tipoEscolhido}. ${ctosParaTrocar.length} CTOs tiveram splitter antigo trocado por ${tipoEscolhido}.`,
      total: totalCriados,
      novos: ctosSemSplitter.length,
      trocados: ctosParaTrocar.length,
    });
  } catch (error: any) {
    console.error('Erro ao gerar splitters em massa:', error);
    return NextResponse.json({ sucesso: false, erro: error.message || 'Erro interno' }, { status: 500 });
  }
}
