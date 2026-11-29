// lib/regua/engine.ts
// Motor da régua de cobrança: lê as etapas configuradas por cada provedor
// (billing_rules / billing_rule_steps), encontra as faturas em aberto que caem
// em cada etapa hoje e envia por e-mail (Resend) e/ou notificação no app (Expo).
// Cada envio fica registrado em regua_envios (único por etapa+fatura+canal),
// então rodar o cron duas vezes no mesmo dia não duplica mensagem.

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Resend } from 'resend';
import { STATUS_EM_ABERTO, soDigitos } from '@/lib/faturas-status';
import { montarEmailCobranca } from '@/lib/regua/email';

export type CanalEtapa = 'email' | 'app' | 'email_app' | 'whatsapp' | 'sms';
export type CanalEnvio = 'email' | 'app';
export const CANAIS_ATIVOS: CanalEtapa[] = ['email', 'app', 'email_app'];

export interface Etapa {
  id: string;
  step_type: 'before' | 'after';
  days_offset: number;
  channel: CanalEtapa;
  message: string;
  enabled: boolean;
}

export interface EmpresaRegua {
  id: string;
  nome_empresa: string | null;
  email: string | null;
  telefone: string | null;
  telefone_suporte: string | null;
  logo_url: string | null;
  cor_primaria: string | null;
}

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
// Domínio verificado no Resend usado como remetente da cobrança (ex.: cobranca@v5fibra.com.br)
const DOMINIO_EMAIL = process.env.EMAIL_DOMINIO_COBRANCA || 'v5fibra.com.br';

export function supabaseAdmin(): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
}

