"use client"
import { Lock, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function ModuloBloqueado() {
  const router = useRouter();
  return (
    <div className="flex-1 flex items-center justify-center min-h-[70vh]">
      <div className="text-center space-y-6 max-w-md">
        <div className="w-20 h-20 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto">
          <Lock className="w-10 h-10 text-amber-400" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-white font-mono mb-2">Módulo em Desenvolvimento</h1>
          <p className="text-zinc-400 text-sm leading-relaxed">
            Este recurso está sendo desenvolvido e será liberado em uma atualização futura. Fique ligado!
          </p>
        </div>
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
          <p className="text-xs text-zinc-500 font-mono uppercase tracking-wider">Status</p>
          <p className="text-amber-400 font-bold text-sm mt-1">🚧 Em breve</p>
        </div>
        <button
          onClick={() => router.push('/dashboard/caixa-cto')}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 rounded-xl text-sm font-bold transition-all cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar ao Mapa
        </button>
      </div>
    </div>
  );
}
