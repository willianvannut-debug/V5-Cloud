// app/api/regua/teste/route.ts
// Envio de teste de uma etapa da régua, com dados de exemplo (não usa fatura real
// e não grava em regua_envios).
// POST { canal: 'email' | 'app', email?, cpf?, step_type, days_offset, message }

import { NextRequest, NextResponse } from 'next/server';
import { getEmpresaDaSessao } from '@/lib/auth-server';
import { soDigitos } from '@/lib/faturas-status';
import {
  supabaseAdmin, enviarEmailCobranca, enviarPushCliente, aplicarVariaveis,
  tituloPush, vencimentoAlvo, dataBR, EmpresaRegua,
} from '@/lib/regua/engine';

export const dynamic = 'force-dynamic';

// Limite simples por empresa para o botão não virar disparador de e-mail
const ultimos = new Map<string, number[]>();
function limitar(chave: string, max = 10, janelaMs = 10 * 60 * 1000) {
  const agora = Date.now();
  const lista = (ultimos.get(chave) || []).filter((t) => agora - t < janelaMs);
  if (lista.length >= max) return false;
  lista.push(agora);
  ultimos.set(chave, lista);
  return true;
}

export async function POST(req: NextRequest) {
  const sessao = await getEmpresaDaSessao(req);
  if (!sessao) return NextResponse.json({ ok: false, error: 'Não autenticado' }, { status: 401 });
  if (!limitar(sessao.empresaId)) {
    return NextResponse.json({ ok: false, error: 'Muitos testes seguidos. Aguarde alguns minutos.' }, { status: 429 });
  }

  const body = await req.json().catch(() => ({}));
  const canal = body.canal === 'app' ? 'app' : 'email';
  const etapa = {
    step_type: body.step_type === 'after' ? 'after' : 'before',
    days_offset: Math.max(0, Number(body.days_offset) || 0),
  } as const;
  const mensagemBase = String(body.message || 'Olá {nome}! Sua fatura de R${valor} vence em {dias} dias.').slice(0, 1000);

  const db = supabaseAdmin();
  const { data: empresa } = await db
    .from('empresas')
    .select('id, nome_empresa, email, telefone, telefone_suporte, logo_url, cor_primaria')
    .eq('id', sessao.empresaId).maybeSingle();
  if (!empresa) return NextResponse.json({ ok: false, error: 'Empresa não encontrada' }, { status: 404 });

  const vencimentoISO = vencimentoAlvo(etapa);
  const valor = 99.9;
  const link = (process.env.NEXT_PUBLIC_APP_URL || 'https://app.v5fibra.com.br').replace(/\/$/, '');

  if (canal === 'email') {
    const para = String(body.email || sessao.email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(para)) {
      return NextResponse.json({ ok: false, error: 'Informe um e-mail válido para o teste' }, { status: 400 });
    }
    const mensagem = aplicarVariaveis(mensagemBase, { nome: 'Maria', valor, vencimento: dataBR(vencimentoISO), dias: etapa.days_offset, link });
    const r = await enviarEmailCobranca({
      para, empresa: empresa as EmpresaRegua, etapa, clienteNome: 'Maria', valor, vencimentoISO,
      referencia: 'Exemplo · Mensalidade de teste', mensagem, link, pix: null,
    });
    return r.ok
      ? NextResponse.json({ ok: true, mensagem: `E-mail de teste enviado para ${para}. Confira a caixa de entrada (e o spam).` })
      : NextResponse.json({ ok: false, error: r.erro }, { status: 502 });
  }

  // canal app: precisa de um cliente real com o app instalado
  const cpf = soDigitos(body.cpf);
  if (cpf.length < 11) return NextResponse.json({ ok: false, error: 'Informe o CPF/CNPJ de um cliente que tenha o app instalado' }, { status: 400 });
  const { data: clientes } = await db.from('clientes').select('id, nome, cpf, cnpj').eq('empresa_id', sessao.empresaId);
  const cliente = (clientes || []).find((c: any) => soDigitos(c.cpf) === cpf || soDigitos(c.cnpj) === cpf);
  if (!cliente) return NextResponse.json({ ok: false, error: 'Nenhum cliente com esse CPF/CNPJ na sua empresa' }, { status: 404 });

  const nome = String(cliente.nome || 'Cliente').split(' ')[0];
  const mensagem = aplicarVariaveis(mensagemBase, { nome, valor, vencimento: dataBR(vencimentoISO), dias: etapa.days_offset, link: null });
  const r = await enviarPushCliente(db, cliente.id, sessao.empresaId, `[Teste] ${tituloPush(etapa)}`, mensagem, { tipo: 'cobranca_teste' });
  return r.ok
    ? NextResponse.json({ ok: true, mensagem: `Notificação enviada para ${r.enviados} celular(es) de ${cliente.nome}.` })
    : NextResponse.json({ ok: false, error: r.erro }, { status: 502 });
}