// ---------- datas e valores ----------
export function hojeBrasilia(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
export function somarDias(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const dataBR = (iso: string) => {
  const [a, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
};
export function valorNumerico(f: { amount?: number | null; valor?: string | number | null }): number {
  if (f.amount != null && !Number.isNaN(Number(f.amount))) return Number(f.amount);
  let s = String(f.valor ?? '').replace(/[^\d,.-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}
const numBR = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const reais = (n: number) => `R$ ${numBR(n)}`;

export function vencimentoAlvo(etapa: Pick<Etapa, 'step_type' | 'days_offset'>, hoje = hojeBrasilia()) {
  const d = Math.max(0, Number(etapa.days_offset) || 0);
  return etapa.step_type === 'before' ? somarDias(hoje, d) : somarDias(hoje, -d);
}

export function aplicarVariaveis(msg: string, v: { nome: string; valor: number; vencimento: string; dias: number; link: string | null }) {
  let out = String(msg || '');
  if (!v.link) {
    // Sem link de pagamento: tira o {link} (e o ":" antes dele) e a frase que só apontava para ele
    out = out.replace(/\s*[:\-–]?\s*\{link\}/g, '');
    out = out.replace(/\s*[^.!?]*\b(pelo link|no link|acesse o link|clique)\b[^.!?]*$/i, '');
    out = out.replace(/\s+$/g, '');
    if (out && !/[.!?]$/.test(out)) out += '.';
  }
  return out
    .replace(/\{nome\}/g, v.nome)
    .replace(/\{valor\}/g, numBR(v.valor))
    .replace(/\{vencimento\}/g, v.vencimento)
    .replace(/\{dias\}/g, String(v.dias))
    .replace(/\{link\}/g, v.link || '')
    .replace(/\s+$/g, '');
}

export function tituloPush(etapa: Pick<Etapa, 'step_type' | 'days_offset'>) {
  const d = Number(etapa.days_offset) || 0;
  if (etapa.step_type === 'before') {
    if (d <= 0) return 'Sua fatura vence hoje';
    if (d === 1) return 'Sua fatura vence amanhã';
    return `Sua fatura vence em ${d} dias`;
  }
  return d === 1 ? 'Sua fatura venceu ontem' : `Fatura em atraso há ${d} dias`;
}

export const canaisDaEtapa = (c: CanalEtapa): CanalEnvio[] =>
  c === 'email_app' ? ['email', 'app'] : c === 'email' ? ['email'] : c === 'app' ? ['app'] : [];

// ---------- envio ----------
export async function enviarEmailCobranca(params: {
  para: string;
  empresa: EmpresaRegua;
  etapa: Pick<Etapa, 'step_type' | 'days_offset'>;
  clienteNome: string;
  valor: number;
  vencimentoISO: string;
  referencia?: string | null;
  mensagem: string;
  link?: string | null;
  pix?: string | null;
}): Promise<{ ok: boolean; erro?: string; id?: string }> {
  if (!process.env.RESEND_API_KEY) return { ok: false, erro: 'RESEND_API_KEY não configurada' };
  const e = params.empresa;
  const { assunto, html, texto } = montarEmailCobranca({
    empresa: { nome: e.nome_empresa || 'Seu provedor', logoUrl: e.logo_url, cor: e.cor_primaria, telefone: e.telefone_suporte || e.telefone, email: e.email },
    clienteNome: params.clienteNome,
    valor: reais(params.valor),
    vencimento: dataBR(params.vencimentoISO),
    referencia: params.referencia,
    tipo: params.etapa.step_type,
    dias: Number(params.etapa.days_offset) || 0,
    mensagem: params.mensagem,
    linkPagamento: params.link,
    pixCopiaCola: params.pix,
  });
  const nomeRemetente = (e.nome_empresa || 'Seu provedor').replace(/[<>"]/g, '');
  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { data, error } = await resend.emails.send({
      from: `${nomeRemetente} <cobranca@${DOMINIO_EMAIL}>`,
      to: params.para,
      subject: assunto,
      html,
      text: texto,
      ...(e.email ? { replyTo: e.email } : {}),
    });
    if (error) return { ok: false, erro: `${error.name || 'Resend'}: ${error.message}` };
    return { ok: true, id: data?.id };
  } catch (err: any) {
    return { ok: false, erro: err?.message || String(err) };
  }
}

export async function enviarPushCliente(
  db: SupabaseClient,
  clienteId: string,
  empresaId: string,
  titulo: string,
  corpo: string,
  dados: Record<string, unknown>
): Promise<{ ok: boolean; enviados: number; erro?: string }> {
  const { data: tokens } = await db
    .from('push_tokens').select('id, token')
    .eq('cliente_id', clienteId).eq('empresa_id', empresaId).eq('ativo', true);
  if (!tokens || tokens.length === 0) return { ok: false, enviados: 0, erro: 'Cliente sem o app instalado / notificações desativadas' };

  const mensagens = tokens.map((t) => ({ to: t.token, sound: 'default', title: titulo, body: corpo, data: dados, channelId: 'default' }));
  try {
    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(mensagens),
    });
    const json: any = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, enviados: 0, erro: `Expo respondeu ${res.status}` };
    const tickets: any[] = Array.isArray(json?.data) ? json.data : [];
    let enviados = 0;
    const erros: string[] = [];
    for (let i = 0; i < tickets.length; i++) {
      const t = tickets[i];
      if (t?.status === 'ok') enviados++;
      else {
        erros.push(t?.message || 'erro');
        // Celular desinstalou o app: desativa o token para não tentar de novo
        if (t?.details?.error === 'DeviceNotRegistered') {
          await db.from('push_tokens').update({ ativo: false }).eq('id', tokens[i].id);
        }
      }
    }
    return enviados > 0 ? { ok: true, enviados } : { ok: false, enviados: 0, erro: erros[0] || 'Nenhuma notificação aceita' };
  } catch (err: any) {
    return { ok: false, enviados: 0, erro: err?.message || String(err) };
  }
}

// ---------- cliente da fatura ----------
async function resolverCliente(db: SupabaseClient, f: any): Promise<{ id: string; nome: string; email: string | null } | null> {
  if (f.cliente_id) {
    const c = f.clientes || {};
    return { id: f.cliente_id, nome: c.nome || f.customer_name || 'Cliente', email: c.email || f.customer_email || null };
  }
  const doc = soDigitos(f.customer_document);
  if (!doc) return null;
  const { data } = await db.from('clientes').select('id, nome, email, cpf, cnpj').eq('empresa_id', f.empresa_id);
  const c = (data || []).find((x: any) => soDigitos(x.cpf) === doc || soDigitos(x.cnpj) === doc);
  return c ? { id: c.id, nome: c.nome, email: c.email || f.customer_email || null } : null;
}

const primeiroNome = (n: string) => (String(n || 'Cliente').trim().split(/\s+/)[0] || 'Cliente').replace(/^./, (c) => c.toUpperCase());
const emailValido = (e?: string | null) => !!e && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

// ---------- execução ----------
export interface ResultadoRegua {
  data: string;
  dryRun: boolean;
  empresas: number;
  etapas: number;
  faturas: number;
  enviados: number;
  erros: number;
  semDestino: number;
  jaEnviados: number;
  previa: { empresa_id: string; cliente: string; canal: CanalEnvio; etapa: string; vencimento: string; valor: string; destino: string | null }[];
}

/** Empresas com régua ligada e pelo menos uma etapa ativa num canal que envia. */
export async function empresasComReguaAtiva(db: SupabaseClient): Promise<Set<string>> {
  const { data } = await db
    .from('billing_rules')
    .select('tenant_id, billing_rule_steps(channel, enabled)')
    .eq('enabled', true);
  const s = new Set<string>();
  for (const r of data || []) {
    if ((r as any).billing_rule_steps?.some((st: any) => st.enabled && CANAIS_ATIVOS.includes(st.channel))) s.add((r as any).tenant_id);
  }
  return s;
}

export async function executarRegua(opts: { dryRun?: boolean; empresaId?: string } = {}): Promise<ResultadoRegua> {
  const db = supabaseAdmin();
  const hoje = hojeBrasilia();
  const r: ResultadoRegua = { data: hoje, dryRun: !!opts.dryRun, empresas: 0, etapas: 0, faturas: 0, enviados: 0, erros: 0, semDestino: 0, jaEnviados: 0, previa: [] };

  let q = db
    .from('billing_rules')
    .select('id, tenant_id, billing_rule_steps(id, step_type, days_offset, channel, message, enabled)')
    .eq('enabled', true);
  if (opts.empresaId) q = q.eq('tenant_id', opts.empresaId);
  const { data: regras, error } = await q;
  if (error) throw error;

  for (const regra of regras || []) {
    const etapas: Etapa[] = ((regra as any).billing_rule_steps || []).filter((e: Etapa) => e.enabled && CANAIS_ATIVOS.includes(e.channel));
    if (etapas.length === 0) continue;
    const empresaId = (regra as any).tenant_id as string;
    const { data: empresa } = await db
      .from('empresas')
      .select('id, nome_empresa, email, telefone, telefone_suporte, logo_url, cor_primaria')
      .eq('id', empresaId).maybeSingle();
    if (!empresa) continue;
    r.empresas++;

    for (const etapa of etapas) {
      r.etapas++;
      const alvo = vencimentoAlvo(etapa, hoje);
      const { data: faturas, error: errF } = await db
        .from('faturas')
        .select('id, cliente_id, empresa_id, valor, amount, data_vencimento, invoice_url, boleto_url, pix_copy_paste, description, mes, plano, customer_document, customer_email, customer_name, clientes(nome, email)')
        .eq('empresa_id', empresaId)
        .in('status', STATUS_EM_ABERTO)
        .eq('data_vencimento', alvo);
      if (errF) throw errF;

      for (const f of faturas || []) {
        r.faturas++;
        const cliente = await resolverCliente(db, f);
        if (!cliente) { r.semDestino++; continue; }
        const valor = valorNumerico(f as any);
        const link = (f as any).invoice_url || (f as any).boleto_url || null;
        const nome = primeiroNome(cliente.nome);
        const mensagem = aplicarVariaveis(etapa.message, { nome, valor, vencimento: dataBR(alvo), dias: Number(etapa.days_offset) || 0, link });
        const rotulo = `${etapa.days_offset}d ${etapa.step_type === 'before' ? 'antes' : 'depois'}`;

        for (const canal of canaisDaEtapa(etapa.channel)) {
          const destino = canal === 'email' ? (emailValido(cliente.email) ? cliente.email!.trim() : null) : 'app';
          if (opts.dryRun) {
            r.previa.push({ empresa_id: empresaId, cliente: cliente.nome, canal, etapa: rotulo, vencimento: dataBR(alvo), valor: reais(valor), destino });
            continue;
          }

          // Reserva o envio: se já existe registro para etapa+fatura+canal, não manda de novo
          const { data: reserva, error: errR } = await db
            .from('regua_envios')
            .insert({ empresa_id: empresaId, step_id: etapa.id, fatura_id: (f as any).id, cliente_id: cliente.id, canal, destino, status: 'enviando' })
            .select('id').single();
          if (errR) {
            if ((errR as any).code === '23505') { r.jaEnviados++; continue; }
            throw errR;
          }

          let resultado: { ok: boolean; erro?: string };
          if (canal === 'email') {
            resultado = destino
              ? await enviarEmailCobranca({
                  para: destino, empresa: empresa as EmpresaRegua, etapa, clienteNome: nome, valor,
                  vencimentoISO: alvo, referencia: (f as any).description || (f as any).plano || (f as any).mes || null,
                  mensagem, link, pix: (f as any).pix_copy_paste || null,
                })
              : { ok: false, erro: 'Cliente sem e-mail cadastrado' };
          } else {
            resultado = await enviarPushCliente(db, cliente.id, empresaId, tituloPush(etapa), mensagem, { tipo: 'cobranca', fatura_id: (f as any).id });
          }

          const semDestino = !resultado.ok && /sem e-mail|sem o app/i.test(resultado.erro || '');
          await db.from('regua_envios').update({
            status: resultado.ok ? 'enviado' : semDestino ? 'sem_destino' : 'erro',
            erro: resultado.ok ? null : resultado.erro?.slice(0, 500) || null,
          }).eq('id', reserva.id);
          if (resultado.ok) r.enviados++; else if (semDestino) r.semDestino++; else r.erros++;
        }
      }
    }
  }
  return r;
}
