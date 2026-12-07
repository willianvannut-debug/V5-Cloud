"use client"
import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  MessageSquare,
  Save,
  CheckCircle2,
  RotateCcw,
  Eye,
  Loader2,
  Info,
  Copy,
  Check
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const TEMPLATE_PADRAO = `Olá {nome}!

Segue sua fatura:

📋 {descricao}
💰 Valor: *{valor}*
📅 Vencimento: {vencimento}
💳 Forma: {tipo}
{link_pagamento}

Em caso de duvidas, entre em contato.
Obrigado! 🙏`;

const VARIAVEIS = [
  { chave: '{nome}', desc: 'Nome do cliente', exemplo: 'João Silva' },
  { chave: '{valor}', desc: 'Valor da fatura', exemplo: 'R$ 197,00' },
  { chave: '{vencimento}', desc: 'Data de vencimento', exemplo: '15/12/2026' },
  { chave: '{tipo}', desc: 'Tipo de cobrança', exemplo: 'BOLETO' },
  { chave: '{descricao}', desc: 'Descrição da fatura', exemplo: 'Mensalidade Internet 100MB' },
  { chave: '{link_pagamento}', desc: 'Link do boleto/PIX (inserido automaticamente)', exemplo: 'https://...' },
];

export default function MensagensTemplatesPage() {
  const { empresa } = useAuth();
  const [template, setTemplate] = useState('');
  const [templateOriginal, setTemplateOriginal] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [salvo, setSalvo] = useState(false);
  const [previewAberto, setPreviewAberto] = useState(false);
  const [copiado, setCopiado] = useState<string | null>(null);

  useEffect(() => {
    carregarTemplate();
  }, []);

  const carregarTemplate = async () => {
    try {
      const res = await fetch('/api/mensagens-templates?tipo=whatsapp_boleto');
      const data = await res.json();
      setTemplate(data.template || TEMPLATE_PADRAO);
      setTemplateOriginal(data.template || TEMPLATE_PADRAO);
    } catch {
      setTemplate(TEMPLATE_PADRAO);
      setTemplateOriginal(TEMPLATE_PADRAO);
    } finally {
      setCarregando(false);
    }
  };

  const salvarTemplate = async () => {
    setSalvando(true);
    try {
      const res = await fetch('/api/mensagens-templates', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template, tipo: 'whatsapp_boleto' })
      });
      const data = await res.json();
      if (data.sucesso) {
        setTemplateOriginal(template);
        setSalvo(true);
        setTimeout(() => setSalvo(false), 3000);
      }
    } catch (err) {
      console.error('Erro ao salvar template:', err);
    } finally {
      setSalvando(false);
    }
  };

  const restaurarPadrao = () => {
    setTemplate(TEMPLATE_PADRAO);
  };

  const copiarVariavel = (chave: string) => {
    navigator.clipboard.writeText(chave);
    setCopiado(chave);
    setTimeout(() => setCopiado(null), 1500);
  };

  const gerarPreview = () => {
    return template
      .replace(/{nome}/g, 'João Silva')
      .replace(/{valor}/g, 'R$ 197,00')
      .replace(/{vencimento}/g, '15/12/2026')
      .replace(/{tipo}/g, 'BOLETO')
      .replace(/{descricao}/g, 'Mensalidade Internet 100MB')
      .replace(/{link_pagamento}/g, '\n\n📄 *Link do Boleto:*\nhttps://exemplo.com/boleto');
  };

  const temAlteracoes = template !== templateOriginal;

  if (carregando) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6 bg-[#0a0a0a] min-h-screen text-zinc-50 font-sans max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight font-mono text-white flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-emerald-400" />
            Mensagens Automáticas
          </h1>
          <p className="text-zinc-400 text-xs font-mono mt-1">
            Personalize as mensagens enviadas pelo WhatsApp
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={restaurarPadrao}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition-colors text-xs font-mono uppercase tracking-wider border border-zinc-700"
          >
            <RotateCcw className="w-4 h-4" />
            Restaurar Padrão
          </button>
          <button
            onClick={salvarTemplate}
            disabled={salvando || !temAlteracoes}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition-all ${
              salvo
                ? 'bg-emerald-600 text-white'
                : temAlteracoes
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-zinc-800 text-zinc-500 cursor-not-allowed border border-zinc-700'
            }`}
          >
            {salvando ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : salvo ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {salvo ? 'Salvo!' : 'Salvar'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Editor */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="bg-zinc-900/50 border border-zinc-800/80 rounded-xl">
            <CardHeader className="pb-3">
              <CardTitle className="text-xs uppercase font-mono tracking-wide text-zinc-300 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-green-400" />
                Template WhatsApp — Envio de Boleto/Fatura
              </CardTitle>
            </CardHeader>
            <CardContent>
              <textarea
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
                rows={16}
                className="w-full bg-black/80 border border-zinc-800 rounded-xl p-4 text-zinc-200 text-xs font-mono resize-y focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 placeholder-zinc-600"
                placeholder="Digite o template da mensagem..."
              />
              <div className="flex items-center justify-between mt-3">
                <p className="text-[11px] font-mono text-zinc-500">
                  Use as variáveis ao lado para personalizar a mensagem
                </p>
                <button
                  onClick={() => setPreviewAberto(!previewAberto)}
                  className="flex items-center gap-1.5 text-[11px] font-mono text-emerald-400 hover:text-emerald-300 transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {previewAberto ? 'Fechar Preview' : 'Ver Preview'}
                </button>
              </div>
            </CardContent>
          </Card>

          {/* Preview */}
          {previewAberto && (
            <Card className="bg-zinc-900/50 border border-zinc-800/80 rounded-xl">
              <CardHeader className="pb-3">
                <CardTitle className="text-xs uppercase font-mono tracking-wide text-zinc-300 flex items-center gap-2">
                  <Eye className="w-4 h-4 text-blue-400" />
                  Preview da Mensagem
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="bg-[#0b141a] rounded-xl p-4 border border-zinc-800">
                  <div className="bg-[#005c4b] rounded-lg p-3 max-w-md ml-auto">
                    <pre className="text-sm text-zinc-100 whitespace-pre-wrap font-sans leading-relaxed">
                      {gerarPreview()}
                    </pre>
                    <div className="text-right mt-1">
                      <span className="text-[10px] text-zinc-400">14:32 ✓✓</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar - Variáveis */}
        <div className="space-y-4">
          <Card className="bg-zinc-900/50 border border-zinc-800/80 rounded-xl">
            <CardHeader className="pb-3">
              <CardTitle className="text-xs uppercase font-mono tracking-wide text-zinc-300 flex items-center gap-2">
                <Info className="w-4 h-4 text-blue-400" />
                Variáveis Disponíveis
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {VARIAVEIS.map((v) => (
                <button
                  key={v.chave}
                  onClick={() => copiarVariavel(v.chave)}
                  className="w-full flex items-center justify-between p-2.5 rounded-lg bg-zinc-800/50 hover:bg-zinc-800 border border-zinc-700/50 hover:border-zinc-600 transition-all group text-left"
                >
                  <div>
                    <code className="text-emerald-400 text-[11px] font-mono font-bold">{v.chave}</code>
                    <p className="text-zinc-500 text-[10px] font-mono mt-0.5">{v.desc}</p>
                  </div>
                  {copiado === v.chave ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-zinc-600 group-hover:text-zinc-400 shrink-0" />
                  )}
                </button>
              ))}
            </CardContent>
          </Card>

          <Card className="bg-zinc-900/50 border border-zinc-800/80 rounded-xl">
            <CardHeader className="pb-3">
              <CardTitle className="text-xs uppercase font-mono tracking-wide text-zinc-300">💡 Dicas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[11px] font-mono text-zinc-400">
              <p>• Use <code className="text-emerald-400">*texto*</code> para <strong className="text-zinc-200">negrito</strong> no WhatsApp</p>
              <p>• Use <code className="text-emerald-400">_texto_</code> para <em className="text-zinc-200">itálico</em></p>
              <p>• O <code className="text-emerald-400">{'{link_pagamento}'}</code> é preenchido automaticamente com o link do boleto ou PIX</p>
              <p>• Emojis funcionam normalmente ✅</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
