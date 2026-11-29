'use client';

// ============================================================
// V5 Fibra - Página: Régua de Cobrança
// Menu: Financeiro > Régua de Cobrança
// Estilo: V5 Dark Theme (Tailwind + Card components)
// ============================================================

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Bell,
  Plus,
  Save,
  Loader2,
  Check,
  Info,
  Trash2,
  MessageCircle,
  Mail,
  Smartphone,
  Clock,
  ArrowDown,
  ToggleLeft,
  ToggleRight,
  ChevronDown,
  AlertTriangle,
  Zap,
  Edit3,
  Send,
  History,
  MessageSquare,
  Eye,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

// --- Tipos ---
type Canal = 'email' | 'app' | 'email_app' | 'whatsapp' | 'sms';
interface Step {
  id: string;
  step_type: 'before' | 'after';
  days_offset: number;
  channel: Canal;
  message: string;
  enabled: boolean;
  sort_order: number;
}

interface ReguaConfig {
  id: string;
  name: string;
  enabled: boolean;
  steps: Step[];
}

// --- Helpers ---
// "emBreve": aparece na tela, mas não pode ser escolhido (ainda não envia)
const channelConfig: Record<Canal, { label: string; icon: any; color: string; bg: string; emBreve?: boolean; desc: string }> = {
  email:     { label: 'E-mail',       icon: Mail,          color: 'text-blue-400',    bg: 'bg-blue-500/10 border-blue-500/20',       desc: 'E-mail com botão de pagamento e PIX' },
  app:       { label: 'App',          icon: Smartphone,    color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20', desc: 'Notificação no celular do cliente' },
  email_app: { label: 'E-mail + App', icon: Bell,          color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20', desc: 'Envia pelos dois canais' },
  whatsapp:  { label: 'WhatsApp',     icon: MessageCircle, color: 'text-zinc-500',    bg: 'bg-zinc-800/40 border-zinc-800',           desc: 'Em breve', emBreve: true },
  sms:       { label: 'SMS',          icon: MessageSquare, color: 'text-zinc-500',    bg: 'bg-zinc-800/40 border-zinc-800',           desc: 'Em breve', emBreve: true },
};
const canalInfo = (c: string) => channelConfig[c as Canal] || channelConfig.app;
const canaisDoTeste = (c: Canal): ('email' | 'app')[] => (c === 'email_app' ? ['email', 'app'] : c === 'email' ? ['email'] : ['app']);

interface Envio {
  id: string;
  canal: 'email' | 'app';
  destino: string | null;
  status: 'enviando' | 'enviado' | 'erro' | 'sem_destino';
  erro: string | null;
  enviado_em: string;
  clientes: { nome: string } | null;
  faturas: { valor: string | null; amount: number | null; data_vencimento: string } | null;
  billing_rule_steps: { step_type: 'before' | 'after'; days_offset: number } | null;
}
interface Previa { cliente: string; canal: 'email' | 'app'; etapa: string; vencimento: string; valor: string; destino: string | null }
const statusEnvio: Record<string, { label: string; cls: string }> = {
  enviado:     { label: 'Enviado',     cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
  erro:        { label: 'Erro',        cls: 'bg-red-500/10 text-red-400 border-red-500/30' },
  sem_destino: { label: 'Sem contato', cls: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30' },
  enviando:    { label: 'Enviando',    cls: 'bg-zinc-800 text-zinc-400 border-zinc-700' },
};

const variables = [
  { tag: '{nome}', desc: 'Nome do cliente' },
  { tag: '{valor}', desc: 'Valor da fatura' },
  { tag: '{vencimento}', desc: 'Data de vencimento' },
  { tag: '{dias}', desc: 'Dias para/de atraso' },
  { tag: '{link}', desc: 'Link de pagamento' },
];

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!checked)} className="relative" type="button">
      <div className={`w-11 h-6 rounded-full transition-colors ${checked ? 'bg-emerald-500' : 'bg-zinc-700'}`}>
        <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
      </div>
    </button>
  );
}

