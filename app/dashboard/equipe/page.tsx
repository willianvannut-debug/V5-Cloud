// ================================================================================
// 👥 EQUIPE - V5 CLOUD (Membros, Avaliações e Métricas de OS)
// app/dashboard/equipe/page.tsx
// ================================================================================

"use client"
import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Users,
  Star,
  ClipboardList,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  RefreshCw,
  AlertCircle,
  Shield,
  Wrench,
  Headphones,
  Crown,
  TrendingUp,
  Copy,
  Check,
  KeyRound,
  Eye,
  EyeOff,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------
interface MembroEquipe {
  id: string;
  nome: string;
  email: string;
  role: string;
  criado_em: string;
  avaliacoes: {
    media: number | null;
    total: number;
    distribuicao: Record<number, number>;
  };
  os: {
    total: number;
    concluidas: number;
    abertas: number;
    canceladas: number;
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const ROLE_CONFIG: Record<string, { label: string; icon: React.ReactNode; cor: string }> = {
  superadmin: { label: 'Super Admin', icon: <Crown className="w-3.5 h-3.5" />, cor: 'text-amber-400 bg-amber-500/10 border-amber-500/30' },
  gerente: { label: 'Gerente', icon: <Shield className="w-3.5 h-3.5" />, cor: 'text-blue-400 bg-blue-500/10 border-blue-500/30' },
  tecnico: { label: 'Técnico', icon: <Wrench className="w-3.5 h-3.5" />, cor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30' },
  atendente: { label: 'Atendente', icon: <Headphones className="w-3.5 h-3.5" />, cor: 'text-purple-400 bg-purple-500/10 border-purple-500/30' },
};

function getRoleInfo(role: string) {
  return ROLE_CONFIG[role?.toLowerCase()] || { label: role || 'Membro', icon: <Users className="w-3.5 h-3.5" />, cor: 'text-zinc-400 bg-zinc-800 border-zinc-700' };
}

function formatarData(val: string): string {
  if (!val) return '—';
  try {
    return new Date(val).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return '—';
  }
}

// ---------------------------------------------------------------------------
// Componente de estrelas
// ---------------------------------------------------------------------------
function Estrelas({ nota, tamanho = 'w-4 h-4' }: { nota: number; tamanho?: string }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${tamanho} ${n <= Math.round(nota) ? 'text-amber-400 fill-amber-400' : 'text-zinc-700'}`}
        />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Barra de distribuição de notas
// ---------------------------------------------------------------------------
function BarraDistribuicao({ distribuicao, total }: { distribuicao: Record<number, number>; total: number }) {
  if (total === 0) return <span className="text-[11px] text-zinc-600 font-mono">Sem avaliações</span>;

  return (
    <div className="space-y-1">
      {[5, 4, 3, 2, 1].map((nota) => {
        const count = distribuicao[nota] || 0;
        const pct = total > 0 ? (count / total) * 100 : 0;
        return (
          <div key={nota} className="flex items-center gap-2 text-[10px] font-mono">
            <span className="text-zinc-500 w-3 text-right">{nota}</span>
            <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400" />
            <div className="flex-1 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400 rounded-full transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-zinc-500 w-5 text-right">{count}</span>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Card de membro
// ---------------------------------------------------------------------------
function CardMembro({ membro }: { membro: MembroEquipe }) {
  const roleInfo = getRoleInfo(membro.role);
  const temAvaliacao = membro.avaliacoes.total > 0;
  const taxaConclusao = membro.os.total > 0
    ? Math.round((membro.os.concluidas / membro.os.total) * 100)
    : null;

  return (
    <Card className="border border-zinc-900 bg-zinc-900/40 backdrop-blur hover:border-zinc-700 transition-all">
      <CardContent className="p-5 space-y-4">
        {/* Header do membro */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-sm font-bold font-mono text-white uppercase">
              {membro.nome.charAt(0)}
            </div>
            <div>
              <h3 className="font-bold text-white text-sm">{membro.nome}</h3>
              <p className="text-[11px] text-zinc-500 font-mono">{membro.email}</p>
            </div>
          </div>
          <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] uppercase font-bold border ${roleInfo.cor}`}>
            {roleInfo.icon}
            {roleInfo.label}
          </span>
        </div>

        {/* Avaliação */}
        <div className="p-3 bg-black/30 rounded-xl border border-zinc-900 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Avaliação dos Clientes</span>
            {temAvaliacao && (
              <span className="text-xs font-mono text-zinc-400">
                {membro.avaliacoes.total} avaliação{membro.avaliacoes.total !== 1 ? 'ões' : ''}
              </span>
            )}
          </div>

          {temAvaliacao ? (
            <div className="flex items-start gap-4">
              <div className="text-center">
                <div className="text-2xl font-black font-mono text-amber-400">
                  {membro.avaliacoes.media!.toFixed(1)}
                </div>
                <Estrelas nota={membro.avaliacoes.media!} tamanho="w-3 h-3" />
              </div>
              <div className="flex-1">
                <BarraDistribuicao distribuicao={membro.avaliacoes.distribuicao} total={membro.avaliacoes.total} />
              </div>
            </div>
          ) : (
            <div className="text-center py-2">
              <Star className="w-5 h-5 text-zinc-700 mx-auto mb-1" />
              <span className="text-[11px] text-zinc-600 font-mono">Nenhuma avaliação ainda</span>
            </div>
          )}
        </div>

        {/* Métricas de OS */}
        <div className="grid grid-cols-4 gap-2">
          <div className="text-center p-2 bg-black/30 rounded-lg border border-zinc-900">
            <ClipboardList className="w-3.5 h-3.5 text-zinc-500 mx-auto mb-1" />
            <div className="text-sm font-black font-mono text-white">{membro.os.total}</div>
            <span className="text-[9px] font-mono text-zinc-600 uppercase">Total</span>
          </div>
          <div className="text-center p-2 bg-black/30 rounded-lg border border-zinc-900">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 mx-auto mb-1" />
            <div className="text-sm font-black font-mono text-emerald-400">{membro.os.concluidas}</div>
            <span className="text-[9px] font-mono text-zinc-600 uppercase">Concluídas</span>
          </div>
          <div className="text-center p-2 bg-black/30 rounded-lg border border-zinc-900">
            <Clock className="w-3.5 h-3.5 text-amber-400 mx-auto mb-1" />
            <div className="text-sm font-black font-mono text-amber-400">{membro.os.abertas}</div>
            <span className="text-[9px] font-mono text-zinc-600 uppercase">Abertas</span>
          </div>
          <div className="text-center p-2 bg-black/30 rounded-lg border border-zinc-900">
            <XCircle className="w-3.5 h-3.5 text-red-400 mx-auto mb-1" />
            <div className="text-sm font-black font-mono text-red-400">{membro.os.canceladas}</div>
            <span className="text-[9px] font-mono text-zinc-600 uppercase">Canceladas</span>
          </div>
        </div>

        {/* Taxa de conclusão */}
        {taxaConclusao !== null && membro.os.total > 0 && (
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-zinc-500 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" /> Taxa de conclusão
            </span>
            <span className={`font-bold ${taxaConclusao >= 80 ? 'text-emerald-400' : taxaConclusao >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
              {taxaConclusao}%
            </span>
          </div>
        )}

        {/* Membro desde */}
        <div className="text-[10px] font-mono text-zinc-600 text-right">
          Membro desde {formatarData(membro.criado_em)}
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Página principal
// ---------------------------------------------------------------------------
export default function EquipePage() {
  const { operador, empresa } = useAuth();

  // Código de convite
  const [copiado, setCopiado] = useState(false);
  const [codigoVisivel, setCodigoVisivel] = useState(false);
  const codigoConvite = (empresa as any)?.codigoConvite || (empresa as any)?.codigo_convite || '';
  const copiarCodigo = () => {
    if (!codigoConvite) return;
    navigator.clipboard.writeText(codigoConvite).then(() => {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    });
  };
  const revelarCodigo = () => {
    setCodigoVisivel(true);
    setTimeout(() => setCodigoVisivel(false), 60000); // esconde após 1 minuto
  };

  const [membros, setMembros] = useState<MembroEquipe[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [filtroRole, setFiltroRole] = useState<string>('todos');

  const buscarEquipe = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const res = await fetch('/api/equipe');
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.erro || `Erro ${res.status}`);
      }
      const json = await res.json();
      setMembros(json.membros || []);
    } catch (e: any) {
      setErro(e.message || 'Erro ao buscar equipe');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    buscarEquipe();
  }, [buscarEquipe]);

  // Filtro por role
  const membrosFiltrados = filtroRole === 'todos'
    ? membros
    : membros.filter((m) => m.role?.toLowerCase() === filtroRole);

  // Resumo geral
  const totalMembros = membros.length;
  const tecnicos = membros.filter((m) => m.role?.toLowerCase() === 'tecnico');
  const mediaGeral = tecnicos.length > 0
    ? tecnicos.reduce((acc, m) => acc + (m.avaliacoes.media || 0), 0) / tecnicos.filter(m => m.avaliacoes.media !== null).length
    : null;
  const totalAvaliacoes = membros.reduce((acc, m) => acc + m.avaliacoes.total, 0);
  const totalOS = membros.reduce((acc, m) => acc + m.os.total, 0);

  // Roles únicas disponíveis
  const rolesDisponiveis = Array.from(new Set(membros.map((m) => m.role?.toLowerCase()).filter(Boolean)));

  return (
    <div className="p-8 space-y-6 bg-[#0a0a0a] min-h-screen text-zinc-50 font-sans w-full">

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight font-mono text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-emerald-400" /> Equipe
          </h1>
          <p className="text-zinc-400 text-sm mt-0.5">
            Membros, avaliações dos clientes e métricas de desempenho.
          </p>
        </div>

        <button
          onClick={buscarEquipe}
          disabled={carregando}
          className="p-2.5 rounded-xl border bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800 transition-all cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${carregando ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Código de Convite da Equipe */}
      {codigoConvite && (
        <Card className="border border-zinc-800 bg-zinc-900/80 backdrop-blur">
          <CardContent className="p-5 flex flex-col gap-4">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center">
                  <KeyRound className="w-5 h-5 text-white" />
                </div>
                <div>
                  <span className="text-xs font-mono uppercase tracking-wider text-white block">Código de Convite da Equipe</span>
                  <p className="text-xs text-zinc-400 mt-1">Clique em revelar para visualizar o código.</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {codigoVisivel ? (
                  <>
                    <span className="px-5 py-2.5 bg-black/60 border border-zinc-700 rounded-xl text-2xl font-black font-mono text-white tracking-[0.3em] select-all">
                      {codigoConvite}
                    </span>
                    <button
                      onClick={copiarCodigo}
                      className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                        copiado
                          ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-400'
                          : 'bg-zinc-800 border-zinc-700 text-white hover:bg-zinc-700'
                      }`}
                      title="Copiar código"
                    >
                      {copiado ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={() => setCodigoVisivel(false)}
                      className="p-2.5 rounded-xl border bg-zinc-800 border-zinc-700 text-white hover:bg-zinc-700 transition-all cursor-pointer"
                      title="Esconder código"
                    >
                      <EyeOff className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <button
                    onClick={revelarCodigo}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl border bg-zinc-800 border-zinc-700 text-white hover:bg-zinc-700 transition-all cursor-pointer text-xs font-mono uppercase tracking-wider"
                  >
                    <Eye className="w-4 h-4" />
                    Revelar código
                  </button>
                )}
              </div>
            </div>
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20">
              <ShieldAlert className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
              <p className="text-xs text-amber-300/90 leading-relaxed">
                <strong>Atenção:</strong> Este código é confidencial. Compartilhe apenas com pessoas que farão parte da sua equipe. Não divulgue publicamente.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Cards de resumo */}
      {!carregando && membros.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="border border-zinc-900 bg-zinc-900/40 backdrop-blur">
            <CardContent className="p-5 flex flex-col justify-between h-28">
              <div className="flex justify-between items-center text-zinc-400">
                <span className="text-xs font-mono uppercase tracking-wider">Membros</span>
                <Users className="w-4 h-4 text-emerald-400" />
              </div>
              <h3 className="text-3xl font-black font-mono text-white">{totalMembros}</h3>
            </CardContent>
          </Card>

          <Card className="border border-zinc-900 bg-zinc-900/40 backdrop-blur">
            <CardContent className="p-5 flex flex-col justify-between h-28">
              <div className="flex justify-between items-center text-zinc-400">
                <span className="text-xs font-mono uppercase tracking-wider">Nota Média</span>
                <Star className="w-4 h-4 text-amber-400" />
              </div>
              <div className="flex items-center gap-2">
                <h3 className="text-3xl font-black font-mono text-amber-400">
                  {mediaGeral ? mediaGeral.toFixed(1) : '—'}
                </h3>
                {mediaGeral && <Estrelas nota={mediaGeral} tamanho="w-3.5 h-3.5" />}
              </div>
            </CardContent>
          </Card>

          <Card className="border border-zinc-900 bg-zinc-900/40 backdrop-blur">
            <CardContent className="p-5 flex flex-col justify-between h-28">
              <div className="flex justify-between items-center text-zinc-400">
                <span className="text-xs font-mono uppercase tracking-wider">Avaliações</span>
                <Star className="w-4 h-4 text-emerald-400" />
              </div>
              <h3 className="text-3xl font-black font-mono text-white">{totalAvaliacoes}</h3>
            </CardContent>
          </Card>

          <Card className="border border-zinc-900 bg-zinc-900/40 backdrop-blur">
            <CardContent className="p-5 flex flex-col justify-between h-28">
              <div className="flex justify-between items-center text-zinc-400">
                <span className="text-xs font-mono uppercase tracking-wider">OS Total</span>
                <ClipboardList className="w-4 h-4 text-emerald-400" />
              </div>
              <h3 className="text-3xl font-black font-mono text-white">{totalOS}</h3>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filtro por cargo */}
      {!carregando && membros.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setFiltroRole('todos')}
            className={`px-4 py-2 rounded-xl text-xs font-mono uppercase font-bold transition-all cursor-pointer border ${
              filtroRole === 'todos'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:bg-zinc-800'
            }`}
          >
            Todos ({totalMembros})
          </button>
          {rolesDisponiveis.map((role) => {
            const info = getRoleInfo(role);
            const count = membros.filter((m) => m.role?.toLowerCase() === role).length;
            return (
              <button
                key={role}
                onClick={() => setFiltroRole(role)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-mono uppercase font-bold transition-all cursor-pointer border ${
                  filtroRole === role
                    ? info.cor
                    : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:bg-zinc-800'
                }`}
              >
                {info.icon}
                {info.label} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Loading */}
      {carregando && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
          <span className="ml-3 text-sm font-mono text-zinc-400">Carregando equipe...</span>
        </div>
      )}

      {/* Erro */}
      {erro && !carregando && (
        <div className="flex items-center justify-center py-12 gap-3">
          <AlertCircle className="w-5 h-5 text-red-400" />
          <span className="text-sm font-mono text-red-400">{erro}</span>
        </div>
      )}

      {/* Grid de membros */}
      {!carregando && !erro && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {membrosFiltrados.length === 0 ? (
            <div className="col-span-full p-12 text-center border border-dashed border-zinc-800 rounded-xl text-zinc-500 text-xs font-mono">
              Nenhum membro encontrado{filtroRole !== 'todos' ? ` com o cargo "${getRoleInfo(filtroRole).label}"` : ''}.
            </div>
          ) : (
            membrosFiltrados.map((membro) => (
              <CardMembro key={membro.id} membro={membro} />
            ))
          )}
        </div>
      )}
    </div>
  );
}
