//app/api/auth/me/route.ts

import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { jwtVerify } from 'jose';
import { cookies } from 'next/headers';

const JWT_SECRET = new TextEncoder().encode(
     process.env.JWT_SECRET_KEY
);

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
);

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('v5_session')?.value;

    if (!token) {
      return NextResponse.json({ sucesso: false, mensagem: 'Não autenticado.' }, { status: 401 });
    }

    const { payload } = await jwtVerify(token, JWT_SECRET);
    
    // 1. Busca os dados atualizados do operador no banco
    const { data: operador, error: errOp } = await supabaseAdmin
      .from('operadores')
      .select('id, nome, email, role, empresa_id')
      .eq('email', payload.email)
      .single();

    if (errOp || !operador) {
      return NextResponse.json({ sucesso: false, mensagem: 'Operador não encontrado.' }, { status: 404 });
    }

    // 2. Busca os dados completos da empresa vinculada
    let empresaData = null;
    if (operador.empresa_id) {
      const { data: empresa, error: errEmp } = await supabaseAdmin
        .from('empresas')
        .select('*, tolerancia_inicio, tolerancia_expira_em')
        .eq('id', operador.empresa_id)
        .single();

      if (!errEmp) {
        empresaData = empresa;
      }
    }

    // Calcula status de cadastro PJ (7 dias para preencher)
    let cadastroPJ = null;
    if (empresaData) {
      const cnpjPreenchido = !!(empresaData.cnpj && empresaData.cnpj.trim());
      const razaoPreenchida = !!(empresaData.razao_social && empresaData.razao_social.trim());
      const responsavelPreenchido = !!(empresaData.responsavel_nome && empresaData.responsavel_nome.trim());
      const cpfPreenchido = !!(empresaData.responsavel_cpf && empresaData.responsavel_cpf.trim());
      const preenchido = cnpjPreenchido && razaoPreenchida && responsavelPreenchido && cpfPreenchido;

      const agora = new Date();
      const criadoEm = new Date(empresaData.criado_em);
      const prazoMs = 7 * 24 * 60 * 60 * 1000; // 7 dias
      const msRestantesPJ = (criadoEm.getTime() + prazoMs) - agora.getTime();
      const diasRestantesPJ = Math.max(0, Math.ceil(msRestantesPJ / (1000 * 60 * 60 * 24)));
      const prazoExpirado = msRestantesPJ <= 0;

      cadastroPJ = {
        preenchido,
        diasRestantes: diasRestantesPJ,
        prazoExpirado,
        bloqueado: !preenchido && prazoExpirado,
      };
    }

    // Calcula status de tolerância de plano
    let tolerancia = null;
    if (empresaData?.tolerancia_expira_em) {
      const agora = new Date();
      const expira = new Date(empresaData.tolerancia_expira_em);
      const msRestantes = expira.getTime() - agora.getTime();
      const diasRestantes = Math.max(0, Math.ceil(msRestantes / (1000 * 60 * 60 * 24)));
      tolerancia = {
        ativa: msRestantes > 0,
        expirada: msRestantes <= 0,
        diasRestantes,
        expiraEm: empresaData.tolerancia_expira_em,
      };
    }

    // Forcamos o browser a NUNCA fazer cache desta rota.
    const headers = {
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
    };

    return NextResponse.json({
      sucesso: true,
      operador: {
        id: operador.id,
        nome: operador.nome,
        email: operador.email,
        role: operador.role,
        empresaId: operador.empresa_id,
        empresa: empresaData ? {
          id: empresaData.id,
          nome_empresa: empresaData.nome_empresa,
          codigo_convite: empresaData.codigo_convite,
          endereco: empresaData.endereco,
          plano: String(empresaData.plano || 'essencial').toLowerCase().trim(),
          addon_iframe: empresaData.addon_iframe || false,
          tolerancia,
        } : null
      },
      empresa: empresaData ? {
        id: empresaData.id,
        nomeEmpresa: empresaData.nome_empresa,
        codigoConvite: empresaData.codigo_convite,
        endereco: empresaData.endereco,
        plano: String(empresaData.plano || 'essencial').toLowerCase().trim(),
        addon_iframe: empresaData.addon_iframe || false,
        tolerancia,
        cadastroPJ,
      } : null
    }, { headers });

  } catch (err) {
    console.error("Erro na API /me:", err);
    return NextResponse.json({ sucesso: false, mensagem: 'Sessão inválida.' }, { status: 401 });
  }
}
