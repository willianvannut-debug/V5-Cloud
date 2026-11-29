// ================================================================================
// 🔒 ROTA DE CONFIGURAÇÕES - SUPABASE (SERVICE ROLE + ISOLAMENTO POR EMPRESA)
// app/api/settings/route.ts
// ================================================================================

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { logger } from '@/lib/logger';
import { jwtVerify } from 'jose';
import { cookies } from 'next/headers';

// ---------------------------------------------------------------------------
// Supabase (somente no servidor, chaves vindas do ambiente)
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
// JWT: o segredo vem SOMENTE do ambiente. Sem valor padrão no código.
// ---------------------------------------------------------------------------
function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET_KEY;
  if (!secret) {
    throw new Error('JWT_SECRET_KEY não está configurada nas variáveis de ambiente.');
  }
  return new TextEncoder().encode(secret);
}

type UsuarioLogado = {
  email: string;
  id: string;
  empresaId: string;
};

// Retorna o usuário da sessão ou null se não estiver logado / token inválido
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
  Response.json({ success: false, error: 'Não autorizado' }, { status: 401 });

const NO_CACHE = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  Pragma: 'no-cache',
};

// ================================================================================
// GET
// ================================================================================
export async function GET(request: NextRequest) {
  try {
    const usuario = await getUsuarioLogado();
    if (!usuario) return naoAutorizado();

    let settingsData: any = {};

    if (supabase) {
      let empresaQuery = supabase
        .from('empresas')
        .select('id, plano, nome_empresa, endereco, telefone, email, cep, lat, lon, cnpj, razao_social, nome_fantasia, inscricao_estadual, responsavel_nome, responsavel_cpf, cidade, estado');

      if (usuario.empresaId) {
        empresaQuery = empresaQuery.eq('id', usuario.empresaId);
      } else {
        empresaQuery = empresaQuery.order('created_at', { ascending: false });
      }

      const { data: empresaData, error: empresaError } = await empresaQuery
        .limit(1)
        .maybeSingle();

      if (!empresaError && empresaData) {
        settingsData.id = empresaData.id;
        
        if (empresaData.plano) settingsData.planoAtivo = String(empresaData.plano).toLowerCase().trim();
        if (empresaData.nome_empresa) settingsData.nomeProvedor = empresaData.nome_empresa;
        if (empresaData.endereco && empresaData.endereco !== 'Não informado') settingsData.cidadeEmpresa = empresaData.endereco;
        if (empresaData.telefone) settingsData.telefone = empresaData.telefone;
        if (empresaData.email) settingsData.emailEmpresa = empresaData.email;
        if (empresaData.cep) settingsData.cep = empresaData.cep;
        if (empresaData.lat) settingsData.latEmpresa = empresaData.lat;
        if (empresaData.lon) settingsData.lonEmpresa = empresaData.lon;

        // Dados PJ
        if (empresaData.cnpj) settingsData.cnpj = empresaData.cnpj;
        if (empresaData.razao_social) settingsData.razaoSocial = empresaData.razao_social;
        if (empresaData.nome_fantasia) settingsData.nomeFantasia = empresaData.nome_fantasia;
        if (empresaData.inscricao_estadual) settingsData.inscricaoEstadual = empresaData.inscricao_estadual;
        if (empresaData.responsavel_nome) settingsData.responsavelNome = empresaData.responsavel_nome;
        if (empresaData.responsavel_cpf) settingsData.responsavelCpf = empresaData.responsavel_cpf;
        if (empresaData.cidade) settingsData.cidadePj = empresaData.cidade;
        if (empresaData.estado) settingsData.estadoPj = empresaData.estado;

        const { data: planosSupabase, error: planosError } = await supabase
          .from('planos')
          .select('id, nome, velocidade, preco')
          .eq('empresa_id', empresaData.id);

        if (planosError) {
          console.error('❌ Erro ao buscar planos:', planosError.message);
        } else if (planosSupabase) {
          settingsData.planos = planosSupabase;
        }

        const todasCtos: any[] = [];
        const tamanhoPagina = 1000;

        for (let inicio = 0; ; inicio += tamanhoPagina) {
          const { data: lote, error: ctosError } = await supabase
            .from('ctos')
            .select('*')
            .eq('provedor_id', empresaData.id)
            .order('id', { ascending: true })
            .range(inicio, inicio + tamanhoPagina - 1);

          if (ctosError) break;
          if (!lote || lote.length === 0) break;

          todasCtos.push(...lote);
          if (lote.length < tamanhoPagina) break;
        }

        if (todasCtos.length > 0) settingsData.ctos = todasCtos;
      }
    }

    return NextResponse.json(settingsData, { headers: NO_CACHE });
  } catch (error) {
    console.error('Erro na API GET /api/settings:', error);
    return NextResponse.json(null, { status: 500 });
  }
}

