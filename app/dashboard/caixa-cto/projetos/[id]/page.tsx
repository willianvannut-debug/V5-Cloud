// ================================================================================
// 🗺️ PROJETO DE REDE - MAPA DE DESENHO
// app/dashboard/caixa-cto/projetos/[id]/page.tsx
// Desenhar trajetos de cabo, posicionar CTOs, postes, splitters
// BOM automático calculado a partir dos elementos desenhados
// ================================================================================

"use client"
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Card, CardContent } from "@/components/ui/card";
import {
  ArrowLeft, Save, Loader2, Trash2, Plus, Package, Cable, MapPin,
  CircleDot, ChevronDown, ChevronUp, DollarSign, MousePointer,
  Pencil, Layers, ZoomIn, ZoomOut, RotateCcw, Eye, EyeOff
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

// === TIPOS ===
interface ProjetoItem {
  id: string; nome: string; descricao?: string; cor?: string;
  responsavel?: string; status?: string;
}

interface ElementoProjeto {
  id: string; projeto_id: string; tipo: string; nome?: string;
  lat?: number; lon?: number;
  coordenadas?: number[][];
  propriedades?: Record<string, any>;
}

interface BomItem {
  id: string; projeto_id: string; material_id: string; quantidade: number;
  materiais_rede: { id: string; nome: string; tipo: string; unidade: string; preco_unitario: number; };
}

const FERRAMENTAS = [
  { id: 'selecionar', label: 'Selecionar', icon: MousePointer, cor: 'text-white' },
  { id: 'cabo', label: 'Cabo', icon: Cable, cor: 'text-blue-400' },
  { id: 'cto', label: 'CTO', icon: Package, cor: 'text-emerald-400' },
  { id: 'poste', label: 'Poste', icon: MapPin, cor: 'text-yellow-400' },
  { id: 'splitter', label: 'Splitter', icon: CircleDot, cor: 'text-purple-400' },
  { id: 'emenda', label: 'Emenda', icon: CircleDot, cor: 'text-orange-400' },
];

const CORES_ELEMENTO: Record<string, string> = {
  cabo: '#3B82F6',
  cto: '#10B981',
  poste: '#EAB308',
  splitter: '#A855F7',
  emenda: '#F97316',
};

const ICONES_ELEMENTO: Record<string, string> = {
  cto: '📦', poste: '📍', splitter: '🔵', emenda: '🟠',
};

const formatarMoeda = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default function ProjetoMapaPage() {
  const params = useParams();
  const router = useRouter();
  const projetoId = params?.id as string;
  const { empresa } = useAuth();
  const idDaEmpresa = empresa?.id;

  // === ESTADO ===
  const [projeto, setProjeto] = useState<ProjetoItem | null>(null);
  const [elementos, setElementos] = useState<ElementoProjeto[]>([]);
  const [bomProjeto, setBomProjeto] = useState<BomItem[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [ferramentaAtiva, setFerramentaAtiva] = useState('selecionar');
  const [desenhando, setDesenhando] = useState(false);
  const [pontosLinha, setPontosLinha] = useState<number[][]>([]);
  const [elementoSelecionado, setElementoSelecionado] = useState<string | null>(null);
  const [painelAberto, setPainelAberto] = useState(true);
  const [salvando, setSalvando] = useState(false);

  // Leaflet refs
  const [RL, setRL] = useState<any>(null);
  const [L, setL] = useState<any>(null);
  const mapRef = useRef<any>(null);
  const linhaTemporariaRef = useRef<any>(null);

  // === CARREGAR LEAFLET ===
  useEffect(() => {
    Promise.all([import('leaflet'), import('react-leaflet')]).then(([leaflet, reactLeaflet]) => {
      const leaf = leaflet.default || leaflet;
      delete (leaf.Icon.Default.prototype as any)._getIconUrl;
      leaf.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      });
      setL(leaf);
      setRL(reactLeaflet);
    });
  }, []);

  // === FETCH PROJETO ===
  const buscarProjeto = useCallback(async () => {
    if (!idDaEmpresa || !projetoId) return;
    try {
      const res = await fetch('/api/rede/projetos');
      const data = await res.json();
      if (Array.isArray(data)) {
        const p = data.find((x: any) => x.id === projetoId);
        if (p) setProjeto(p);
      }
    } catch (err) { console.error(err); }
  }, [idDaEmpresa, projetoId]);

  // === FETCH ELEMENTOS ===
  const buscarElementos = useCallback(async () => {
    if (!projetoId) return;
    try {
      const res = await fetch(`/api/rede/projetos/elementos?projeto_id=${projetoId}`);
      const data = await res.json();
      if (Array.isArray(data)) setElementos(data);
    } catch (err) { console.error(err); }
  }, [projetoId]);

  // === FETCH BOM ===
  const buscarBom = useCallback(async () => {
    if (!projetoId) return;
    try {
      const res = await fetch(`/api/rede/projetos/materiais?projeto_id=${projetoId}`);
      const data = await res.json();
      if (Array.isArray(data)) setBomProjeto(data);
    } catch (err) { console.error(err); }
  }, [projetoId]);

  useEffect(() => {
    const carregar = async () => {
      setCarregando(true);
      await Promise.all([buscarProjeto(), buscarElementos(), buscarBom()]);
      setCarregando(false);
    };
    carregar();
  }, [buscarProjeto, buscarElementos, buscarBom]);

  // === HANDLERS MAPA ===
  const handleClickMapa = async (e: any) => {
    const { lat, lng } = e.latlng;

    if (ferramentaAtiva === 'cabo') {
      // Modo desenho de linha
      setPontosLinha(prev => [...prev, [lat, lng]]);
      setDesenhando(true);
      return;
    }

    if (ferramentaAtiva !== 'selecionar') {
      // Colocar elemento pontual (CTO, poste, splitter, emenda)
      setSalvando(true);
      try {
        const res = await fetch('/api/rede/projetos/elementos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projeto_id: projetoId,
            tipo: ferramentaAtiva,
            lat, lon: lng,
            nome: `${ferramentaAtiva.toUpperCase()} ${elementos.filter(el => el.tipo === ferramentaAtiva).length + 1}`,
            propriedades: {},
          })
        });
        if (res.ok) { await buscarElementos(); }
        else { const txt = await res.text(); console.error('ERRO ELEMENTO status:', res.status, txt); alert('Erro ' + res.status + ': ' + txt); }
      } catch (err) { console.error(err); }
      finally { setSalvando(false); }
    }
  };

  // Finalizar desenho de cabo (duplo clique)
  const handleDblClickMapa = async () => {
    if (ferramentaAtiva === 'cabo' && pontosLinha.length >= 2) {
      setSalvando(true);
      try {
        // Calcular metragem aproximada
        let metragem = 0;
        for (let i = 1; i < pontosLinha.length; i++) {
          const [lat1, lon1] = pontosLinha[i - 1];
          const [lat2, lon2] = pontosLinha[i];
          metragem += calcularDistancia(lat1, lon1, lat2, lon2);
        }

        const res = await fetch('/api/rede/projetos/elementos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projeto_id: projetoId,
            tipo: 'cabo',
            coordenadas: pontosLinha,
            nome: `CABO ${elementos.filter(el => el.tipo === 'cabo').length + 1}`,
            propriedades: { metragem: Math.round(metragem) },
          })
        });
        if (res.ok) await buscarElementos();
      } catch (err) { console.error(err); }
      finally {
        setSalvando(false);
        setPontosLinha([]);
        setDesenhando(false);
      }
    }
  };

  // Cancelar desenho com ESC
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && desenhando) {
        setPontosLinha([]);
        setDesenhando(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [desenhando]);

  // === DELETAR ELEMENTO ===
  const handleDeletarElemento = async (id: string) => {
    try {
      const res = await fetch(`/api/rede/projetos/elementos?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        setElementos(prev => prev.filter(el => el.id !== id));
        if (elementoSelecionado === id) setElementoSelecionado(null);
      }
    } catch (err) { console.error(err); }
  };

  // === CÁLCULOS ===
  const calcularDistancia = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371000;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  // Resumo dos elementos
  const resumo = useMemo(() => {
    const cabos = elementos.filter(e => e.tipo === 'cabo');
    const metragemTotal = cabos.reduce((acc, c) => acc + (c.propriedades?.metragem || 0), 0);
    const ctos = elementos.filter(e => e.tipo === 'cto').length;
    const postes = elementos.filter(e => e.tipo === 'poste').length;
    const splitters = elementos.filter(e => e.tipo === 'splitter').length;
    const emendas = elementos.filter(e => e.tipo === 'emenda').length;
    return { cabos: cabos.length, metragemTotal, ctos, postes, splitters, emendas };
  }, [elementos]);

  const totalBom = bomProjeto.reduce((acc, item) => acc + (item.quantidade * (item.materiais_rede?.preco_unitario || 0)), 0);

  // === COMPONENTES DE MAPA ===
  function MapEventHandler() {
    if (!RL) return null;
    const { useMapEvents } = RL;
    useMapEvents({
      click: handleClickMapa,
      dblclick: handleDblClickMapa,
    });
    return null;
  }

  // Centro do mapa baseado nos elementos ou padrão Brasil
  const centroMapa = useMemo(() => {
    const pontos = elementos.filter(e => e.lat && e.lon);
    if (pontos.length > 0) {
      const avgLat = pontos.reduce((s, p) => s + (p.lat || 0), 0) / pontos.length;
      const avgLon = pontos.reduce((s, p) => s + (p.lon || 0), 0) / pontos.length;
      return [avgLat, avgLon] as [number, number];
    }
    return [-15.78, -47.93] as [number, number];
  }, [elementos]);

  if (carregando || !RL || !L) {
    return (
      <div className="flex items-center justify-center h-[80vh] text-emerald-400 font-mono text-xs gap-2">
        <Loader2 className="w-5 h-5 animate-spin" /> Carregando projeto...
      </div>
    );
  }

  if (!projeto) {
    return (
      <div className="flex flex-col items-center justify-center h-[80vh] text-zinc-500 font-mono text-xs gap-4">
        <p>Projeto não encontrado.</p>
        <button onClick={() => router.push('/dashboard/caixa-cto/projetos')} className="px-4 py-2 rounded-lg bg-zinc-800 text-white text-xs font-mono cursor-pointer">Voltar</button>
      </div>
    );
  }

  return (
    <div className="flex flex-col fixed inset-0 z-50 bg-zinc-950">
      {/* === HEADER === */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-900 bg-zinc-900/40">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push('/dashboard/caixa-cto/projetos')} className="p-2 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: projeto.cor || '#10b981' }}></div>
          <div>
            <h1 className="text-sm font-mono font-bold text-white">{projeto.nome}</h1>
            {projeto.descricao && <p className="text-[10px] font-mono text-zinc-500">{projeto.descricao}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono">
          <span className="px-2 py-1 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">{resumo.cabos} cabos · {resumo.metragemTotal}m</span>
          <span className="px-2 py-1 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">{resumo.ctos} CTOs</span>
          <span className="px-2 py-1 rounded bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">{resumo.postes} postes</span>
          <span className="px-2 py-1 rounded bg-purple-500/20 text-purple-400 border border-purple-500/30">{resumo.splitters} splitters</span>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* === TOOLBAR LATERAL === */}
        <div className="w-14 bg-zinc-950 border-r border-zinc-900 flex flex-col items-center py-3 gap-1">
          {FERRAMENTAS.map(f => {
            const Icon = f.icon;
            const ativo = ferramentaAtiva === f.id;
            return (
              <button key={f.id} onClick={() => { setFerramentaAtiva(f.id); if (f.id !== 'cabo') { setPontosLinha([]); setDesenhando(false); } }}
                className={`w-10 h-10 rounded-lg flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all ${ativo ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-400' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'}`}
                title={f.label}>
                <Icon className="w-4 h-4" />
                <span className="text-[8px] font-mono">{f.label}</span>
              </button>
            );
          })}

          <div className="flex-1" />

          {/* Toggle painel */}
          <button onClick={() => setPainelAberto(!painelAberto)} className="w-10 h-10 rounded-lg flex items-center justify-center text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800 cursor-pointer" title="Painel lateral">
            {painelAberto ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        {/* === MAPA === */}
        <div className="flex-1 relative">
          <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
          <style>{`
            .leaflet-tile-pane, .leaflet-tile-pane img, .leaflet-layer, .leaflet-container {
              filter: saturate(0.85) brightness(0.9);
            }
            .leaflet-container { background: #09090b !important; }
            .elemento-label {
              background: rgba(0,0,0,0.75);
              border: 1px solid rgba(255,255,255,0.15);
              border-radius: 4px;
              padding: 2px 6px;
              color: white;
              font-size: 10px;
              font-family: monospace;
              white-space: nowrap;
            }
          `}</style>

          <RL.MapContainer
            center={centroMapa}
            zoom={16}
            maxZoom={21}
            minZoom={4}
            ref={mapRef}
            style={{ width: '100%', height: '100%', background: '#09090b' }}
            doubleClickZoom={false}
          >
            <RL.TileLayer url="https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}" maxZoom={21} maxNativeZoom={20} />
            <RL.TileLayer url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}{r}.png" maxZoom={20} subdomains="abcd" opacity={0.7} />

            <MapEventHandler />

            {/* Renderizar cabos (polylines) */}
            {elementos.filter(e => e.tipo === 'cabo' && e.coordenadas).map(el => (
              <RL.Polyline
                key={el.id}
                positions={el.coordenadas!}
                pathOptions={{
                  color: elementoSelecionado === el.id ? '#fff' : CORES_ELEMENTO.cabo,
                  weight: elementoSelecionado === el.id ? 4 : 3,
                  opacity: 0.9,
                  dashArray: undefined,
                }}
                eventHandlers={{ click: (ev: any) => { ev.originalEvent.stopPropagation(); setElementoSelecionado(el.id); } }}
              >
                <RL.Tooltip permanent direction="center" className="elemento-label">
                  {el.nome} · {el.propriedades?.metragem || 0}m
                </RL.Tooltip>
              </RL.Polyline>
            ))}

            {/* Renderizar elementos pontuais */}
            {elementos.filter(e => e.tipo !== 'cabo' && e.lat && e.lon).map(el => {
              const icon = L.divIcon({
                className: '',
                html: `<div style="background:${CORES_ELEMENTO[el.tipo] || '#888'};width:24px;height:24px;border-radius:50%;border:2px solid ${elementoSelecionado === el.id ? '#fff' : 'rgba(0,0,0,0.3)'};display:flex;align-items:center;justify-content:center;font-size:12px;box-shadow:0 2px 8px rgba(0,0,0,0.5);cursor:pointer">${ICONES_ELEMENTO[el.tipo] || '•'}</div>`,
                iconSize: [24, 24],
                iconAnchor: [12, 12],
              });
              return (
                <RL.Marker
                  key={el.id}
                  position={[el.lat!, el.lon!]}
                  icon={icon}
                  eventHandlers={{ click: () => setElementoSelecionado(el.id) }}
                >
                  <RL.Tooltip direction="top" className="elemento-label">{el.nome}</RL.Tooltip>
                </RL.Marker>
              );
            })}

            {/* Linha temporária sendo desenhada */}
            {pontosLinha.length >= 1 && (
              <RL.Polyline
                positions={pontosLinha}
                pathOptions={{ color: '#3B82F6', weight: 3, dashArray: '8 4', opacity: 0.8 }}
              />
            )}
          </RL.MapContainer>

          {/* Instrução de desenho */}
          {desenhando && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1000] bg-blue-500/90 text-white px-4 py-2 rounded-lg text-xs font-mono flex items-center gap-2">
              <Cable className="w-4 h-4" />
              Clique para adicionar pontos · Duplo clique para finalizar · ESC para cancelar
            </div>
          )}

          {ferramentaAtiva !== 'selecionar' && !desenhando && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1000] bg-zinc-800/90 text-zinc-300 px-4 py-2 rounded-lg text-xs font-mono flex items-center gap-2">
              {ferramentaAtiva === 'cabo' ? (
                <><Cable className="w-4 h-4 text-blue-400" /> Clique no mapa para iniciar o traçado do cabo</>
              ) : (
                <><MapPin className="w-4 h-4" style={{ color: CORES_ELEMENTO[ferramentaAtiva] }} /> Clique no mapa para posicionar {ferramentaAtiva.toUpperCase()}</>
              )}
            </div>
          )}

          {salvando && (
            <div className="absolute top-3 right-3 z-[1000] bg-emerald-500/90 text-white px-3 py-2 rounded-lg text-xs font-mono flex items-center gap-2">
              <Loader2 className="w-3 h-3 animate-spin" /> Salvando...
            </div>
          )}
        </div>

        {/* === PAINEL LATERAL === */}
        {painelAberto && (
          <div className="w-80 bg-zinc-950 border-l border-zinc-900 overflow-y-auto">
            {/* Elemento selecionado */}
            {elementoSelecionado && (() => {
              const el = elementos.find(e => e.id === elementoSelecionado);
              if (!el) return null;
              return (
                <div className="p-3 border-b border-zinc-900 bg-zinc-900/50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono uppercase text-zinc-400">Elemento selecionado</span>
                    <div className="flex gap-1">
                      <button onClick={() => handleDeletarElemento(el.id)} className="p-1.5 rounded bg-red-500/10 text-red-400 hover:bg-red-500/20 cursor-pointer"><Trash2 className="w-3 h-3" /></button>
                      <button onClick={() => setElementoSelecionado(null)} className="p-1.5 rounded bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer">✕</button>
                    </div>
                  </div>
                  <div className="space-y-1 text-xs font-mono">
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Tipo:</span>
                      <span className="text-white capitalize" style={{ color: CORES_ELEMENTO[el.tipo] }}>{el.tipo}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Nome:</span>
                      <span className="text-white">{el.nome || '-'}</span>
                    </div>
                    {el.tipo === 'cabo' && el.propriedades?.metragem && (
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Metragem:</span>
                        <span className="text-blue-400">{el.propriedades.metragem}m</span>
                      </div>
                    )}
                    {el.lat && (
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Coords:</span>
                        <span className="text-zinc-300">{el.lat?.toFixed(6)}, {el.lon?.toFixed(6)}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Resumo BOM automático */}
            <div className="p-3 border-b border-zinc-900">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-mono uppercase text-zinc-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" /> Elementos no Mapa
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Cabos', valor: resumo.cabos, extra: `${resumo.metragemTotal}m`, cor: 'text-blue-400' },
                  { label: 'CTOs', valor: resumo.ctos, cor: 'text-emerald-400' },
                  { label: 'Postes', valor: resumo.postes, cor: 'text-yellow-400' },
                  { label: 'Splitters', valor: resumo.splitters, cor: 'text-purple-400' },
                  { label: 'Emendas', valor: resumo.emendas, cor: 'text-orange-400' },
                ].map(item => (
                  <div key={item.label} className="bg-black/40 border border-zinc-900 rounded-lg p-2">
                    <span className="text-[10px] font-mono text-zinc-500 block">{item.label}</span>
                    <span className={`text-sm font-mono font-bold ${item.cor}`}>{item.valor}</span>
                    {item.extra && <span className="text-[10px] font-mono text-zinc-500 ml-1">{item.extra}</span>}
                  </div>
                ))}
              </div>
            </div>

            {/* Lista de elementos */}
            <div className="p-3">
              <span className="text-[10px] font-mono uppercase text-zinc-400 mb-2 block">Lista de Elementos ({elementos.length})</span>
              {elementos.length === 0 ? (
                <div className="text-center py-6 text-zinc-600 text-[10px] font-mono">
                  Use as ferramentas à esquerda para<br/>desenhar no mapa
                </div>
              ) : (
                <div className="space-y-1">
                  {elementos.map(el => (
                    <div
                      key={el.id}
                      onClick={() => {
                        setElementoSelecionado(el.id);
                        // Centralizar no mapa
                        if (mapRef.current) {
                          if (el.lat && el.lon) {
                            mapRef.current.setView([el.lat, el.lon], 18, { animate: true });
                          } else if (el.coordenadas && el.coordenadas.length > 0) {
                            const mid = el.coordenadas[Math.floor(el.coordenadas.length / 2)];
                            mapRef.current.setView(mid, 18, { animate: true });
                          }
                        }
                      }}
                      className={`flex items-center justify-between p-2 rounded-lg cursor-pointer text-xs font-mono transition-all ${
                        elementoSelecionado === el.id ? 'bg-emerald-500/10 border border-emerald-500/30' : 'bg-black/30 border border-zinc-900 hover:bg-zinc-800/50'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: CORES_ELEMENTO[el.tipo] || '#888' }}></div>
                        <span className="text-white">{el.nome || el.tipo}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {el.tipo === 'cabo' && <span className="text-zinc-500">{el.propriedades?.metragem || 0}m</span>}
                        <button onClick={(ev) => { ev.stopPropagation(); handleDeletarElemento(el.id); }}
                          className="p-1 rounded bg-red-500/10 text-red-400 hover:bg-red-500/20 cursor-pointer">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* BOM do projeto */}
            {bomProjeto.length > 0 && (
              <div className="p-3 border-t border-zinc-900">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-mono uppercase text-zinc-400 flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5" /> BOM · {formatarMoeda(totalBom)}
                  </span>
                </div>
                <div className="space-y-1">
                  {bomProjeto.map(item => (
                    <div key={item.id} className="flex items-center justify-between p-2 bg-black/30 border border-zinc-900 rounded-lg text-xs font-mono">
                      <span className="text-white">{item.materiais_rede?.nome}</span>
                      <span className="text-emerald-400">{item.quantidade} {item.materiais_rede?.unidade}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
