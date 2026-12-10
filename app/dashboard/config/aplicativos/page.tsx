"use client"
import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Smartphone, Users, Wrench, Share2, Copy, Check, ExternalLink, Globe, Monitor } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';


export default function AplicativosPage() {
  const { carregando: carregandoAuth } = useAuth();
  const [copied, setCopied] = useState<string | null>(null);

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const linkCliente = 'https://v5cloud-app.vercel.app/';
  const linkTecnico = `${baseUrl}/tecnico`;

  function copiarLink(url: string, tipo: string) {
    navigator.clipboard.writeText(url);
    setCopied(tipo);
    setTimeout(() => setCopied(null), 2000);
  }

  function compartilharWhatsApp(url: string, tipo: string) {
    const msg = tipo === 'cliente'
      ? `Acesse o aplicativo para acompanhar sua internet. Abra no navegador do celular e instale como app:\n${url}`
      : `Acesse o aplicativo do técnico. Abra no navegador do celular e instale como app:\n${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  }

  if (carregandoAuth) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-400"></div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6 bg-[#0a0a0a] min-h-screen text-zinc-50 font-sans relative">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <h1 className="text-2xl font-black uppercase tracking-tight font-mono text-white flex items-center gap-2">
          <Smartphone className="w-6 h-6 text-emerald-400" />
          Aplicativos
        </h1>
        <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-1.5">
          <Globe className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 font-bold">PWA — Progressive Web App</span>
        </div>
      </div>
      <p className="text-xs text-zinc-500 font-mono -mt-4">Apps instaláveis para clientes e técnicos — sem necessidade de loja</p>

      {/* Cards dos Apps */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* App do Cliente */}
        <Card className="border border-zinc-900 bg-zinc-900/40 backdrop-blur">
          <CardHeader className="border-b border-zinc-900/85 pb-4">
            <CardTitle className="text-[10px] uppercase font-mono tracking-widest text-zinc-500 font-bold flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-400" />
              App do Cliente
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center gap-4 p-4 rounded-xl bg-zinc-800/50 border border-zinc-800">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500/30 to-emerald-600/10 border border-emerald-500/20 flex items-center justify-center flex-shrink-0">
                <Smartphone className="w-7 h-7 text-emerald-400" />
              </div>
              <div>
                <h3 className="text-white font-bold text-sm font-mono">V5 Fibra</h3>
                <p className="text-zinc-500 text-[11px] mt-0.5 font-mono">Faturas, chamados e informações da conexão</p>
              </div>
            </div>

            <div className="space-y-3">
              <a
                href={linkCliente}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 px-4 rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition-all duration-200 shadow-lg shadow-emerald-500/10"
              >
                <ExternalLink className="w-4 h-4" />
                Abrir App do Cliente
              </a>
              <div className="flex gap-2">
                <button
                  onClick={() => copiarLink(linkCliente, 'cliente')}
                  className="flex-1 flex items-center justify-center gap-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 py-2 px-3 rounded-lg text-[11px] font-mono font-bold uppercase tracking-wider transition-all duration-200"
                >
                  {copied === 'cliente' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied === 'cliente' ? 'Copiado!' : 'Copiar Link'}
                </button>
                <button
                  onClick={() => compartilharWhatsApp(linkCliente, 'cliente')}
                  className="flex-1 flex items-center justify-center gap-2 bg-green-800/50 hover:bg-green-700/50 border border-green-700/30 text-green-400 py-2 px-3 rounded-lg text-[11px] font-mono font-bold uppercase tracking-wider transition-all duration-200"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  WhatsApp
                </button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* App do Técnico */}
        <Card className="border border-zinc-900 bg-zinc-900/40 backdrop-blur">
          <CardHeader className="border-b border-zinc-900/85 pb-4">
            <CardTitle className="text-[10px] uppercase font-mono tracking-widest text-zinc-500 font-bold flex items-center gap-2">
              <Wrench className="w-4 h-4 text-blue-400" />
              App do Técnico
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center gap-4 p-4 rounded-xl bg-zinc-800/50 border border-zinc-800">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500/30 to-blue-600/10 border border-blue-500/20 flex items-center justify-center flex-shrink-0">
                <Wrench className="w-7 h-7 text-blue-400" />
              </div>
              <div>
                <h3 className="text-white font-bold text-sm font-mono">V5 Cloud Técnico</h3>
                <p className="text-zinc-500 text-[11px] mt-0.5 font-mono">Ordens de serviço, navegação e fotos</p>
              </div>
            </div>

            <div className="space-y-3">
              <a
                href={linkTecnico}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white py-2.5 px-4 rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition-all duration-200 shadow-lg shadow-blue-500/10"
              >
                <ExternalLink className="w-4 h-4" />
                Abrir App do Técnico
              </a>
              <div className="flex gap-2">
                <button
                  onClick={() => copiarLink(linkTecnico, 'tecnico')}
                  className="flex-1 flex items-center justify-center gap-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 py-2 px-3 rounded-lg text-[11px] font-mono font-bold uppercase tracking-wider transition-all duration-200"
                >
                  {copied === 'tecnico' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied === 'tecnico' ? 'Copiado!' : 'Copiar Link'}
                </button>
                <button
                  onClick={() => compartilharWhatsApp(linkTecnico, 'tecnico')}
                  className="flex-1 flex items-center justify-center gap-2 bg-green-800/50 hover:bg-green-700/50 border border-green-700/30 text-green-400 py-2 px-3 rounded-lg text-[11px] font-mono font-bold uppercase tracking-wider transition-all duration-200"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  WhatsApp
                </button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Instruções PWA */}
      <Card className="border border-zinc-900 bg-zinc-900/40 backdrop-blur">
        <CardHeader className="border-b border-zinc-900/85 pb-4">
          <CardTitle className="text-[10px] uppercase font-mono tracking-widest text-zinc-500 font-bold flex items-center gap-2">
            <Monitor className="w-4 h-4 text-amber-400" />
            Como instalar no celular
          </CardTitle>
        </CardHeader>
        <CardContent className="p-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Android */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-7 h-7 rounded-lg bg-green-500/20 border border-green-500/30 text-green-400 flex items-center justify-center text-xs font-bold">A</span>
                <h4 className="text-white text-sm font-bold font-mono">Android (Chrome)</h4>
              </div>
              {[
                'Abra o link no Google Chrome',
                'Toque no banner "Instalar" que aparece automaticamente',
                'Ou toque nos 3 pontinhos (⋮) → "Instalar aplicativo"',
                'O app aparecerá na tela inicial como um app normal',
              ].map((step, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-zinc-800/30 border border-zinc-800/50">
                  <span className="w-5 h-5 rounded-full bg-green-500/20 border border-green-500/30 text-green-400 flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5">{i + 1}</span>
                  <p className="text-zinc-400 text-[11px] leading-relaxed font-mono">{step}</p>
                </div>
              ))}
            </div>

            {/* iOS */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-7 h-7 rounded-lg bg-blue-500/20 border border-blue-500/30 text-blue-400 flex items-center justify-center text-xs font-bold">i</span>
                <h4 className="text-white text-sm font-bold font-mono">iPhone / iPad (Safari)</h4>
              </div>
              {[
                'Abra o link no Safari (obrigatório)',
                'Toque no botão de compartilhar (↑)',
                'Role para baixo e toque em "Adicionar à Tela de Início"',
                'Confirme tocando em "Adicionar"',
              ].map((step, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-zinc-800/30 border border-zinc-800/50">
                  <span className="w-5 h-5 rounded-full bg-blue-500/20 border border-blue-500/30 text-blue-400 flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5">{i + 1}</span>
                  <p className="text-zinc-400 text-[11px] leading-relaxed font-mono">{step}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 p-3 rounded-lg bg-amber-500/5 border border-amber-500/20">
            <p className="text-amber-400/80 text-[11px] leading-relaxed font-mono">
              <strong>Vantagem do PWA:</strong> Não precisa de loja (Play Store / App Store), não precisa de APK, funciona em Android e iPhone, e atualiza automaticamente.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
