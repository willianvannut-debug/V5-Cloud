// lib/regua/email.ts
// Template do e-mail de cobrança da régua. HTML em tabelas com estilos inline
// (é o que o Gmail, Outlook e apps de celular renderizam de forma confiável).

export interface DadosEmailCobranca {
  empresa: {
    nome: string;
    logoUrl?: string | null;
    cor?: string | null;
    telefone?: string | null;
    email?: string | null;
  };
  clienteNome: string;          // primeiro nome
  valor: string;                // "R$ 99,90"
  vencimento: string;           // "10/12/2026"
  referencia?: string | null;   // "Mensalidade dezembro/2026"
  tipo: 'before' | 'after';
  dias: number;
  mensagem: string;             // texto da etapa já com as variáveis trocadas
  linkPagamento?: string | null;
  pixCopiaCola?: string | null;
}

const esc = (s: string) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const corValida = (c?: string | null) => (c && /^#[0-9a-fA-F]{6}$/.test(c) ? c : '#09a05c');

export function assuntoCobranca(d: Pick<DadosEmailCobranca, 'tipo' | 'dias' | 'valor' | 'vencimento'>) {
  if (d.tipo === 'before') {
    if (d.dias <= 0) return `Sua fatura de ${d.valor} vence hoje`;
    if (d.dias === 1) return `Sua fatura de ${d.valor} vence amanhã`;
    return `Sua fatura de ${d.valor} vence em ${d.dias} dias`;
  }
  return `Fatura em atraso: ${d.valor} venceu em ${d.vencimento}`;
}

function selo(d: DadosEmailCobranca) {
  if (d.tipo === 'after') {
    const txt = d.dias === 1 ? 'Venceu ontem' : `Em atraso há ${d.dias} dias`;
    return { txt, fundo: '#FDECEC', cor: '#B42318' };
  }
  const txt = d.dias <= 0 ? 'Vence hoje' : d.dias === 1 ? 'Vence amanhã' : `Vence em ${d.dias} dias`;
  return { txt, fundo: '#FFF4E0', cor: '#9A5B00' };
}

// Transforma URLs soltas da mensagem em links clicáveis (depois de escapar o HTML)
const linkificar = (html: string, cor: string) =>
  html.replace(/(https?:\/\/[^\s<]+)/g, `<a href="$1" style="color:${cor};text-decoration:underline;word-break:break-all;">$1</a>`);

export function montarEmailCobranca(d: DadosEmailCobranca): { assunto: string; html: string; texto: string } {
  const cor = corValida(d.empresa.cor);
  const s = selo(d);
  const assunto = assuntoCobranca(d);
  const titulo = d.tipo === 'after' ? 'Sua fatura está em aberto' : 'Lembrete da sua fatura';
  const msgHtml = linkificar(esc(d.mensagem).replace(/\n/g, '<br>'), cor);
  const contato = [d.empresa.telefone, d.empresa.email].filter(Boolean).map((x) => esc(String(x))).join(' · ');

  const cabecalho = d.empresa.logoUrl
    ? `<img src="${esc(d.empresa.logoUrl)}" alt="${esc(d.empresa.nome)}" height="40" style="display:block;height:40px;max-width:200px;border:0;">`
    : `<span style="font-size:20px;font-weight:800;color:#0D1A13;letter-spacing:-0.3px;">${esc(d.empresa.nome)}</span>`;

  const botao = d.linkPagamento
    ? `<tr><td align="center" style="padding:8px 32px 8px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td align="center" bgcolor="${cor}" style="border-radius:12px;">
            <a href="${esc(d.linkPagamento)}" target="_blank"
               style="display:inline-block;padding:16px 40px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px;font-family:Arial,Helvetica,sans-serif;">
              Pagar fatura
            </a>
          </td></tr></table>
      </td></tr>`
    : '';

  const pix = d.pixCopiaCola
    ? `<tr><td style="padding:20px 32px 4px;">
        <p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#0D1A13;">Prefere pagar com PIX?</p>
        <p style="margin:0 0 10px;font-size:13px;color:#4A5850;line-height:1.5;">Copie o código abaixo e cole na opção <b>PIX Copia e Cola</b> do app do seu banco.</p>
        <div style="background:#F4F7F5;border:1px dashed #C9D6CE;border-radius:10px;padding:12px 14px;font-family:'Courier New',Courier,monospace;font-size:12px;color:#0D1A13;word-break:break-all;line-height:1.5;">${esc(d.pixCopiaCola)}</div>
      </td></tr>`
    : '';

  const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><title>${esc(assunto)}</title></head>
<body style="margin:0;padding:0;background:#F1F4F2;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(`${s.txt} · ${d.valor} · vencimento ${d.vencimento}`)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F1F4F2" style="background:#F1F4F2;">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;font-family:Arial,Helvetica,sans-serif;">
    <tr><td style="padding:0 4px 18px;">${cabecalho}</td></tr>
    <tr><td bgcolor="#ffffff" style="background:#ffffff;border-radius:18px;border:1px solid #E3EAE5;overflow:hidden;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td height="6" bgcolor="${cor}" style="background:${cor};font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td style="padding:30px 32px 6px;">
          <span style="display:inline-block;padding:6px 12px;border-radius:999px;background:${s.fundo};color:${s.cor};font-size:12px;font-weight:700;letter-spacing:0.2px;">${esc(s.txt)}</span>
          <h1 style="margin:16px 0 0;font-size:24px;line-height:1.25;color:#0D1A13;font-weight:800;">${esc(titulo)}</h1>
        </td></tr>
        <tr><td style="padding:18px 32px 6px;">
          <p style="margin:0;font-size:15px;line-height:1.6;color:#1E2B24;">${msgHtml}</p>
        </td></tr>
        <tr><td style="padding:18px 32px 22px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F7FAF8;border:1px solid #E3EAE5;border-radius:14px;">
            <tr>
              <td style="padding:18px 20px;">
                <p style="margin:0;font-size:12px;color:#5D6B63;text-transform:uppercase;letter-spacing:0.8px;font-weight:700;">Valor</p>
                <p style="margin:4px 0 0;font-size:28px;font-weight:800;color:#0D1A13;letter-spacing:-0.5px;">${esc(d.valor)}</p>
              </td>
              <td align="right" style="padding:18px 20px;">
                <p style="margin:0;font-size:12px;color:#5D6B63;text-transform:uppercase;letter-spacing:0.8px;font-weight:700;">Vencimento</p>
                <p style="margin:4px 0 0;font-size:18px;font-weight:700;color:${d.tipo === 'after' ? '#B42318' : '#0D1A13'};">${esc(d.vencimento)}</p>
              </td>
            </tr>
            ${d.referencia ? `<tr><td colspan="2" style="padding:0 20px 16px;font-size:13px;color:#4A5850;border-top:1px solid #E3EAE5;padding-top:12px;">${esc(d.referencia)}</td></tr>` : ''}
          </table>
        </td></tr>
        ${botao}
        ${pix}
        <tr><td style="padding:22px 32px 30px;">
          <p style="margin:0;font-size:13px;color:#5D6B63;line-height:1.6;">Se você já pagou, desconsidere esta mensagem. A baixa pode levar até 1 dia útil.</p>
        </td></tr>
      </table>
    </td></tr>
    <tr><td align="center" style="padding:20px 12px 0;">
      <p style="margin:0;font-size:12px;color:#5D6B63;line-height:1.6;">Você recebeu este e-mail porque é cliente da <b>${esc(d.empresa.nome)}</b>.${contato ? `<br>Dúvidas? ${contato}` : ''}</p>
      <p style="margin:10px 0 0;font-size:11px;color:#8D9A92;">Enviado com V5 Cloud</p>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;

  const texto = [
    `${titulo} — ${d.empresa.nome}`,
    '',
    `Olá, ${d.clienteNome}!`,
    d.mensagem,
    '',
    `Valor: ${d.valor}`,
    `Vencimento: ${d.vencimento}`,
    d.referencia ? `Referência: ${d.referencia}` : '',
    d.linkPagamento ? `Pagar: ${d.linkPagamento}` : '',
    d.pixCopiaCola ? `PIX Copia e Cola: ${d.pixCopiaCola}` : '',
    '',
    'Se você já pagou, desconsidere esta mensagem.',
  ].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');

  return { assunto, html, texto };
}
