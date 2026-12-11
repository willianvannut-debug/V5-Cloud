// proxy.ts (Next.js 16: middleware renomeado para proxy)
// Protege o painel, a área do técnico e as APIs internas.
// Rotas de API públicas (site, app do cliente, webhooks, cron) passam direto
// e fazem a própria validação dentro da rota.

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET_KEY);

// [prefixo, métodos permitidos sem login de operador] — '*' = todos
const API_PUBLICAS: [string, string[] | '*'][] = [
  ['/api/auth/', '*'],                        // login, registro, códigos
  ['/api/webhook/', '*'],                     // Stripe / MikroTik (assinatura própria)
  ['/api/empresa-config/por-cpf', '*'],       // app do cliente: descobrir o provedor
  ['/api/empresa-publica', ['GET']],          // páginas públicas: provedor por slug
  ['/api/cliente/', '*'],                     // app do cliente (rotas validam o token do cliente)
  ['/api/viabilidade/', ['POST']],            // página pública de viabilidade
  ['/api/checkout', ['POST']],                // assinatura de novos provedores (/precos, /planos)
  ['/api/email/recuperar-senha', ['POST']],   // "esqueci minha senha"
  ['/api/notificacoes/cron', ['GET']],        // Vercel Cron (valida CRON_SECRET)
  ['/api/health', ['GET']],
];

function apiPublica(pathname: string, method: string) {
  return API_PUBLICAS.some(([prefixo, metodos]) =>
    (pathname === prefixo.replace(/\/$/, '') || pathname.startsWith(prefixo)) &&
    (metodos === '*' || metodos.includes(method))
  );
}

// Origens permitidas para CORS (PWA do cliente)
const CORS_ORIGINS = [
  'https://v5cloud-app.vercel.app',
  'https://v5fibra-app.vercel.app',
  'http://localhost:8081',
  'http://localhost:19006',
];

// Rotas que precisam de CORS (acessadas pelo app do cliente)
function precisaCors(pathname: string) {
  return pathname.startsWith('/api/cliente/') || pathname.startsWith('/api/empresa-config/');
}

function corsHeaders(origin: string) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const ehApi = pathname.startsWith('/api/');
  const origin = request.headers.get('origin') || '';
  const originPermitida = CORS_ORIGINS.includes(origin);

  // OPTIONS preflight — responde direto com CORS headers
  if (ehApi && request.method === 'OPTIONS') {
    if (originPermitida && precisaCors(pathname)) {
      return new NextResponse(null, { status: 204, headers: corsHeaders(origin) });
    }
    return NextResponse.next();
  }

  if (ehApi && apiPublica(pathname, request.method)) {
    const response = NextResponse.next();
    if (originPermitida && precisaCors(pathname)) {
      Object.entries(corsHeaders(origin)).forEach(([k, v]) => response.headers.set(k, v));
    }
    return response;
  }

  const token = request.cookies.get('v5_session')?.value;
  if (token) {
    try {
      await jwtVerify(token, JWT_SECRET);
      return NextResponse.next();
    } catch {
      // cai no "não autorizado" abaixo
    }
  }

  // API responde 401 em JSON (redirecionar para /login quebra os fetch do front)
  if (ehApi) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const resposta = NextResponse.redirect(new URL('/login', request.url));
  if (token) resposta.cookies.delete('v5_session');
  return resposta;
}

export const config = {
  matcher: ['/dashboard/:path*', '/tecnico/:path*', '/api/:path*'],
};