// ================================================================================
// POST
// ================================================================================
export async function POST(request: NextRequest) {
  try {
    const usuarioLogado = await getUsuarioLogado();
    if (!usuarioLogado) return naoAutorizado();

    const body = await request.json();

    const empresaIdAlvo: string | null = usuarioLogado.empresaId || null;
    const operadorEmail = usuarioLogado.email || 'desconhecido';
    const operadorId = usuarioLogado.id;
    const ip = request.headers.get('x-forwarded-for') || '127.0.0.1';

    if (supabase && !empresaIdAlvo) {
      return NextResponse.json(
        { success: false, error: 'Sessão sem empresa vinculada. Faça login novamente.' },
        { status: 403 }
      );
    }

    let dadosAntigos: any = { nome_empresa: '', endereco: '', telefone: '', email: '', cep: '', lat: null, lon: null, cnpj: '', razao_social: '', nome_fantasia: '', inscricao_estadual: '', responsavel_nome: '', responsavel_cpf: '', cidade: '', estado: '' };

    if (supabase && empresaIdAlvo) {
      const { data: empresaAntes } = await supabase
        .from('empresas')
        .select('nome_empresa, endereco, telefone, email, cep, lat, lon, cnpj, razao_social, nome_fantasia, inscricao_estadual, responsavel_nome, responsavel_cpf, cidade, estado')
        .eq('id', empresaIdAlvo)
        .maybeSingle();

      if (empresaAntes) {
        dadosAntigos = empresaAntes;
      }

      // 🚀 ATUALIZAR DADOS NA TABELA EMPRESAS NO SUPABASE
      const { error: updateError } = await supabase
        .from('empresas')
        .update({
          nome_empresa: body.nomeProvedor || null,
          endereco: body.cidadeEmpresa || null,
          telefone: body.telefone || null,
          email: body.emailEmpresa || null,
          cep: body.cep || null,
          lat: body.latEmpresa || null,
          lon: body.lonEmpresa || null,
          cnpj: body.cnpj || null,
          razao_social: body.razaoSocial || null,
          nome_fantasia: body.nomeFantasia || null,
          inscricao_estadual: body.inscricaoEstadual || null,
          responsavel_nome: body.responsavelNome || null,
          responsavel_cpf: body.responsavelCpf || null,
          cidade: body.cidadePj || null,
          estado: body.estadoPj || null
        })
        .eq('id', empresaIdAlvo);

      if (updateError) {
        console.error('❌ Erro ao atualizar tabela empresas no Supabase:', updateError.message);
        return NextResponse.json(
          { success: false, error: updateError.message },
          { status: 400 }
        );
      }

      // 🔹 ATUALIZAR NOME DE EXIBIÇÃO DO OPERADOR
      if (body.nomeUsuario && operadorId) {
        const { error: nomeErr } = await supabase
          .from('operadores')
          .update({ nome: body.nomeUsuario })
          .eq('id', operadorId);

        if (nomeErr) {
          console.warn('⚠️ Erro ao atualizar nome do operador:', nomeErr.message);
        }
      }

      if (body.planos && Array.isArray(body.planos)) {
        // Buscar planos atuais do banco
        const { data: planosAtuais } = await supabase
          .from('planos')
          .select('id')
          .eq('empresa_id', empresaIdAlvo);

        const idsAtuaisNoBanco = new Set((planosAtuais || []).map((p: any) => p.id));
        const idsEnviados = new Set(body.planos.map((p: any) => p.id).filter(Boolean));

        // 1. ATUALIZAR planos existentes
        for (const p of body.planos) {
          if (p.id && idsAtuaisNoBanco.has(p.id)) {
            await supabase
              .from('planos')
              .update({
                nome: String(p.nome ?? '').trim(),
                velocidade: String(p.velocidade ?? '').trim(),
                preco: String(p.preco ?? '').trim(),
              })
              .eq('id', p.id)
              .eq('empresa_id', empresaIdAlvo);
          }
        }

        // 2. INSERIR planos novos (id temporario do frontend ou sem id no banco)
        const novosPlanos = body.planos
          .filter((p: any) => !p.id || !idsAtuaisNoBanco.has(p.id))
          .map((p: any) => ({
            empresa_id: empresaIdAlvo,
            nome: String(p.nome ?? '').trim(),
            velocidade: String(p.velocidade ?? '').trim(),
            preco: String(p.preco ?? '').trim(),
          }));

        if (novosPlanos.length > 0) {
          const { error: insertPlanosError } = await supabase
            .from('planos')
            .insert(novosPlanos);

          if (insertPlanosError) {
            return NextResponse.json(
              { success: false, error: 'Erro ao salvar novos planos: ' + insertPlanosError.message },
              { status: 500 }
            );
          }
        }

        // 3. REMOVER planos que foram deletados pelo usuario (somente se nao tem contratos)
        const idsParaRemover = [...idsAtuaisNoBanco].filter(id => !idsEnviados.has(id));

        for (const idRemover of idsParaRemover) {
          const { error: delErr } = await supabase
            .from('planos')
            .delete()
            .eq('id', idRemover)
            .eq('empresa_id', empresaIdAlvo);

          if (delErr && delErr.message.includes('foreign key')) {
            console.warn(`⚠️ Plano ${idRemover} tem contratos vinculados, não pode ser removido.`);
            // Plano com contrato vinculado - ignora a exclusao silenciosamente
          }
        }
      }
    }

    const mudancas: string[] = [];
    if (String(dadosAntigos?.telefone || '') !== String(body.telefone || '')) mudancas.push('Telefone');
    if (String(dadosAntigos?.email || '') !== String(body.emailEmpresa || '')) mudancas.push('E-mail');
    if (String(dadosAntigos?.cep || '') !== String(body.cep || '')) mudancas.push('CEP');
    if (body.planos) mudancas.push('Planos');

    if (mudancas.length === 0) {
      return NextResponse.json({ success: true }, { headers: NO_CACHE });
    }

    const mensagemDetalhada = `Configurações alteradas por [${operadorEmail}] ➔ Atualizado: ${mudancas.join(', ')}`;

    await logger.info('ATUALIZAR_CONFIGURACOES', 'sistema', mensagemDetalhada, {
      empresaId: empresaIdAlvo,
      operadorId,
      operadorEmail,
      ip,
      auditoria: {
        responsavel: operadorEmail,
        operadorId,
        depois: {
          nome_empresa: body.nomeProvedor,
          endereco: body.cidadeEmpresa,
          telefone: body.telefone,
          email: body.email,
          cep: body.cep,
          lat: body.latEmpresa,
          lon: body.lonEmpresa
        }
      },
    });

    return NextResponse.json({ success: true }, { headers: NO_CACHE });
  } catch (error) {
    console.error('❌ Erro crítico na API POST /api/settings:', error);
    return NextResponse.json({ success: false, error: String(error) }, { status: 500 });
  }
}