// ============================================================
// Componente Principal
// ============================================================
export default function ReguaCobrancaPage() {
  const [config, setConfig] = useState<ReguaConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [editingStep, setEditingStep] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const { operador } = useAuth();

  // Teste de etapa
  const [testStep, setTestStep] = useState<Step | null>(null);
  const [testEmail, setTestEmail] = useState('');
  const [testCpf, setTestCpf] = useState('');
  const [testando, setTestando] = useState<'email' | 'app' | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; texto: string } | null>(null);

  // Simulação de hoje + histórico
  const [simulando, setSimulando] = useState(false);
  const [simulacao, setSimulacao] = useState<{ data: string; previa: Previa[] } | null>(null);
  const [envios, setEnvios] = useState<Envio[]>([]);
  const [resumo30d, setResumo30d] = useState<{ enviados: number; erros: number; semDestino: number } | null>(null);

  const carregarEnvios = async () => {
    try {
      const r = await fetch('/api/regua/envios', { credentials: 'include', cache: 'no-store' });
      const j = await r.json();
      if (j.ok) { setEnvios(j.envios || []); setResumo30d(j.resumo30d || null); }
    } catch { /* histórico é opcional */ }
  };

  const simularHoje = async () => {
    setSimulando(true);
    try {
      const r = await fetch('/api/cron/regua-cobranca?dry_run=true', { credentials: 'include', cache: 'no-store' });
      const j = await r.json();
      setSimulacao(j.ok ? { data: j.data, previa: j.previa || [] } : { data: '', previa: [] });
    } finally {
      setSimulando(false);
    }
  };

  const abrirTeste = (step: Step) => {
    setTestStep(step);
    setTestResult(null);
    if (!testEmail) setTestEmail(operador?.email || '');
  };

  const enviarTeste = async (canal: 'email' | 'app') => {
    if (!testStep) return;
    setTestando(canal);
    setTestResult(null);
    try {
      const r = await fetch('/api/regua/teste', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          canal, email: testEmail, cpf: testCpf,
          step_type: testStep.step_type, days_offset: testStep.days_offset, message: testStep.message,
        }),
      });
      const j = await r.json().catch(() => ({}));
      setTestResult(j.ok ? { ok: true, texto: j.mensagem } : { ok: false, texto: j.error || `Erro ${r.status}` });
    } catch (e: any) {
      setTestResult({ ok: false, texto: e?.message || 'Falha de conexão' });
    } finally {
      setTestando(null);
    }
  };

  // Form novo step
  const [newStep, setNewStep] = useState({
    step_type: 'before' as 'before' | 'after',
    days_offset: 3,
    channel: 'app' as Canal,
    message: 'Olá {nome}! Sua fatura de R${valor} vence em {dias} dias. Pague pelo link: {link}',
  });

  useEffect(() => {
    loadConfig();
    carregarEnvios();
  }, []);

  const loadConfig = async () => {
    try {
      const res = await api.get<any>('/financial/regua');
      const raw = res.data || res;
      const d = raw?.steps ? raw : raw?.data?.steps ? raw.data : null;

      if (d) {
        setConfig({
          id: d.id,
          name: d.name || 'Régua Padrão',
          enabled: d.enabled ?? true,
          steps: Array.isArray(d.steps) ? d.steps : [],
        });
      }
    } catch (err) {
      console.error('Erro ao carregar régua:', err);
      // Se não existe, cria config vazia
      setConfig({
        id: '',
        name: 'Régua Padrão',
        enabled: true,
        steps: [],
      });
    }
    setLoading(false);
  };

  const handleToggleRegua = async (enabled: boolean) => {
    if (!config) return;
    setConfig({ ...config, enabled });
    await api.put('/financial/regua', { name: config.name, enabled });
  };

  const handleToggleStep = async (stepId: string, enabled: boolean) => {
    if (!config) return;
    const step = config.steps.find(s => s.id === stepId);
    if (!step) return;

    setConfig({
      ...config,
      steps: config.steps.map(s => s.id === stepId ? { ...s, enabled } : s),
    });

    await api.put(`/financial/regua/steps/${stepId}`, { ...step, enabled });
  };

  const handleUpdateStep = async (stepId: string, updates: Partial<Step>) => {
    if (!config) return;
    const step = config.steps.find(s => s.id === stepId);
    if (!step) return;

    const updated = { ...step, ...updates };
    setConfig({
      ...config,
      steps: config.steps.map(s => s.id === stepId ? updated : s),
    });

    await api.put(`/financial/regua/steps/${stepId}`, updated);
    setEditingStep(null);
    setSuccess(true);
    setTimeout(() => setSuccess(false), 2000);
  };

  const handleAddStep = async () => {
    setSaving(true);
    const res = await api.post<any>('/financial/regua/steps', newStep);
    if (!res.error) {
      await loadConfig();
      setShowAddForm(false);
      setNewStep({
        step_type: 'before',
        days_offset: 3,
        channel: 'app',
        message: 'Olá {nome}! Sua fatura de R${valor} vence em {dias} dias. Pague pelo link: {link}',
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 2000);
    }
    setSaving(false);
  };

  const handleDeleteStep = async (stepId: string) => {
    if (!config) return;
    setConfig({
      ...config,
      steps: config.steps.filter(s => s.id !== stepId),
    });
    await api.delete(`/financial/regua/steps/${stepId}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
      </div>
    );
  }

  if (!config) return null;

  // Separa steps antes e depois do vencimento e ordena
  const sortedSteps = [...config.steps].sort((a, b) => {
    const aVal = a.step_type === 'before' ? -a.days_offset : a.days_offset;
    const bVal = b.step_type === 'before' ? -b.days_offset : b.days_offset;
    return aVal - bVal;
  });

  const beforeSteps = sortedSteps.filter(s => s.step_type === 'before');
  const afterSteps = sortedSteps.filter(s => s.step_type === 'after');
  const activeSteps = config.steps.filter(s => s.enabled).length;

  return (
    <div className="min-h-screen bg-[#0a0a0a] p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-500/10 rounded-xl border border-emerald-500/20">
            <Bell className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-lg font-mono font-bold text-zinc-50 uppercase tracking-wide">Régua de Cobrança</h1>
            <p className="text-xs font-mono text-zinc-500">Notificações automáticas de cobrança</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={simularHoje}
            disabled={simulando}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-lg text-zinc-300 text-[10px] font-mono uppercase transition-all disabled:opacity-50"
            title="Mostra quem receberia mensagem hoje, sem enviar nada"
          >
            {simulando ? <Loader2 className="w-3 h-3 animate-spin" /> : <Eye className="w-3 h-3" />}
            Simular hoje
          </button>
          <Toggle checked={config.enabled} onChange={handleToggleRegua} />
          <span className={`text-xs font-mono ${config.enabled ? 'text-emerald-400' : 'text-zinc-600'}`}>
            {config.enabled ? 'ATIVA' : 'INATIVA'}
          </span>
        </div>
      </div>

      {/* Success */}
      {success && (
        <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400" />
          <span className="text-emerald-400 text-xs font-mono">Alterações salvas!</span>
        </div>
      )}

      {/* Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border bg-zinc-900/40 border-zinc-800">
          <p className="text-[10px] font-mono uppercase text-zinc-500">Total de Etapas</p>
          <p className="text-2xl font-mono font-bold text-zinc-100 mt-1">{config.steps.length}</p>
        </div>
        <div className="p-4 rounded-xl border bg-emerald-500/5 border-emerald-500/20">
          <p className="text-[10px] font-mono uppercase text-zinc-500">Etapas Ativas</p>
          <p className="text-2xl font-mono font-bold text-emerald-400 mt-1">{activeSteps}</p>
        </div>
        <div className="p-4 rounded-xl border bg-blue-500/5 border-blue-500/20">
          <p className="text-[10px] font-mono uppercase text-zinc-500">Antes do Vencimento</p>
          <p className="text-2xl font-mono font-bold text-blue-400 mt-1">{beforeSteps.length}</p>
        </div>
        <div className="p-4 rounded-xl border bg-red-500/5 border-red-500/20">
          <p className="text-[10px] font-mono uppercase text-zinc-500">Após Vencimento</p>
          <p className="text-2xl font-mono font-bold text-red-400 mt-1">{afterSteps.length}</p>
        </div>
      </div>

      {/* ==================== LINHA DO TEMPO VISUAL ==================== */}
      <Card className="bg-zinc-900/40 backdrop-blur border border-zinc-900">
        <CardHeader className="border-b border-zinc-900/85 pb-4">
          <CardTitle className="text-xs uppercase font-mono tracking-wide text-zinc-400 flex items-center gap-2">
            <Zap className="w-4 h-4 text-emerald-400" />
            Visão Geral da Régua
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 overflow-x-auto">
          <div className="flex items-center justify-center min-w-[600px]">
            {/* Steps antes do vencimento */}
            {beforeSteps.map((step, i) => {
              const ch = canalInfo(step.channel);
              const Icon = ch.icon;
              return (
                <React.Fragment key={step.id}>
                  <div className="flex flex-col items-center gap-2 relative group">
                    {/* Toggle */}
                    <div className="mb-1">
                      <button
                        onClick={() => handleToggleStep(step.id, !step.enabled)}
                        className={`w-8 h-4 rounded-full transition-colors relative ${step.enabled ? 'bg-emerald-500' : 'bg-zinc-700'}`}
                      >
                        <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform ${step.enabled ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
                      </button>
                    </div>
                    {/* Bolinha */}
                    <div className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all ${
                      step.enabled
                        ? 'border-blue-400 bg-blue-500/20 shadow-[0_0_10px_rgba(59,130,246,0.3)]'
                        : 'border-zinc-700 bg-zinc-800/50'
                    }`}>
                      <Icon className={`w-4 h-4 ${step.enabled ? ch.color : 'text-zinc-600'}`} />
                    </div>
                    {/* Label */}
                    <div className="text-center">
                      <p className={`text-[10px] font-mono font-bold ${step.enabled ? 'text-blue-400' : 'text-zinc-600'}`}>
                        -{step.days_offset}d
                      </p>
                      <p className={`text-[8px] font-mono ${step.enabled ? 'text-zinc-400' : 'text-zinc-700'}`}>
                        {ch.label}
                      </p>
                    </div>
                  </div>
                  {/* Linha conectora */}
                  <div className={`h-0.5 w-12 mx-1 mt-2 ${step.enabled ? 'bg-blue-500/30' : 'bg-zinc-800'}`} />
                </React.Fragment>
              );
            })}

            {/* Marcador VENCIMENTO */}
            <div className="flex flex-col items-center gap-2 mx-3 relative">
              <div className="mb-1 h-4" />
              <div className="w-12 h-12 rounded-full border-2 border-yellow-400 bg-yellow-500/20 flex items-center justify-center shadow-[0_0_15px_rgba(234,179,8,0.3)]">
                <AlertTriangle className="w-5 h-5 text-yellow-400" />
              </div>
              <div className="text-center">
                <p className="text-[10px] font-mono font-bold text-yellow-400">DIA</p>
                <p className="text-[8px] font-mono text-yellow-400/70">Vencimento</p>
              </div>
            </div>

            {/* Steps depois do vencimento */}
            {afterSteps.map((step, i) => {
              const ch = canalInfo(step.channel);
              const Icon = ch.icon;
              return (
                <React.Fragment key={step.id}>
                  {/* Linha conectora */}
                  <div className={`h-0.5 w-12 mx-1 mt-2 ${step.enabled ? 'bg-red-500/30' : 'bg-zinc-800'}`} />
                  <div className="flex flex-col items-center gap-2 relative group">
                    {/* Toggle */}
                    <div className="mb-1">
                      <button
                        onClick={() => handleToggleStep(step.id, !step.enabled)}
                        className={`w-8 h-4 rounded-full transition-colors relative ${step.enabled ? 'bg-emerald-500' : 'bg-zinc-700'}`}
                      >
                        <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform ${step.enabled ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
                      </button>
                    </div>
                    {/* Bolinha */}
                    <div className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all ${
                      step.enabled
                        ? 'border-red-400 bg-red-500/20 shadow-[0_0_10px_rgba(239,68,68,0.3)]'
                        : 'border-zinc-700 bg-zinc-800/50'
                    }`}>
                      <Icon className={`w-4 h-4 ${step.enabled ? ch.color : 'text-zinc-600'}`} />
                    </div>
                    {/* Label */}
                    <div className="text-center">
                      <p className={`text-[10px] font-mono font-bold ${step.enabled ? 'text-red-400' : 'text-zinc-600'}`}>
                        +{step.days_offset}d
                      </p>
                      <p className={`text-[8px] font-mono ${step.enabled ? 'text-zinc-400' : 'text-zinc-700'}`}>
                        {ch.label}
                      </p>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>

          {/* Legenda */}
          <div className="flex items-center justify-center gap-6 mt-6 pt-4 border-t border-zinc-800/50">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full border border-blue-400 bg-blue-500/20" />
              <span className="text-[9px] font-mono text-zinc-500">Antes do vencimento</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full border border-yellow-400 bg-yellow-500/20" />
              <span className="text-[9px] font-mono text-zinc-500">Dia do vencimento</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full border border-red-400 bg-red-500/20" />
              <span className="text-[9px] font-mono text-zinc-500">Após vencimento</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full border border-zinc-700 bg-zinc-800/50" />
              <span className="text-[9px] font-mono text-zinc-500">Desativada</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Info */}
      <div className="p-3.5 bg-blue-500/10 border border-blue-500/30 rounded-xl flex items-start gap-2">
        <Info className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
        <span className="text-blue-400 text-xs font-mono">
          A régua roda todo dia às 08:30 e avisa seus clientes por <b>e-mail</b> e/ou <b>notificação no app</b>, antes e depois do vencimento.
          Cada etapa é enviada uma única vez por fatura. Use as variáveis {'{nome}'}, {'{valor}'}, {'{vencimento}'}, {'{dias}'} e {'{link}'} nas mensagens.
          WhatsApp e SMS chegam em breve.
        </span>
      </div>

      {/* ==================== TIMELINE ==================== */}
      <Card className="bg-zinc-900/40 backdrop-blur border border-zinc-900">
        <CardHeader className="border-b border-zinc-900/85 pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xs uppercase font-mono tracking-wide text-zinc-400 flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-400" />
              Linha do Tempo da Cobrança
            </CardTitle>
            <button
              onClick={() => setShowAddForm(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg text-emerald-400 text-[10px] font-mono uppercase transition-all"
            >
              <Plus className="w-3 h-3" />
              Nova Etapa
            </button>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {/* Antes do vencimento */}
          {beforeSteps.length > 0 && (
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="h-px flex-1 bg-blue-500/20" />
                <span className="text-[10px] font-mono uppercase text-blue-400 bg-blue-500/10 px-3 py-1 rounded-full border border-blue-500/20">
                  Antes do Vencimento
                </span>
                <div className="h-px flex-1 bg-blue-500/20" />
              </div>
              <div className="space-y-3">
                {beforeSteps.map((step) => (
                  <StepCard
                    key={step.id}
                    step={step}
                    editing={editingStep === step.id}
                    onEdit={() => setEditingStep(step.id)}
                    onCancelEdit={() => setEditingStep(null)}
                    onToggle={(enabled) => handleToggleStep(step.id, enabled)}
                    onUpdate={(updates) => handleUpdateStep(step.id, updates)}
                    onDelete={() => handleDeleteStep(step.id)}
                    onTest={() => abrirTeste(step)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Marcador do vencimento */}
          <div className="flex items-center gap-2 my-6">
            <div className="h-px flex-1 bg-yellow-500/30" />
            <div className="flex items-center gap-2 bg-yellow-500/10 px-4 py-2 rounded-full border border-yellow-500/30">
              <AlertTriangle className="w-3.5 h-3.5 text-yellow-400" />
              <span className="text-[10px] font-mono uppercase font-bold text-yellow-400">
                Dia do Vencimento
              </span>
            </div>
            <div className="h-px flex-1 bg-yellow-500/30" />
          </div>

          {/* Depois do vencimento */}
          {afterSteps.length > 0 && (
            <div className="mt-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="h-px flex-1 bg-red-500/20" />
                <span className="text-[10px] font-mono uppercase text-red-400 bg-red-500/10 px-3 py-1 rounded-full border border-red-500/20">
                  Após Vencimento
                </span>
                <div className="h-px flex-1 bg-red-500/20" />
              </div>
              <div className="space-y-3">
                {afterSteps.map((step) => (
                  <StepCard
                    key={step.id}
                    step={step}
                    editing={editingStep === step.id}
                    onEdit={() => setEditingStep(step.id)}
                    onCancelEdit={() => setEditingStep(null)}
                    onToggle={(enabled) => handleToggleStep(step.id, enabled)}
                    onUpdate={(updates) => handleUpdateStep(step.id, updates)}
                    onDelete={() => handleDeleteStep(step.id)}
                    onTest={() => abrirTeste(step)}
                  />
                ))}
              </div>
            </div>
          )}

          {config.steps.length === 0 && (
            <div className="flex flex-col items-center py-12 gap-3">
              <Bell className="w-10 h-10 text-zinc-700" />
              <p className="text-sm font-mono text-zinc-600">Nenhuma etapa configurada</p>
              <p className="text-xs font-mono text-zinc-700">Clique em "Nova Etapa" para começar</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ==================== SIMULAÇÃO DE HOJE ==================== */}
      {simulacao && (
        <Card className="bg-zinc-900/40 backdrop-blur border border-zinc-900">
          <CardHeader className="border-b border-zinc-900/85 pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs uppercase font-mono tracking-wide text-zinc-400 flex items-center gap-2">
                <Eye className="w-4 h-4 text-emerald-400" />
                Simulação de hoje {simulacao.data && `(${simulacao.data.split('-').reverse().join('/')})`} — nada foi enviado
              </CardTitle>
              <button onClick={() => setSimulacao(null)} className="text-zinc-500 hover:text-zinc-300"><X className="w-4 h-4" /></button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {simulacao.previa.length === 0 ? (
              <p className="text-xs font-mono text-zinc-500 p-6 text-center">
                Nenhum cliente receberia mensagem hoje. {config.enabled ? 'Nenhuma fatura em aberto cai nas etapas ativas.' : 'A régua está inativa.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs font-mono">
                  <thead><tr className="border-b border-zinc-900/50 text-[10px] uppercase text-zinc-500">
                    <th className="text-left p-3">Cliente</th><th className="text-left p-3">Canal</th><th className="text-left p-3">Etapa</th>
                    <th className="text-left p-3">Vencimento</th><th className="text-left p-3">Valor</th><th className="text-left p-3">Destino</th>
                  </tr></thead>
                  <tbody>
                    {simulacao.previa.map((p, i) => (
                      <tr key={i} className="border-b border-zinc-900/50">
                        <td className="p-3 text-zinc-200">{p.cliente}</td>
                        <td className="p-3">{p.canal === 'email' ? 'E-mail' : 'App'}</td>
                        <td className="p-3 text-zinc-400">{p.etapa}</td>
                        <td className="p-3 text-zinc-400">{p.vencimento}</td>
                        <td className="p-3 text-zinc-200">{p.valor}</td>
                        <td className="p-3">{p.destino ? <span className="text-zinc-400">{p.destino === 'app' ? 'celular do cliente' : p.destino}</span> : <span className="text-yellow-400">sem e-mail cadastrado</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ==================== HISTÓRICO ==================== */}
      <Card className="bg-zinc-900/40 backdrop-blur border border-zinc-900">
        <CardHeader className="border-b border-zinc-900/85 pb-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="text-xs uppercase font-mono tracking-wide text-zinc-400 flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-400" />
              Últimos envios
            </CardTitle>
            {resumo30d && (
              <div className="flex items-center gap-3 text-[10px] font-mono uppercase">
                <span className="text-emerald-400">{resumo30d.enviados} enviados</span>
                <span className="text-yellow-400">{resumo30d.semDestino} sem contato</span>
                <span className="text-red-400">{resumo30d.erros} erros</span>
                <span className="text-zinc-500">· últimos 30 dias</span>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {envios.length === 0 ? (
            <p className="text-xs font-mono text-zinc-500 p-6 text-center">Nenhum envio ainda. Os envios aparecem aqui depois que a régua rodar (todo dia às 08:30).</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono">
                <thead><tr className="border-b border-zinc-900/50 text-[10px] uppercase text-zinc-500">
                  <th className="text-left p-3">Data</th><th className="text-left p-3">Cliente</th><th className="text-left p-3">Canal</th>
                  <th className="text-left p-3">Etapa</th><th className="text-left p-3">Status</th>
                </tr></thead>
                <tbody>
                  {envios.map((e) => {
                    const st = statusEnvio[e.status] || statusEnvio.enviando;
                    const et = e.billing_rule_steps;
                    return (
                      <tr key={e.id} className="border-b border-zinc-900/50 align-top">
                        <td className="p-3 text-zinc-400 whitespace-nowrap">{new Date(e.enviado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
                        <td className="p-3 text-zinc-200">{e.clientes?.nome || '—'}</td>
                        <td className="p-3">{e.canal === 'email' ? <span title={e.destino || ''}>E-mail</span> : 'App'}</td>
                        <td className="p-3 text-zinc-400">{et ? `${et.days_offset}d ${et.step_type === 'before' ? 'antes' : 'depois'}` : '—'}</td>
                        <td className="p-3">
                          <span className={`text-[9px] px-1.5 py-0.5 rounded border ${st.cls}`}>{st.label}</span>
                          {e.erro && <p className="text-[10px] text-zinc-500 mt-1 max-w-[320px]">{e.erro}</p>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ==================== MODAL TESTE ==================== */}
      {testStep && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-lg shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-zinc-800">
              <div>
                <h3 className="text-sm font-mono font-bold text-zinc-100 uppercase">Testar etapa</h3>
                <p className="text-[10px] font-mono text-zinc-500 mt-0.5">
                  {testStep.days_offset} {testStep.days_offset === 1 ? 'dia' : 'dias'} {testStep.step_type === 'after' ? 'após' : 'antes'} · {canalInfo(testStep.channel).label} · dados de exemplo (Maria, R$ 99,90)
                </p>
              </div>
              <button onClick={() => setTestStep(null)} className="text-zinc-500 hover:text-zinc-300"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 space-y-5">
              {canaisDoTeste(testStep.channel).includes('email') && (
                <div>
                  <label className="text-[10px] font-mono uppercase text-zinc-500 mb-1 block">Enviar e-mail de teste para</label>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      value={testEmail}
                      onChange={(e) => setTestEmail(e.target.value)}
                      placeholder="seuemail@gmail.com"
                      className="flex-1 px-3 py-2 bg-black/50 border border-zinc-800 rounded-lg text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      onClick={() => enviarTeste('email')}
                      disabled={!!testando}
                      className="flex items-center gap-1.5 px-3 py-2 bg-emerald-500 hover:bg-emerald-400 text-black rounded-lg font-mono font-bold uppercase text-[10px] disabled:opacity-50"
                    >
                      {testando === 'email' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
                      Enviar
                    </button>
                  </div>
                </div>
              )}
              {canaisDoTeste(testStep.channel).includes('app') && (
                <div>
                  <label className="text-[10px] font-mono uppercase text-zinc-500 mb-1 block">CPF/CNPJ de um cliente com o app instalado</label>
                  <div className="flex gap-2">
                    <input
                      value={testCpf}
                      onChange={(e) => setTestCpf(e.target.value)}
                      placeholder="000.000.000-00"
                      className="flex-1 px-3 py-2 bg-black/50 border border-zinc-800 rounded-lg text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      onClick={() => enviarTeste('app')}
                      disabled={!!testando}
                      className="flex items-center gap-1.5 px-3 py-2 bg-emerald-500 hover:bg-emerald-400 text-black rounded-lg font-mono font-bold uppercase text-[10px] disabled:opacity-50"
                    >
                      {testando === 'app' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Smartphone className="w-3.5 h-3.5" />}
                      Enviar
                    </button>
                  </div>
                  <p className="text-[10px] font-mono text-zinc-500 mt-1">Dica: use o seu próprio CPF cadastrado como cliente e o app aberto no seu celular.</p>
                </div>
              )}
              {testResult && (
                <div className={`p-3 rounded-xl border text-xs font-mono flex items-start gap-2 ${testResult.ok ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-red-500/10 border-red-500/30 text-red-400'}`}>
                  {testResult.ok ? <Check className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                  <span className="break-words min-w-0">{testResult.texto}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL NOVA ETAPA ==================== */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-lg shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-zinc-800">
              <h3 className="text-sm font-mono font-bold text-zinc-100 uppercase">Nova Etapa</h3>
              <button onClick={() => setShowAddForm(false)} className="text-zinc-500 hover:text-zinc-300">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-mono uppercase text-zinc-500 mb-1 block">Quando</label>
                  <select
                    value={newStep.step_type}
                    onChange={(e) => setNewStep({ ...newStep, step_type: e.target.value as any })}
                    className="w-full px-3 py-2 bg-black/50 border border-zinc-800 rounded-lg text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                  >
                    <option value="before">Antes do vencimento</option>
                    <option value="after">Após o vencimento</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-mono uppercase text-zinc-500 mb-1 block">Dias</label>
                  <input
                    type="number"
                    min="1"
                    value={newStep.days_offset}
                    onChange={(e) => setNewStep({ ...newStep, days_offset: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 bg-black/50 border border-zinc-800 rounded-lg text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
              <div>
                <label className="text-[10px] font-mono uppercase text-zinc-500 mb-1 block">Canal</label>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.entries(channelConfig) as [Canal, typeof channelConfig[Canal]][]).map(([key, ch]) => (
                    <button
                      key={key}
                      type="button"
                      disabled={ch.emBreve}
                      onClick={() => !ch.emBreve && setNewStep({ ...newStep, channel: key })}
                      title={ch.desc}
                      className={`relative flex flex-col items-center justify-center gap-1 px-2 py-2.5 rounded-lg border text-xs font-mono transition-all ${
                        ch.emBreve
                          ? 'border-zinc-800 text-zinc-600 cursor-not-allowed opacity-60'
                          : newStep.channel === key
                            ? ch.bg + ' ' + ch.color
                            : 'border-zinc-800 text-zinc-500 hover:border-zinc-700'
                      }`}
                    >
                      <ch.icon className="w-3.5 h-3.5" />
                      {ch.label}
                      {ch.emBreve && (
                        <span className="text-[8px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400">Em breve</span>
                      )}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] font-mono text-zinc-500 mt-1.5">{canalInfo(newStep.channel).desc}</p>
              </div>
              <div>
                <label className="text-[10px] font-mono uppercase text-zinc-500 mb-1 block">Mensagem</label>
                <textarea
                  value={newStep.message}
                  onChange={(e) => setNewStep({ ...newStep, message: e.target.value })}
                  rows={4}
                  className="w-full px-3 py-2 bg-black/50 border border-zinc-800 rounded-lg text-xs text-white font-mono focus:outline-none focus:border-emerald-500 resize-none"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {variables.map((v) => (
                    <button
                      key={v.tag}
                      onClick={() => setNewStep({ ...newStep, message: newStep.message + ' ' + v.tag })}
                      className="px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 rounded text-[9px] font-mono text-zinc-400 transition-colors"
                      title={v.desc}
                    >
                      {v.tag}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 p-5 border-t border-zinc-800">
              <button
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 text-xs font-mono text-zinc-400 hover:text-zinc-200 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleAddStep}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black rounded-xl font-mono font-bold uppercase text-xs disabled:opacity-50 transition-all"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                Adicionar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// Componente: Step Card
// ============================================================
function StepCard({
  step,
  editing,
  onEdit,
  onCancelEdit,
  onToggle,
  onUpdate,
  onDelete,
  onTest,
}: {
  step: Step;
  editing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onToggle: (enabled: boolean) => void;
  onUpdate: (updates: Partial<Step>) => void;
  onDelete: () => void;
  onTest: () => void;
}) {
  const ch = canalInfo(step.channel);
  const Icon = ch.icon;
  const isAfter = step.step_type === 'after';

  const [editMsg, setEditMsg] = useState(step.message);
  const [editDays, setEditDays] = useState(step.days_offset);
  const [editChannel, setEditChannel] = useState(step.channel);

  return (
    <div className={`relative p-4 rounded-xl border transition-all ${
      step.enabled
        ? isAfter
          ? 'bg-red-500/5 border-red-500/10 hover:border-red-500/30'
          : 'bg-blue-500/5 border-blue-500/10 hover:border-blue-500/30'
        : 'bg-zinc-900/40 border-zinc-800 opacity-50'
    }`}>
      <div className="flex items-start gap-3">
        {/* Ícone do canal */}
        <div className={`p-2 rounded-lg border ${ch.bg}`}>
          <Icon className={`w-4 h-4 ${ch.color}`} />
        </div>

        {/* Conteúdo */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className={`text-xs font-mono font-bold ${isAfter ? 'text-red-400' : 'text-blue-400'}`}>
              {step.days_offset} {step.days_offset === 1 ? 'dia' : 'dias'} {isAfter ? 'após' : 'antes'}
            </span>
            <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${ch.bg} ${ch.color}`}>
              {ch.label}
            </span>
            {!step.enabled && (
              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-600">
                PAUSADA
              </span>
            )}
          </div>

          {editing ? (
            <div className="space-y-3 mt-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-mono uppercase text-zinc-500 mb-1 block">Dias</label>
                  <input
                    type="number"
                    min="1"
                    value={editDays}
                    onChange={(e) => setEditDays(parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-1.5 bg-black/50 border border-zinc-800 rounded-lg text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono uppercase text-zinc-500 mb-1 block">Canal</label>
                  <select
                    value={editChannel}
                    onChange={(e) => setEditChannel(e.target.value as any)}
                    className="w-full px-3 py-1.5 bg-black/50 border border-zinc-800 rounded-lg text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                  >
                    <option value="email">E-mail</option>
                    <option value="app">App (notificação)</option>
                    <option value="email_app">E-mail + App</option>
                    <option value="whatsapp" disabled>WhatsApp (em breve)</option>
                    <option value="sms" disabled>SMS (em breve)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-[10px] font-mono uppercase text-zinc-500 mb-1 block">Mensagem</label>
                <textarea
                  value={editMsg}
                  onChange={(e) => setEditMsg(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-1.5 bg-black/50 border border-zinc-800 rounded-lg text-xs text-white font-mono focus:outline-none focus:border-emerald-500 resize-none"
                />
                <div className="flex flex-wrap gap-1 mt-1">
                  {variables.map((v) => (
                    <button
                      key={v.tag}
                      onClick={() => setEditMsg(prev => prev + ' ' + v.tag)}
                      className="px-1.5 py-0.5 bg-zinc-800 hover:bg-zinc-700 rounded text-[8px] font-mono text-zinc-500"
                      title={v.desc}
                    >
                      {v.tag}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={onCancelEdit} className="px-3 py-1 text-[10px] font-mono text-zinc-500 hover:text-zinc-300">
                  Cancelar
                </button>
                <button
                  onClick={() => onUpdate({ days_offset: editDays, channel: editChannel, message: editMsg })}
                  className="px-3 py-1 bg-emerald-500/20 text-emerald-400 rounded-lg text-[10px] font-mono hover:bg-emerald-500/30"
                >
                  Salvar
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs font-mono text-zinc-400 leading-relaxed truncate">
              {step.message}
            </p>
          )}
        </div>

        {/* Ações */}
        {!editing && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onTest}
              className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-zinc-800 text-zinc-500 hover:text-emerald-400 transition-colors text-[10px] font-mono uppercase"
              title="Enviar um teste desta etapa"
            >
              <Send className="w-3.5 h-3.5" />
              Testar
            </button>
            <button
              onClick={onEdit}
              className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-600 hover:text-zinc-300 transition-colors"
              title="Editar"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onDelete}
              className="p-1.5 rounded-lg hover:bg-red-500/10 text-zinc-600 hover:text-red-400 transition-colors"
              title="Excluir"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            <Toggle checked={step.enabled} onChange={onToggle} />
          </div>
        )}
      </div>
    </div>
  );
}