// ================================================================================
// 📊 RELATÓRIOS - V5 CLOUD (Dados Reais do Supabase)
// app/dashboard/relatorios/page.tsx
// ================================================================================

"use client"
import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart3,
  Users,
  ClipboardList,
  Star,
  Megaphone,
  Download,
  Calendar,
  RefreshCw,
  Tag,
  Lock,
  Search,
  ChevronDown,
  Loader2,
  FileText,
  AlertCircle,
} from 'lucide-react';
import { useSettings } from '@/context/SettingsContext';
import { useAuth } from '@/context/AuthContext';

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------
type TipoRelatorio = 'clientes' | 'os' | 'avaliacoes' | 'leads';

type ResumoAPI = {
  total: number;
  tipo: string;
  periodo: string;
};

// ---------------------------------------------------------------------------
// Configuração de abas
// ---------------------------------------------------------------------------
const ABAS: { id: TipoRelatorio; label: string; icon: React.ReactNode; desc: string }[] = [
  { id: 'clientes', label: 'Clientes', icon: <Users className="w-4 h-4" />, desc: 'Base de clientes cadastrados' },
  { id: 'os', label: 'Ordens de Serviço', icon: <ClipboardList className="w-4 h-4" />, desc: 'Histórico de OS abertas e concluídas' },
  { id: 'avaliacoes', label: 'Avaliações', icon: <Star className="w-4 h-4" />, desc: 'Avaliações dos técnicos pelos clientes' },
  { id: 'leads', label: 'Leads', icon: <Megaphone className="w-4 h-4" />, desc: 'Leads captados e status de conversão' },
];

// ---------------------------------------------------------------------------
// Colunas exibidas na tabela por tipo
// ---------------------------------------------------------------------------
const COLUNAS: Record<TipoRelatorio, { key: string; label: string; format?: (v: any) => string }[]> = {
  clientes: [
    { key: 'nome', label: 'Nome' },
    { key: 'cpf', label: 'CPF' },
    { key: 'telefone', label: 'Telefone' },
    { key: 'email', label: 'E-mail' },
    { key: 'cidade', label: 'Cidade' },
    { key: 'status', label: 'Status' },
    { key: 'created_at', label: 'Cadastro', format: formatarData },
  ],
  os: [
    { key: 'numero', label: 'Número' },
    { key: 'tipo', label: 'Tipo' },
    { key: 'status', label: 'Status' },
    { key: 'descricao', label: 'Descrição' },
    { key: 'agendada_para', label: 'Agendada', format: formatarData },
    { key: 'concluida_em', label: 'Concluída', format: formatarData },
    { key: 'created_at', label: 'Criada em', format: formatarData },
  ],
  avaliacoes: [
    { key: 'nota', label: 'Nota' },
    { key: 'comentario', label: 'Comentário' },
    { key: 'ordem_servico_id', label: 'OS ID' },
    { key: 'created_at', label: 'Data', format: formatarData },
  ],
  leads: [
    { key: 'nome', label: 'Nome' },
    { key: 'whatsapp', label: 'WhatsApp' },
    { key: 'cep', label: 'CEP' },
    { key: 'perfil', label: 'Perfil' },
    { key: 'status', label: 'Status' },
    { key: 'atendente', label: 'Atendente' },
    { key: 'tecnico', label: 'Técnico' },
    { key: 'plano_escolhido', label: 'Plano' },
    { key: 'created_at', label: 'Captado em', format: formatarData },
  ],
};

