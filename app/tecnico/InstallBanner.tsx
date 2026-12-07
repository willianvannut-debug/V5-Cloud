'use client';

import { useEffect, useState } from 'react';
import { Download, X, Share, PlusSquare } from 'lucide-react';

type Plataforma = 'android' | 'ios' | null;

export default function InstallBanner() {
  const [plataforma, setPlataforma] = useState<Plataforma>(null);
  const [mostrar, setMostrar] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [instalando, setInstalando] = useState(false);

  useEffect(() => {
    // Já está instalado como PWA?
    if (window.matchMedia('(display-mode: standalone)').matches) return;
    // @ts-ignore
    if ((window.navigator as any).standalone === true) return;

    // Já dispensou?
    try {
      const dispensado = localStorage.getItem('v5-pwa-dispensado');
      if (dispensado) {
        const quando = parseInt(dispensado);
        // Mostra de novo depois de 7 dias
        if (Date.now() - quando < 7 * 24 * 60 * 60 * 1000) return;
      }
    } catch {}

    const ua = navigator.userAgent.toLowerCase();
    const isIOS = /iphone|ipad|ipod/.test(ua) && !(window as any).MSStream;
    const isAndroid = /android/.test(ua);

    if (isIOS) {
      setPlataforma('ios');
      setMostrar(true);
    } else if (isAndroid) {
      setPlataforma('android');
      // Espera o evento beforeinstallprompt
      const handler = (e: Event) => {
        e.preventDefault();
        setDeferredPrompt(e);
        setMostrar(true);
      };
      window.addEventListener('beforeinstallprompt', handler);
      // Se não disparar em 3s, mostra mesmo assim com instruções manuais
      const timeout = setTimeout(() => {
        setMostrar(true);
      }, 3000);
      return () => {
        window.removeEventListener('beforeinstallprompt', handler);
        clearTimeout(timeout);
      };
    }
  }, []);

  const dispensar = () => {
    setMostrar(false);
    try {
      localStorage.setItem('v5-pwa-dispensado', Date.now().toString());
    } catch {}
  };

  const instalarAndroid = async () => {
    if (!deferredPrompt) return;
    setInstalando(true);
    deferredPrompt.prompt();
    const result = await deferredPrompt.userChoice;
    if (result.outcome === 'accepted') {
      setMostrar(false);
    }
    setDeferredPrompt(null);
    setInstalando(false);
  };

  if (!mostrar) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[9999] animate-slide-up">
      <div className="mx-3 mb-3 bg-zinc-900 border border-zinc-700 rounded-2xl p-4 shadow-2xl shadow-black/50">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-emerald-600 rounded-xl flex items-center justify-center shrink-0">
              <span className="text-white font-black text-lg">V5</span>
            </div>
            <div>
              <h3 className="text-white font-bold text-sm">Instale o V5 Técnico</h3>
              <p className="text-zinc-400 text-xs mt-0.5">
                Acesse rápido direto da tela inicial
              </p>
            </div>
          </div>
          <button
            onClick={dispensar}
            className="text-zinc-500 hover:text-zinc-300 p-1 -mr-1 -mt-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Conteúdo por plataforma */}
        {plataforma === 'android' && (
          <div className="mt-4">
            {deferredPrompt ? (
              <button
                onClick={instalarAndroid}
                disabled={instalando}
                className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm py-3 rounded-xl transition-colors"
              >
                <Download className="w-5 h-5" />
                {instalando ? 'Instalando...' : 'Instalar App'}
              </button>
            ) : (
              <div className="bg-zinc-800/50 rounded-xl p-3 space-y-2">
                <p className="text-zinc-300 text-xs font-medium">Para instalar:</p>
                <div className="flex items-center gap-2 text-zinc-400 text-xs">
                  <span className="bg-zinc-700 text-white w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0">1</span>
                  Toque em <strong className="text-white">⋮</strong> (menu do Chrome)
                </div>
                <div className="flex items-center gap-2 text-zinc-400 text-xs">
                  <span className="bg-zinc-700 text-white w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0">2</span>
                  Toque em <strong className="text-white">"Adicionar à tela inicial"</strong>
                </div>
              </div>
            )}
          </div>
        )}

        {plataforma === 'ios' && (
          <div className="mt-4 bg-zinc-800/50 rounded-xl p-3 space-y-2">
            <p className="text-zinc-300 text-xs font-medium">Para instalar no iPhone:</p>
            <div className="flex items-center gap-2 text-zinc-400 text-xs">
              <span className="bg-zinc-700 text-white w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0">1</span>
              Toque em <Share className="w-3.5 h-3.5 text-blue-400 inline shrink-0" /> <strong className="text-white">(Compartilhar)</strong>
            </div>
            <div className="flex items-center gap-2 text-zinc-400 text-xs">
              <span className="bg-zinc-700 text-white w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0">2</span>
              Toque em <PlusSquare className="w-3.5 h-3.5 text-blue-400 inline shrink-0" /> <strong className="text-white">"Adicionar à Tela de Início"</strong>
            </div>
          </div>
        )}

        <p className="text-zinc-500 text-[10px] text-center mt-3">
          Funciona como um app, sem ocupar espaço
        </p>
      </div>

      <style>{`
        @keyframes slide-up {
          from { transform: translateY(100%); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        .animate-slide-up {
          animation: slide-up 0.4s ease-out;
        }
      `}</style>
    </div>
  );
}