function formatarData(val: any): string {
  if (!val) return '—';
  try {
    return new Date(val).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return String(val);
  }
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------
export default function RelatoriosPage() {
  const { planoAtivo: planoAtivoSettings } = useSettings();
  const { operador, empresa } = useAuth();

  const [abaAtiva, setAbaAtiva] = useState<TipoRelatorio>('clientes');
  const [dados, setDados] = useState<any[]>([]);
  const [resumo, setResumo] = useState<ResumoAPI | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [busca, setBusca] = useState('');
  const [baixando, setBaixando] = useState(false);

  // Plano
  const planoDoContexto = empresa?.plano || operador?.empresa?.plano || planoAtivoSettings || 'essencial';
  const planoAtualFormatado = String(planoDoContexto).toLowerCase().trim();
  const isSuperAdmin = typeof window !== 'undefined' && localStorage.getItem('v5_role') === 'superadmin';
  const temAcessoRelatorios = isSuperAdmin || (planoAtualFormatado !== 'essencial');

  // ---------------------------------------------------------------------------
  // Buscar dados
  // ---------------------------------------------------------------------------
  const buscarDados = useCallback(async (tipo: TipoRelatorio) => {
    setCarregando(true);
    setErro('');
    try {
      const params = new URLSearchParams({ tipo });
      if (dataInicio) params.set('dataInicio', dataInicio);
      if (dataFim) params.set('dataFim', dataFim);

      const res = await fetch(`/api/relatorios?${params.toString()}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.erro || `Erro ${res.status}`);
      }

      const json = await res.json();
      setDados(json.dados || []);
      setResumo(json.resumo || null);
    } catch (e: any) {
      setErro(e.message || 'Erro ao buscar relatório');
      setDados([]);
      setResumo(null);
    } finally {
      setCarregando(false);
    }
  }, [dataInicio, dataFim]);

  // Carrega ao mudar aba ou filtros
  useEffect(() => {
    if (temAcessoRelatorios) {
      buscarDados(abaAtiva);
    }
  }, [abaAtiva, buscarDados, temAcessoRelatorios]);

  // ---------------------------------------------------------------------------
  // Download CSV
  // ---------------------------------------------------------------------------
  const baixarCSV = async () => {
    setBaixando(true);
    try {
      const params = new URLSearchParams({ tipo: abaAtiva, formato: 'csv' });
      if (dataInicio) params.set('dataInicio', dataInicio);
      if (dataFim) params.set('dataFim', dataFim);

      const res = await fetch(`/api/relatorios?${params.toString()}`);
      if (!res.ok) throw new Error('Erro ao gerar CSV');

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `relatorio_${abaAtiva}_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e: any) {
      setErro(e.message || 'Erro ao baixar CSV');
    } finally {
      setBaixando(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Filtro local por busca
  // ---------------------------------------------------------------------------
  const dadosFiltrados = busca.trim()
    ? dados.filter((item) => {
        const texto = JSON.stringify(item).toLowerCase();
        return texto.includes(busca.toLowerCase());
      })
    : dados;

  // ---------------------------------------------------------------------------
  // Bloqueio plano essencial
  // ---------------------------------------------------------------------------
  if (!temAcessoRelatorios) {
    return (
      <div className="p-6 md:p-10 min-h-screen bg-[#0a0a0a] flex items-center justify-center font-sans w-full">
        <div className="max-w-md w-full border border-zinc-800 bg-zinc-900/60 p-8 rounded-2xl backdrop-blur text-center shadow-2xl space-y-4">
          <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto border border-red-500/20">
            <Lock className="w-8 h-8 text-red-400" />
          </div>
          <h2 className="text-2xl font-black font-mono text-white uppercase tracking-tight">
            Recurso Indisponível no Plano Essencial
          </h2>
          <p className="text-zinc-400 text-sm leading-relaxed">
            Os relatórios estão disponíveis a partir do plano <strong className="text-emerald-400">PRO</strong>.
          </p>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Helpers de renderização
  // ---------------------------------------------------------------------------
  const abaInfo = ABAS.find((a) => a.id === abaAtiva)!;
  const colunas = COLUNAS[abaAtiva];

  const renderStatusBadge = (status: string) => {
    const s = String(status || '').toLowerCase();
    let cor = 'bg-zinc-800 text-zinc-300 border-zinc-700';
    if (s === 'ativo' || s === 'concluida' || s === 'convertido') cor = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
    else if (s === 'pendente' || s === 'aberta' || s === 'novo') cor = 'bg-amber-500/10 text-amber-400 border-amber-500/30';
    else if (s === 'cancelada' || s === 'inativo' || s === 'perdido') cor = 'bg-red-500/10 text-red-400 border-red-500/30';
    else if (s === 'em_andamento' || s === 'em andamento') cor = 'bg-blue-500/10 text-blue-400 border-blue-500/30';
    return (
      <span className={`px-2 py-0.5 rounded-lg text-[10px] uppercase font-bold border ${cor}`}>
        {status || '—'}
      </span>
    );
  };

  const renderNota = (nota: number) => {
    return (
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} className={`w-3.5 h-3.5 ${n <= nota ? 'text-amber-400 fill-amber-400' : 'text-zinc-700'}`} />
        ))}
        <span className="text-xs text-zinc-400 ml-1">({nota})</span>
      </div>
    );
  };

  const renderCelula = (item: any, col: (typeof colunas)[0]) => {
    const val = item[col.key];
    if (col.key === 'status') return renderStatusBadge(val);
    if (col.key === 'nota' && abaAtiva === 'avaliacoes') return renderNota(val);
    if (col.format) return <span>{col.format(val)}</span>;
    if (val === null || val === undefined) return <span className="text-zinc-600">—</span>;
    // Truncar textos longos
    const str = String(val);
    if (str.length > 60) return <span title={str}>{str.slice(0, 57)}...</span>;
    return <span>{str}</span>;
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <div className="p-8 space-y-6 bg-[#0a0a0a] min-h-screen text-zinc-50 font-sans w-full">

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight font-mono text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-emerald-400" /> Relatórios
          </h1>
          <p className="text-zinc-400 text-sm mt-0.5">
            Dados reais consolidados — Clientes, OS, Avaliações e Leads.
          </p>
        </div>

        <span className="px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-mono text-emerald-400 font-bold uppercase flex items-center gap-2">
          <Tag className="w-3.5 h-3.5" /> Plano {planoAtualFormatado.toUpperCase()}
        </span>
      </div>

      {/* Abas */}
      <div className="flex flex-wrap gap-2">
        {ABAS.map((aba) => (
          <button
            key={aba.id}
            onClick={() => { setAbaAtiva(aba.id); setBusca(''); }}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono uppercase font-bold transition-all cursor-pointer border ${
              abaAtiva === aba.id
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
            }`}
          >
            {aba.icon}
            {aba.label}
          </button>
        ))}
      </div>

      {/* Cards resumo */}
      {resumo && !carregando && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="border border-zinc-900 bg-zinc-900/40 backdrop-blur">
            <CardContent className="p-5 flex flex-col justify-between h-28">
              <div className="flex justify-between items-center text-zinc-400">
                <span className="text-xs font-mono uppercase tracking-wider">Total de Registros</span>
                <FileText className="w-4 h-4 text-emerald-400" />
              </div>
              <h3 className="text-3xl font-black font-mono text-white">{resumo.total}</h3>
            </CardContent>
          </Card>

          <Card className="border border-zinc-900 bg-zinc-900/40 backdrop-blur">
            <CardContent className="p-5 flex flex-col justify-between h-28">
              <div className="flex justify-between items-center text-zinc-400">
                <span className="text-xs font-mono uppercase tracking-wider">Tipo</span>
                {abaInfo.icon}
              </div>
              <h3 className="text-lg font-black font-mono text-emerald-400 uppercase">{abaInfo.label}</h3>
            </CardContent>
          </Card>

          <Card className="border border-zinc-900 bg-zinc-900/40 backdrop-blur">
            <CardContent className="p-5 flex flex-col justify-between h-28">
              <div className="flex justify-between items-center text-zinc-400">
                <span className="text-xs font-mono uppercase tracking-wider">Período</span>
                <Calendar className="w-4 h-4 text-emerald-400" />
              </div>
              <h3 className="text-sm font-bold font-mono text-white">{resumo.periodo}</h3>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filtros e ações */}
      <Card className="border border-zinc-900 bg-zinc-900/40 backdrop-blur">
        <CardHeader className="border-b border-zinc-900/85 pb-4">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
            <CardTitle className="text-xs uppercase font-mono tracking-wide text-zinc-400 flex items-center gap-2">
              {abaInfo.icon}
              <span className="text-emerald-400">{abaInfo.label}</span> — {abaInfo.desc}
            </CardTitle>

            <div className="flex flex-wrap items-center gap-3">
              {/* Busca */}
              <div className="flex items-center gap-2 bg-black/40 border border-zinc-800 rounded-xl px-3 py-1.5">
                <Search className="w-3.5 h-3.5 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Buscar..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className="bg-transparent text-white text-xs font-mono focus:outline-none w-32"
                />
              </div>

              {/* Período */}
              <div className="flex items-center gap-2 text-xs font-mono text-zinc-400 bg-black/40 border border-zinc-800 rounded-xl px-3 py-1.5">
                <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                <input
                  type="date"
                  value={dataInicio}
                  onChange={(e) => setDataInicio(e.target.value)}
                  className="bg-transparent text-white focus:outline-none text-xs"
                />
                <span>até</span>
                <input
                  type="date"
                  value={dataFim}
                  onChange={(e) => setDataFim(e.target.value)}
                  className="bg-transparent text-white focus:outline-none text-xs"
                />
              </div>

              {/* Atualizar */}
              <button
                onClick={() => buscarDados(abaAtiva)}
                disabled={carregando}
                className="p-2 rounded-xl border bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800 transition-all cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${carregando ? 'animate-spin' : ''}`} />
              </button>

              {/* Download */}
              <button
                onClick={baixarCSV}
                disabled={baixando || dados.length === 0}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-mono uppercase font-bold flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {baixando ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                Baixar CSV
              </button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {/* Loading */}
          {carregando && (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
              <span className="ml-3 text-sm font-mono text-zinc-400">Carregando relatório...</span>
            </div>
          )}

          {/* Erro */}
          {erro && !carregando && (
            <div className="flex items-center justify-center py-12 gap-3">
              <AlertCircle className="w-5 h-5 text-red-400" />
              <span className="text-sm font-mono text-red-400">{erro}</span>
            </div>
          )}

          {/* Tabela */}
          {!carregando && !erro && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-900 text-[11px] font-mono uppercase tracking-wider text-zinc-500 bg-black/20">
                    <th className="p-4 text-center w-12">#</th>
                    {colunas.map((col) => (
                      <th key={col.key} className="p-4">{col.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900/50 text-xs font-mono">
                  {dadosFiltrados.length === 0 ? (
                    <tr>
                      <td colSpan={colunas.length + 1} className="p-12 text-center text-zinc-500">
                        Nenhum registro encontrado{busca ? ` para "${busca}"` : ''}.
                      </td>
                    </tr>
                  ) : (
                    dadosFiltrados.map((item, idx) => (
                      <tr key={item.id || idx} className="hover:bg-zinc-900/30 transition-colors">
                        <td className="p-4 text-center text-zinc-600">{idx + 1}</td>
                        {colunas.map((col) => (
                          <td key={col.key} className="p-4">
                            {renderCelula(item, col)}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Rodapé */}
          {!carregando && !erro && dadosFiltrados.length > 0 && (
            <div className="border-t border-zinc-900 px-4 py-3 flex items-center justify-between">
              <span className="text-[11px] font-mono text-zinc-500">
                {dadosFiltrados.length} registro{dadosFiltrados.length !== 1 ? 's' : ''} exibido{dadosFiltrados.length !== 1 ? 's' : ''}
                {busca && ` (filtrado de ${dados.length})`}
              </span>
              <span className="text-[11px] font-mono text-zinc-600">
                V5 Cloud — Relatório {abaInfo.label}
              </span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
