// ================================================================================
// 📋 GESTÃO DE CAIXAS CTO + REDE FTTH - V5 CLOUD
// app/dashboard/caixa-cto/page.tsx
// ================================================================================

"use client"
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Network,
  Plus,
  Trash2,
  MapPin,
  Save,
  CheckCircle2,
  X,
  Navigation,
  Search,
  Loader2,
  Globe,
  Rocket,
  Upload,
  Download,
  ShieldAlert,
  List,
  Crosshair,
  SlidersHorizontal,
  Building2,
  CheckSquare,
  Square,
  RefreshCw,
  AlertTriangle,
  Server,
  FolderKanban,
  GitBranch,
  Cable,
  CircleDot,
  Link2,
  Unlink,
  ChevronDown,
  ChevronRight,
  Users,
  Eye,
  BarChart3,
  Layers,
  Filter
} from 'lucide-react';
import { useSettings } from '@/context/SettingsContext';
import { useAuth } from '@/context/AuthContext';
import { PLANOS } from '@/lib/planLimites';
import { createClient } from '@supabase/supabase-js';
import JSZip from 'jszip';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

export interface CtoItemSupabase {
  id: string;
  identificacao: string;
  endereco: string;
  raio: number;
  lat: number;
  lon: number;
  provedor_id?: string;
  projeto_id?: string;
  olt_id?: string;
  tipo_cto?: string;
  capacidade?: number;
  status?: string;
  observacoes?: string;
}

interface OltItem {
  id: string;
  nome: string;
  marca?: string;
  modelo?: string;
  ip_gerencia?: string;
  localizacao?: string;
  total_pons?: number;
  status?: string;
  empresa_id: string;
}

interface ProjetoItem {
  id: string;
  nome: string;
  descricao?: string;
  cor?: string;
  responsavel?: string;
  status?: string;
  empresa_id: string;
}

interface SplitterItem {
  id: string;
  cto_id: string;
  tipo: string;
  nome?: string;
  empresa_id: string;
}

interface PortaItem {
  id: string;
  splitter_id: string;
  numero: number;
  status: string;
  cliente_id?: string;
  potencia_sinal?: number;
  empresa_id: string;
  cliente_nome?: string;
}

interface CaboItem {
  id: string;
  nome?: string;
  tipo?: string;
  fibras?: number;
  origem_tipo?: string;
  origem_id?: string;
  destino_tipo?: string;
  destino_id?: string;
  distancia_metros?: number;
  projeto_id?: string;
  empresa_id: string;
  coordenadas?: any;
}

// 🔊 Sintetizador sonoro nativo blindado
const tocarEfeitoSonoro = (tipo: 'clique' | 'sucesso' | 'erro' | 'copiar' | 'pop') => {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;

    if (tipo === 'clique') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(800, now + 0.05);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (tipo === 'pop') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.exponentialRampToValueAtTime(200, now + 0.06);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (tipo === 'copiar') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(880, now + 0.08);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (tipo === 'sucesso') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.08);
      osc.frequency.setValueAtTime(783.99, now + 0.16);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (tipo === 'erro') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(200, now);
      osc.frequency.setValueAtTime(150, now + 0.1);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  } catch (e) {}
};

// ================================================================================
// 🧭 UTILITÁRIOS DE LOCALIZAÇÃO (anti-oceano + caixa mais próxima)
// ================================================================================
const BRASIL_LAT_MIN = -35.0;
const BRASIL_LAT_MAX = 6.0;
const BRASIL_LON_MIN = -75.0;
const BRASIL_LON_MAX = -32.0;

const dentroDoBrasil = (lat: number, lon: number): boolean => {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= BRASIL_LAT_MIN && lat <= BRASIL_LAT_MAX &&
    lon >= BRASIL_LON_MIN && lon <= BRASIL_LON_MAX
  );
};

const normalizarCoordenada = (latBruta: any, lonBruta: any): [number, number] | null => {
  const lat = Number(latBruta);
  const lon = Number(lonBruta);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  const candidatos: [number, number][] = [
    [lat, lon],
    [lon, lat],
    [lat, -lon],
    [-lat, -lon]
  ];

  for (const [la, lo] of candidatos) {
    if (dentroDoBrasil(la, lo)) return [la, lo];
  }
  return null;
};

const distanciaKm = (a: [number, number], b: [number, number]): number => {
  const R = 6371;
  const toRad = (g: number) => (g * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
};

const pontoMaisProximo = (pontos: [number, number][], ref: [number, number]): [number, number] | null => {
  let melhor: [number, number] | null = null;
  let menor = Infinity;
  for (const p of pontos) {
    const d = distanciaKm(ref, p);
    if (d < menor) {
      menor = d;
      melhor = p;
    }
  }
  return melhor;
};

// Helpers de cor por ocupação de portas
const corPorOcupacao = (ocupadas: number, total: number): string => {
  if (total === 0) return '#6b7280';
  const pct = (ocupadas / total) * 100;
  if (pct === 0) return '#10b981';
  if (pct < 50) return '#22c55e';
  if (pct < 75) return '#eab308';
  if (pct < 100) return '#f97316';
  return '#ef4444';
};

const labelOcupacao = (ocupadas: number, total: number): string => {
  if (total === 0) return 'Sem splitter';
  const pct = Math.round((ocupadas / total) * 100);
  return `${ocupadas}/${total} (${pct}%)`;
};

// 🚀 CENTRALIZADOR DO MAPA: Foca na primeira caixa CTO ao recarregar
function CentralizadorCaixaProxima({
  alvoInicial,
  alvoGps
}: {
  alvoInicial: [number, number] | null;
  alvoGps: [number, number] | null;
}) {
  const { useMap } = require('react-leaflet');
  const map = useMap();
  const centralizouInicialRef = useRef(false);
  const centralizouGpsRef = useRef(false);

  useEffect(() => {
    const irPara = (alvo: [number, number]) => {
      if (map && typeof map.invalidateSize === 'function') {
        map.invalidateSize();
        map.setView(alvo, 18, { animate: true, duration: 1.5 });
      }
    };

    if (alvoGps && !centralizouGpsRef.current) {
      centralizouGpsRef.current = true;
      centralizouInicialRef.current = true;
      irPara(alvoGps);
      return;
    }

    if (alvoInicial && !centralizouInicialRef.current) {
      centralizouInicialRef.current = true;
      irPara(alvoInicial);
    }
  }, [alvoInicial, alvoGps, map]);

  return null;
}

// ================================================================================
// 🏠 COMPONENTE PRINCIPAL
// ================================================================================
export default function CaixaCtoPage() {
  const settings = useSettings();
  const { operador, empresa } = useAuth();

  const [RL, setRL] = useState<any>(null);
  const [L, setL] = useState<any>(null);
  const [planoAtual, setPlanoAtual] = useState<string>('');
  const [limiteCustomizado, setLimiteCustomizado] = useState<number | null>(null);

  // === ABA ATIVA ===
  const [abaAtiva, setAbaAtiva] = useState<'mapa' | 'olts' | 'projetos' | 'hierarquia'>('mapa');

  const [listaCtos, setListaCtos] = useState<CtoItemSupabase[]>(() => {
    if (typeof window !== 'undefined') {
      const idDaEmpresa = operador?.empresaId || operador?.empresa_id || empresa?.id || 'padrao';
      const cacheSalvo = localStorage.getItem(`v5_ctos_cache_${idDaEmpresa}`);
      if (cacheSalvo) {
        try {
          const parsed = JSON.parse(cacheSalvo);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        } catch (e) {}
      }
    }
    return [];
  });

  const [temAlteracoes, setTemAlteracoes] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [carregandoBanco, setCarregandoBanco] = useState(() => listaCtos.length === 0);

  const [importandoKmz, setImportandoKmz] = useState(false);
  const [erroSegurancaKmz, setErroSegurancaKmz] = useState<string | null>(null);
  const [mensagemImportacao, setMensagemImportacao] = useState('Selecionar Arquivo KML ou KMZ');

  const [modalEmpresaAberto, setModalEmpresaAberto] = useState(false);
  const [nomeEmpresaTemp, setNomeEmpresaTemp] = useState('V5 Telecom');
  const [arquivoPendente, setArquivoPendente] = useState<File | null>(null);

  const [raioMassa, setRaioMassa] = useState<number>(100);

  const [modalListaAberto, setModalListaAberto] = useState(false);
  const [buscaLista, setBuscaLista] = useState('');
  const [filtroEmpresa, setFiltroEmpresa] = useState<string>('todas');
  const [raioMassaSelecionadas, setRaioMassaSelecionadas] = useState<number>(300);

  // Filtros do mapa
  const [filtroMapaEmpresa, setFiltroMapaEmpresa] = useState<string>('todas');
  const [filtroMapaOcupacao, setFiltroMapaOcupacao] = useState<string>('todas');
  const [filtroMapaAberto, setFiltroMapaAberto] = useState(false);

  const [modalBuscaCaixaAberto, setModalBuscaCaixaAberto] = useState(false);
  const [nomeBuscaCaixa, setNomeBuscaCaixa] = useState('');
  const [erroBuscaCaixa, setErroBuscaCaixa] = useState('');

  const [modalDeletarAberto, setModalDeletarAberto] = useState(false);
  const [idParaDeletar, setIdParaDeletar] = useState<string | null>(null);
  const [deletandoAcao, setDeletandoAcao] = useState(false);

  const [idsSelecionados, setIdsSelecionados] = useState<string[]>([]);
  const [novoNomeEmpresaMassa, setNovoNomeEmpresaMassa] = useState('');

  const [modalMapaAberto, setModalMapaAberto] = useState(false);
  const [ctoEditandoId, setCtoEditandoId] = useState<string | null>(null);
  const [enderecoBuscaMapa, setEnderecoBuscaMapa] = useState('');
  const [coordsTemp, setCoordsTemp] = useState<{ lat: number; lon: number }>({ lat: 0, lon: 0 });
  const [enderecoReverso, setEnderecoReverso] = useState('');
  const [carregandoBusca, setCarregandoBusca] = useState(false);

  const [zoomAtual, setZoomAtual] = useState(18);
  const [mapBounds, setMapBounds] = useState<any>(null);

  const [posicaoUsuario, setPosicaoUsuario] = useState<[number, number] | null>(null);

  const markerRef = useRef<any>(null);
  const mapGeralRef = useRef<any>(null);
  const [mapModalInstancia, setMapModalInstancia] = useState<any>(null);
  const [mascaraMundoGeoJson, setMascaraMundoGeoJson] = useState<any>(null);

  // === ESTADOS REDE FTTH ===
  const [listaOlts, setListaOlts] = useState<OltItem[]>([]);
  const [listaProjetos, setListaProjetos] = useState<ProjetoItem[]>([]);
  const [listaCabos, setListaCabos] = useState<CaboItem[]>([]);
  const [ocupacaoMap, setOcupacaoMap] = useState<Record<string, { ocupadas: number; total: number }>>({});
  const [carregandoRede, setCarregandoRede] = useState(false);

  // OLT form
  const [formOlt, setFormOlt] = useState({ nome: '', marca: '', modelo: '', ip_gerencia: '', localizacao: '', total_pons: 8 });
  const [editandoOltId, setEditandoOltId] = useState<string | null>(null);
  const [salvandoOlt, setSalvandoOlt] = useState(false);

  // Projeto form
  const [formProjeto, setFormProjeto] = useState({ nome: '', descricao: '', cor: '#10b981', responsavel: '' });
  const [editandoProjetoId, setEditandoProjetoId] = useState<string | null>(null);
  const [salvandoProjeto, setSalvandoProjeto] = useState(false);

  // Hierarquia
  const [oltsExpandidas, setOltsExpandidas] = useState<string[]>([]);

  // Modal detalhe CTO
  const [modalDetalheCtoAberto, setModalDetalheCtoAberto] = useState(false);
  const [ctoDetalhe, setCtoDetalhe] = useState<CtoItemSupabase | null>(null);
  const [splittersDetalhe, setSplittersDetalhe] = useState<SplitterItem[]>([]);
  const [portasDetalhe, setPortasDetalhe] = useState<PortaItem[]>([]);
  const [carregandoDetalhe, setCarregandoDetalhe] = useState(false);
  const [formSplitter, setFormSplitter] = useState({ tipo: '1:16', nome: '' });
  const [salvandoSplitter, setSalvandoSplitter] = useState(false);

  // Vincular cliente
  const [portaVinculando, setPortaVinculando] = useState<string | null>(null);
  const [buscaCliente, setBuscaCliente] = useState('');
  const [resultadosClientes, setResultadosClientes] = useState<any[]>([]);
  const [buscandoClientes, setBuscandoClientes] = useState(false);

  const nomeSedeDinamico = empresa?.cidade || settings?.cidadeEmpresa || 'Águas Lindas de Goiás';
  const latEmpresa = empresa?.lat || empresa?.latitude || settings?.latEmpresa || -15.7641;
  const lonEmpresa = empresa?.lon || empresa?.longitude || settings?.lonEmpresa || -48.2743;

  const MAX_ZIP_SIZE = 50 * 1024 * 1024;
  const MAX_UNCOMPRESSED_SIZE = 150 * 1024 * 1024;
  const MAX_FILES_INSIDE = 100;

  const idDaEmpresa = operador?.empresaId || operador?.empresa_id || empresa?.id;

  // ================================================================================
  // EFFECTS INICIAIS
  // ================================================================================
  useEffect(() => {
    fetch('https://raw.githubusercontent.com/johan/world.geo.json/master/countries/BRA.geo.json')
      .then(res => res.json())
      .then(data => {
        let aneisBrasil: any[] = [];
        if (data.features[0].geometry.type === 'MultiPolygon') {
          data.features[0].geometry.coordinates.forEach((poligono: any) => {
            aneisBrasil.push(...poligono);
          });
        } else {
          aneisBrasil = data.features[0].geometry.coordinates;
        }
        const quadradoMundo = [[[-360, 85], [360, 85], [360, -85], [-360, -85], [-360, 85]]];
        setMascaraMundoGeoJson({
          type: "FeatureCollection",
          features: [{ type: "Feature", geometry: { type: "Polygon", coordinates: [...quadradoMundo, ...aneisBrasil] }, properties: {} }]
        });
      })
      .catch(err => console.error("Erro ao criar máscara do Brasil:", err));

    async function sincronizarPlanoReal() {
      const planoDoContexto = empresa?.plano || operador?.empresa?.plano;
      const empId = operador?.empresaId || operador?.empresa_id || empresa?.id;
      if (planoDoContexto) setPlanoAtual(String(planoDoContexto).toLowerCase().trim());
      if (!supabase || !empId) return;
      try {
        const { data } = await supabase.from('empresas').select('plano, limite_customizado_ctos').eq('id', empId).maybeSingle();
        if (data) {
          if (data.plano) setPlanoAtual(String(data.plano).toLowerCase().trim());
          if (data.limite_customizado_ctos !== null) setLimiteCustomizado(Number(data.limite_customizado_ctos));
        }
      } catch (err) {}
    }
    sincronizarPlanoReal();
  }, [operador, empresa]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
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
    }
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    let cancelado = false;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelado) return;
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        if (dentroDoBrasil(lat, lon)) setPosicaoUsuario([lat, lon]);
      },
      () => {},
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 5 * 60 * 1000 }
    );
    return () => { cancelado = true; };
  }, []);

  useEffect(() => {
    if (!carregandoBanco && mapGeralRef.current) {
      setTimeout(() => {
        const mapaAtual = mapGeralRef.current;
        if (mapaAtual && typeof mapaAtual.invalidateSize === 'function') {
          mapaAtual.invalidateSize();
        }
      }, 300);
    }
  }, [carregandoBanco, zoomAtual]);

  // ================================================================================
  // ÍCONES DO MAPA
  // ================================================================================
  const criarIconeCto = useCallback((cor: string) => {
    if (!L) return null;
    return L.divIcon({
      className: 'clean-cto-dot',
      html: `<div style="width: 12px; height: 12px; background-color: ${cor}; border: 1.5px solid #000000; border-radius: 2px;"></div>`,
      iconSize: [12, 12],
      iconAnchor: [6, 6]
    });
  }, [L]);

  const iconeLimpoVerde = useMemo(() => criarIconeCto('#10b981'), [criarIconeCto]);

  const criarIconeCluster = (quantidade: number) => {
    if (!L) return null;
    return L.divIcon({
      className: 'cluster-marker',
      html: `<div style="background-color: #10b981; color: #000; font-weight: 900; font-family: monospace; font-size: 11px; width: 32px; height: 32px; border: 2px solid #ffffff; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 10px rgba(16,185,129,0.5);">${quantidade}</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });
  };

  // ================================================================================
  // CLUSTERING + FILTRAGEM
  // ================================================================================
  const ocupacaoMapRef = useRef(ocupacaoMap);
  ocupacaoMapRef.current = ocupacaoMap;

  const ctosFiltradasMapa = useMemo(() => {
    let resultado = listaCtos;
    if (filtroMapaEmpresa !== 'todas') {
      resultado = resultado.filter(cto => cto.endereco === filtroMapaEmpresa);
    }
    if (filtroMapaOcupacao !== 'todas') {
      const ocMap = ocupacaoMapRef.current;
      resultado = resultado.filter(cto => {
        const ocup = ocMap[cto.id];
        if (filtroMapaOcupacao === 'livre') return !ocup || ocup.total === 0 || ocup.ocupadas === 0;
        if (filtroMapaOcupacao === 'parcial') return ocup && ocup.total > 0 && ocup.ocupadas > 0 && (ocup.ocupadas / ocup.total) < 0.75;
        if (filtroMapaOcupacao === 'alta') return ocup && ocup.total > 0 && (ocup.ocupadas / ocup.total) >= 0.75 && (ocup.ocupadas / ocup.total) < 1;
        if (filtroMapaOcupacao === 'lotada') return ocup && ocup.total > 0 && ocup.ocupadas >= ocup.total;
        if (filtroMapaOcupacao === 'sem_splitter') return !ocup || ocup.total === 0;
        return true;
      });
    }
    return resultado;
  }, [listaCtos, filtroMapaEmpresa, filtroMapaOcupacao]);

  const ctosAgrupadasParaExibir = useMemo(() => {
    if (ctosFiltradasMapa.length === 0) return [];
    const visiveis = (!mapBounds || ctosFiltradasMapa.length <= 1000) ? ctosFiltradasMapa : ctosFiltradasMapa.filter(cto => cto.lat !== undefined && cto.lon !== undefined && mapBounds.contains([cto.lat, cto.lon]));
    if (zoomAtual >= 15) return visiveis.map(c => ({ tipo: 'individual', ...c }));

    const precisaoDecimal = zoomAtual < 12 ? 1 : 2;
    const clustersMap: { [key: string]: { lat: number; lon: number; itens: CtoItemSupabase[] } } = {};

    visiveis.forEach(cto => {
      if (cto.lat === undefined || cto.lon === undefined) return;
      const chave = `${cto.lat.toFixed(precisaoDecimal)},${cto.lon.toFixed(precisaoDecimal)}`;
      if (!clustersMap[chave]) clustersMap[chave] = { lat: cto.lat, lon: cto.lon, itens: [] };
      clustersMap[chave].itens.push(cto);
    });

    return Object.values(clustersMap).map(cluster => {
      if (cluster.itens.length === 1) return { tipo: 'individual', ...cluster.itens[0] };
      return { tipo: 'cluster', id: `cluster-${cluster.lat}-${cluster.lon}`, lat: cluster.lat, lon: cluster.lon, quantidade: cluster.itens.length, itens: cluster.itens };
    });
  }, [ctosFiltradasMapa, mapBounds, zoomAtual]);

  // ================================================================================
  // BUSCAR CTOs DA API
  // ================================================================================
  const jaCarregouRef = useRef(false);
  const buscarCtosDaApi = useCallback(async (forcarAtualizacao = false) => {
    if (!idDaEmpresa) { setCarregandoBanco(false); return; }

    const chaveCache = `v5_ctos_cache_${idDaEmpresa}`;
    const cacheTimestampKey = `v5_ctos_cache_ts_${idDaEmpresa}`;

    // Se já carregou e não é forçado, não busca de novo
    if (!forcarAtualizacao && jaCarregouRef.current) { return; }

    // Tenta usar cache do localStorage (válido por 5 minutos)
    if (!forcarAtualizacao) {
      const dadosSalvosCache = localStorage.getItem(chaveCache);
      const tsCache = localStorage.getItem(cacheTimestampKey);
      const cacheValido = tsCache && (Date.now() - Number(tsCache)) < 5 * 60 * 1000;
      if (dadosSalvosCache && cacheValido) {
        try {
          const ctosParseadas = JSON.parse(dadosSalvosCache);
          if (Array.isArray(ctosParseadas) && ctosParseadas.length > 0) {
            setListaCtos(ctosParseadas);
            setCarregandoBanco(false);
            setTemAlteracoes(false);
            jaCarregouRef.current = true;
            return;
          }
        } catch (e) {}
      }
    }

    setCarregandoBanco(true);
    try {
      const res = await fetch('/api/ctos');
      const data = await res.json();
      if (data.sucesso && data.ctos) {
        setListaCtos(data.ctos);
        localStorage.setItem(chaveCache, JSON.stringify(data.ctos));
        localStorage.setItem(cacheTimestampKey, String(Date.now()));
      } else {
        setListaCtos([]);
      }
      setTemAlteracoes(false);
      jaCarregouRef.current = true;
    } catch (err) {
      setListaCtos([]);
    } finally {
      setCarregandoBanco(false);
    }
  }, [idDaEmpresa]);

  useEffect(() => { buscarCtosDaApi(); }, [buscarCtosDaApi]);

  // ================================================================================
  // BUSCAR DADOS DA REDE (OLTs, Projetos, Cabos, Ocupação)
  // ================================================================================
  const jaCarregouRedeRef = useRef(false);
  const buscarDadosRede = useCallback(async (forcar = false) => {
    if (!idDaEmpresa) return;
    if (!forcar && jaCarregouRedeRef.current) return;
    setCarregandoRede(true);
    try {
      const [resOlts, resProjetos, resCabos] = await Promise.all([
        fetch('/api/rede/olts'),
        fetch('/api/rede/projetos'),
        fetch('/api/rede/cabos'),
      ]);
      const [dataOlts, dataProjetos, dataCabos] = await Promise.all([
        resOlts.json(),
        resProjetos.json(),
        resCabos.json(),
      ]);
      if (dataOlts.sucesso) setListaOlts(dataOlts.dados || []);
      if (dataProjetos.sucesso) setListaProjetos(dataProjetos.dados || []);
      if (dataCabos.sucesso) setListaCabos(dataCabos.dados || []);
      jaCarregouRedeRef.current = true;
    } catch (err) {
      console.error('Erro ao buscar dados da rede:', err);
    } finally {
      setCarregandoRede(false);
    }
  }, [idDaEmpresa]);

  const jaCarregouOcupacaoRef = useRef(false);
  const buscarOcupacaoGeral = useCallback(async (forcar = false) => {
    if (!supabase || !idDaEmpresa) return;
    if (!forcar && jaCarregouOcupacaoRef.current) return;
    try {
      const { data: portas } = await supabase
        .from('portas_cto')
        .select('id, splitter_id, status, cliente_id')
        .eq('empresa_id', idDaEmpresa);

      const { data: splitters } = await supabase
        .from('splitters')
        .select('id, cto_id')
        .eq('empresa_id', idDaEmpresa);

      if (!portas || !splitters) return;

      const splitterToCto: Record<string, string> = {};
      splitters.forEach(s => { splitterToCto[s.id] = s.cto_id; });

      const mapa: Record<string, { ocupadas: number; total: number }> = {};
      portas.forEach(p => {
        const ctoId = splitterToCto[p.splitter_id];
        if (!ctoId) return;
        if (!mapa[ctoId]) mapa[ctoId] = { ocupadas: 0, total: 0 };
        mapa[ctoId].total++;
        if (p.status === 'ocupada' || p.cliente_id) mapa[ctoId].ocupadas++;
      });
      setOcupacaoMap(mapa);
      jaCarregouOcupacaoRef.current = true;
    } catch (err) {
      console.error('Erro ao buscar ocupação:', err);
    }
  }, [idDaEmpresa]);

  useEffect(() => {
    buscarDadosRede();
    buscarOcupacaoGeral();
  }, [buscarDadosRede, buscarOcupacaoGeral]);

  // ================================================================================
  // DETALHE CTO (Splitters + Portas)
  // ================================================================================
  const abrirDetalheCto = useCallback(async (cto: CtoItemSupabase) => {
    setCtoDetalhe(cto);
    setModalDetalheCtoAberto(true);
    setCarregandoDetalhe(true);
    setSplittersDetalhe([]);
    setPortasDetalhe([]);

    if (!supabase || !idDaEmpresa) { setCarregandoDetalhe(false); return; }

    try {
      const { data: splitters } = await supabase
        .from('splitters')
        .select('*')
        .eq('cto_id', cto.id)
        .eq('empresa_id', idDaEmpresa);

      if (splitters && splitters.length > 0) {
        setSplittersDetalhe(splitters);
        const splitterIds = splitters.map(s => s.id);
        const { data: portas } = await supabase
          .from('portas_cto')
          .select('*')
          .in('splitter_id', splitterIds)
          .eq('empresa_id', idDaEmpresa)
          .order('numero');

        if (portas) {
          // Buscar nomes dos clientes vinculados
          const clienteIds = portas.filter(p => p.cliente_id).map(p => p.cliente_id);
          let clienteNomes: Record<string, string> = {};
          if (clienteIds.length > 0) {
            const { data: clientes } = await supabase
              .from('clientes')
              .select('id, nome')
              .in('id', clienteIds);
            if (clientes) clientes.forEach(c => { clienteNomes[c.id] = c.nome; });
          }
          setPortasDetalhe(portas.map(p => ({ ...p, cliente_nome: p.cliente_id ? clienteNomes[p.cliente_id] || 'Cliente' : undefined })));
        }
      }
    } catch (err) {
      console.error('Erro ao carregar detalhe CTO:', err);
    } finally {
      setCarregandoDetalhe(false);
    }
  }, [idDaEmpresa]);

  // ================================================================================
  // CRUD SPLITTER
  // ================================================================================
  const handleAdicionarSplitter = async () => {
    if (!ctoDetalhe || !idDaEmpresa) return;
    setSalvandoSplitter(true);
    try {
      const res = await fetch('/api/rede/splitters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cto_id: ctoDetalhe.id, tipo: formSplitter.tipo, nome: formSplitter.nome || undefined })
      });
      const data = await res.json();
      if (data.sucesso) {
        tocarEfeitoSonoro('sucesso');
        setFormSplitter({ tipo: '1:16', nome: '' });
        await abrirDetalheCto(ctoDetalhe);
        await buscarOcupacaoGeral(true);
      } else {
        tocarEfeitoSonoro('erro');
        alert(data.erro || 'Erro ao adicionar splitter');
      }
    } catch (err) {
      tocarEfeitoSonoro('erro');
    } finally {
      setSalvandoSplitter(false);
    }
  };

  // ================================================================================
  // VINCULAR / LIBERAR PORTA
  // ================================================================================
  const handleBuscarClientes = async () => {
    if (!buscaCliente.trim()) return;
    setBuscandoClientes(true);
    try {
      const res = await fetch(`/api/clientes?busca=${encodeURIComponent(buscaCliente)}`);
      const data = await res.json();
      setResultadosClientes(data.clientes || []);
    } catch (err) {
      setResultadosClientes([]);
    } finally {
      setBuscandoClientes(false);
    }
  };

  const handleVincularCliente = async (portaId: string, clienteId: string) => {
    try {
      const res = await fetch('/api/rede/portas', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: portaId, status: 'ocupada', cliente_id: clienteId })
      });
      const data = await res.json();
      if (data.sucesso) {
        tocarEfeitoSonoro('sucesso');
        setPortaVinculando(null);
        setBuscaCliente('');
        setResultadosClientes([]);
        if (ctoDetalhe) await abrirDetalheCto(ctoDetalhe);
        await buscarOcupacaoGeral(true);
      } else {
        tocarEfeitoSonoro('erro');
        alert(data.erro || 'Erro ao vincular');
      }
    } catch (err) {
      tocarEfeitoSonoro('erro');
    }
  };

  const handleLiberarPorta = async (portaId: string) => {
    try {
      const res = await fetch('/api/rede/portas', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: portaId, status: 'livre', cliente_id: null })
      });
      const data = await res.json();
      if (data.sucesso) {
        tocarEfeitoSonoro('sucesso');
        if (ctoDetalhe) await abrirDetalheCto(ctoDetalhe);
        await buscarOcupacaoGeral(true);
      }
    } catch (err) {
      tocarEfeitoSonoro('erro');
    }
  };

  // ================================================================================
  // CRUD OLT
  // ================================================================================
  const handleSalvarOlt = async () => {
    if (!formOlt.nome.trim()) return;
    setSalvandoOlt(true);
    try {
      const method = editandoOltId ? 'PUT' : 'POST';
      const body = editandoOltId ? { ...formOlt, id: editandoOltId } : formOlt;
      const res = await fetch('/api/rede/olts', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (data.sucesso) {
        tocarEfeitoSonoro('sucesso');
        setFormOlt({ nome: '', marca: '', modelo: '', ip_gerencia: '', localizacao: '', total_pons: 8 });
        setEditandoOltId(null);
        await buscarDadosRede(true);
      } else {
        tocarEfeitoSonoro('erro');
        alert(data.erro || 'Erro');
      }
    } catch (err) {
      tocarEfeitoSonoro('erro');
    } finally {
      setSalvandoOlt(false);
    }
  };

  const handleDeletarOlt = async (id: string) => {
    if (!confirm('Apagar esta OLT?')) return;
    try {
      const res = await fetch('/api/rede/olts', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
      const data = await res.json();
      if (data.sucesso) { tocarEfeitoSonoro('sucesso'); await buscarDadosRede(true); }
      else { tocarEfeitoSonoro('erro'); alert(data.erro || 'Erro'); }
    } catch (err) { tocarEfeitoSonoro('erro'); }
  };

  // ================================================================================
  // CRUD PROJETO
  // ================================================================================
  const handleSalvarProjeto = async () => {
    if (!formProjeto.nome.trim()) return;
    setSalvandoProjeto(true);
    try {
      const method = editandoProjetoId ? 'PUT' : 'POST';
      const body = editandoProjetoId ? { ...formProjeto, id: editandoProjetoId } : formProjeto;
      const res = await fetch('/api/rede/projetos', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (data.sucesso) {
        tocarEfeitoSonoro('sucesso');
        setFormProjeto({ nome: '', descricao: '', cor: '#10b981', responsavel: '' });
        setEditandoProjetoId(null);
        await buscarDadosRede(true);
      } else {
        tocarEfeitoSonoro('erro');
        alert(data.erro || 'Erro');
      }
    } catch (err) {
      tocarEfeitoSonoro('erro');
    } finally {
      setSalvandoProjeto(false);
    }
  };

  const handleDeletarProjeto = async (id: string) => {
    if (!confirm('Apagar este projeto?')) return;
    try {
      const res = await fetch('/api/rede/projetos', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
      const data = await res.json();
      if (data.sucesso) { tocarEfeitoSonoro('sucesso'); await buscarDadosRede(true); }
      else { tocarEfeitoSonoro('erro'); alert(data.erro || 'Erro'); }
    } catch (err) { tocarEfeitoSonoro('erro'); }
  };

  // ================================================================================
  // FUNÇÕES ORIGINAIS PRESERVADAS
  // ================================================================================
  useEffect(() => {
    if (coordsTemp.lat === 0 && coordsTemp.lon === 0) {
      setCoordsTemp({ lat: latEmpresa, lon: lonEmpresa });
    }
  }, [latEmpresa, lonEmpresa, coordsTemp.lat, coordsTemp.lon]);

  const buscarEnderecoReverso = useCallback(async (novasCoords: { lat: number; lon: number }) => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${novasCoords.lat}&lon=${novasCoords.lon}`);
      const data = await res.json();
      if (data && data.display_name) setEnderecoReverso(data.display_name);
    } catch (err) {}
  }, []);

  useEffect(() => {
    if (mapModalInstancia && modalMapaAberto) {
      const timer = setTimeout(() => mapModalInstancia.invalidateSize(), 300);
      const onMapClick = (e: any) => {
        tocarEfeitoSonoro('pop');
        const novasCoords = { lat: e.latlng.lat, lon: e.latlng.lng };
        setCoordsTemp(novasCoords);
        buscarEnderecoReverso(novasCoords);
      };
      mapModalInstancia.on('click', onMapClick);
      return () => { clearTimeout(timer); mapModalInstancia.off('click', onMapClick); };
    }
  }, [mapModalInstancia, modalMapaAberto, buscarEnderecoReverso]);

  const eventHandlersArrasto = useMemo(() => ({
    dragend() {
      tocarEfeitoSonoro('clique');
      const marker = markerRef.current;
      if (marker != null) {
        const latLng = marker.getLatLng();
        const novasCoords = { lat: latLng.lat, lon: latLng.lng };
        setCoordsTemp(novasCoords);
        buscarEnderecoReverso(novasCoords);
      }
    },
  }), [buscarEnderecoReverso]);

  const configPlanoAtual = PLANOS[planoAtual];
  const limitePadraoPlano = configPlanoAtual ? configPlanoAtual.max_ctos : "ERRO";
  const limiteCtos = limiteCustomizado !== null ? limiteCustomizado : limitePadraoPlano;
  const totalCaixas = listaCtos.length;
  const bateuLimite = typeof limiteCtos === 'number' ? totalCaixas >= limiteCtos : false;
  const porcentagemUso = typeof limiteCtos === 'number' && limiteCtos > 0 ? Math.min((totalCaixas / limiteCtos) * 100, 100) : 0;

  const exportarParaKml = () => {
    if (!listaCtos || listaCtos.length === 0) {
      tocarEfeitoSonoro('erro');
      alert("Não existem caixas CTO cadastradas para exportar.");
      return;
    }
    tocarEfeitoSonoro('sucesso');
    let kmlConteudo = `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n  <Document>\n    <name>Caixas CTO - V5 Cloud</name>\n`;
    listaCtos.forEach((cto) => {
      const ponto = normalizarCoordenada(cto.lat, cto.lon);
      if (ponto) {
        kmlConteudo += `    <Placemark>\n      <name><![CDATA[${cto.identificacao}]]></name>\n      <description><![CDATA[Empresa: ${cto.endereco || 'V5 Telecom'} | Raio: ${cto.raio || 300}m]]></description>\n      <Point>\n        <coordinates>${ponto[1]},${ponto[0]},0</coordinates>\n      </Point>\n    </Placemark>\n`;
      }
    });
    kmlConteudo += `  </Document>\n</kml>`;
    const blob = new Blob([kmlConteudo], { type: 'application/vnd.google-earth.kml+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `caixas-cto-${nomeSedeDinamico.toLowerCase().replace(/[^a-z0-9]/g, '-')}.kml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleLocalizarCaixaPorNome = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomeBuscaCaixa.trim()) return;
    const termo = nomeBuscaCaixa.toLowerCase().trim();
    const caixaEncontrada = listaCtos.find(c => c.identificacao && c.identificacao.toLowerCase().includes(termo));
    if (caixaEncontrada) {
      const ponto = normalizarCoordenada(caixaEncontrada.lat, caixaEncontrada.lon);
      if (ponto) {
        tocarEfeitoSonoro('sucesso');
        setModalBuscaCaixaAberto(false);
        setNomeBuscaCaixa('');
        setErroBuscaCaixa('');
        if (mapGeralRef.current) mapGeralRef.current.setView(ponto, 19, { animate: true, duration: 1.5 });
        return;
      }
    }
    tocarEfeitoSonoro('erro');
    setErroBuscaCaixa(`Caixa "${nomeBuscaCaixa}" não encontrada.`);
  };

  const handleAplicarRaioEmMassa = () => {
    tocarEfeitoSonoro('clique');
    if (listaCtos.length === 0) return;
    const novaLista = listaCtos.map(item => ({ ...item, raio: Number(raioMassa) }));
    setListaCtos(novaLista);
    setTemAlteracoes(true);
  };

  const handleSelecionarArquivoInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    setErroSegurancaKmz(null);
    const nomeArquivo = arquivo.name.toLowerCase();
    if (arquivo.size > MAX_ZIP_SIZE) { tocarEfeitoSonoro('erro'); setErroSegurancaKmz(`Erro: O arquivo não pode ultrapassar ${(MAX_ZIP_SIZE / 1024 / 1024)}MB.`); e.target.value = ''; return; }
    if (!nomeArquivo.endsWith('.kml') && !nomeArquivo.endsWith('.kmz')) { tocarEfeitoSonoro('erro'); setErroSegurancaKmz('Erro: Formato inválido. Selecione ficheiros .KML ou .KMZ'); e.target.value = ''; return; }
    tocarEfeitoSonoro('clique');
    setArquivoPendente(arquivo);
    setModalEmpresaAberto(true);
    e.target.value = '';
  };

  const handleConfirmarImportacaoComEmpresa = async () => {
    if (!arquivoPendente) return;
    tocarEfeitoSonoro('sucesso');
    setModalEmpresaAberto(false);
    const arquivo = arquivoPendente;
    const nomeArquivo = arquivo.name.toLowerCase();
    setImportandoKmz(true);
    setMensagemImportacao('Analisando segurança do arquivo...');
    try {
      let conteudoTexto = '';
      if (nomeArquivo.endsWith('.kmz')) {
        const zip = new JSZip();
        const conteudo = await zip.loadAsync(arquivo);
        const numeroDeArquivos = Object.keys(conteudo.files).length;
        if (numeroDeArquivos > MAX_FILES_INSIDE) throw new Error('Alerta de Segurança: Arquivo contém demasiados itens.');
        let kmlEncontrado = false;
        let tamanhoTotalDescompactado = 0;
        for (const [filename, zipEntry] of Object.entries(conteudo.files)) {
          if (zipEntry.dir) continue;
          tamanhoTotalDescompactado += zipEntry._data.uncompressedSize;
          if (tamanhoTotalDescompactado > MAX_UNCOMPRESSED_SIZE) throw new Error("ALERTA: Possível 'Zip Bomb' detetada.");
          if (filename.toLowerCase().endsWith('.kml')) { conteudoTexto = await zipEntry.async("text"); kmlEncontrado = true; }
        }
        if (!kmlEncontrado) throw new Error("Nenhum ficheiro KML válido encontrado.");
      } else {
        conteudoTexto = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve(e.target?.result as string);
          reader.onerror = () => reject(new Error('Falha ao ler o ficheiro KML.'));
          reader.readAsText(arquivo);
        });
      }
      setMensagemImportacao('Descodificando mapas...');
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(conteudoTexto, "text/xml");
      const placemarks = xmlDoc.getElementsByTagName("Placemark");
      const todasAsCaixasExtraidas: CtoItemSupabase[] = [];
      let contador = listaCtos.length + 1;
      for (let i = 0; i < placemarks.length; i++) {
        const placemark = placemarks[i];
        const point = placemark.getElementsByTagName("Point")[0];
        if (!point) continue;
        const coordsNode = point.getElementsByTagName("coordinates")[0];
        if (!coordsNode) continue;
        const nameNode = placemark.getElementsByTagName("name")[0];
        const nomeCto = nameNode ? nameNode.textContent?.trim() : `CTO-${contador}`;
        const partes = (coordsNode.textContent?.trim() || "").split(',');
        if (partes.length >= 2) {
          const lon = parseFloat(partes[0]);
          const lat = parseFloat(partes[1]);
          if (!isNaN(lat) && !isNaN(lon)) {
            todasAsCaixasExtraidas.push({ id: `temp-${Date.now()}-${contador}`, identificacao: nomeCto || `CTO-KML-${contador}`, endereco: nomeEmpresaTemp || 'V5 Telecom', raio: Number(raioMassa), lat, lon });
            contador++;
          }
        }
      }
      if (todasAsCaixasExtraidas.length === 0) throw new Error('Nenhuma caixa encontrada com pontos válidos.');
      const tamanhoLote = 300;
      let indiceAtual = 0;
      const carregarProximoLote = () => {
        if (indiceAtual < todasAsCaixasExtraidas.length) {
          const lote = todasAsCaixasExtraidas.slice(indiceAtual, indiceAtual + tamanhoLote);
          setListaCtos(prev => [...prev, ...lote]);
          setTemAlteracoes(true);
          indiceAtual += tamanhoLote;
          setMensagemImportacao(`A injetar dados... (${Math.min(indiceAtual, todasAsCaixasExtraidas.length)} / ${todasAsCaixasExtraidas.length})`);
          setTimeout(carregarProximoLote, 30);
        } else {
          tocarEfeitoSonoro('sucesso');
          setImportandoKmz(false);
          setMensagemImportacao('Selecionar Arquivo KML ou KMZ');
          setArquivoPendente(null);
        }
      };
      carregarProximoLote();
    } catch (err: any) {
      tocarEfeitoSonoro('erro');
      setErroSegurancaKmz(err.message || 'Falha crítica ao processar o arquivo.');
      setImportandoKmz(false);
      setMensagemImportacao('Selecionar Arquivo KML ou KMZ');
      setArquivoPendente(null);
    }
  };

  const handleAdicionarCto = () => {
    tocarEfeitoSonoro('clique');
    if (bateuLimite) { tocarEfeitoSonoro('erro'); alert(`Limite de caixas CTO atingido!`); return; }
    const novaCtoTemp = { id: `temp-${Date.now()}`, identificacao: `CTO-0${listaCtos.length + 1}`, endereco: 'V5 Telecom', raio: Number(raioMassa), lat: latEmpresa, lon: lonEmpresa };
    setListaCtos([...listaCtos, novaCtoTemp]);
    setTemAlteracoes(true);
  };

  const abrirModalDeletarCto = (id: string) => { tocarEfeitoSonoro('pop'); setIdParaDeletar(id); setModalDeletarAberto(true); };

  const handleConfirmarDeletarCto = async () => {
    if (!idParaDeletar) return;
    setDeletandoAcao(true);
    const id = idParaDeletar;
    if (!id.startsWith('temp-') && supabase) {
      try {
        const { error } = await supabase.from('ctos').delete().eq('id', id);
        if (error) { tocarEfeitoSonoro('erro'); alert("Erro ao apagar: " + error.message); setDeletandoAcao(false); setModalDeletarAberto(false); return; }
      } catch (err: any) { tocarEfeitoSonoro('erro'); alert("Erro ao apagar: " + err.message); setDeletandoAcao(false); setModalDeletarAberto(false); return; }
    }
    tocarEfeitoSonoro('sucesso');
    const novaLista = listaCtos.filter(item => item.id !== id);
    setListaCtos(novaLista);
    setIdsSelecionados(prev => prev.filter(i => i !== id));
    if (idDaEmpresa) localStorage.setItem(`v5_ctos_cache_${idDaEmpresa}`, JSON.stringify(novaLista));
    setDeletandoAcao(false);
    setModalDeletarAberto(false);
    setIdParaDeletar(null);
  };

  const handleAtualizarCtoLocal = (id: string, campo: keyof CtoItemSupabase, valor: any) => {
    setListaCtos(prev => prev.map(item => item.id === id ? { ...item, [campo]: valor } : item));
    setTemAlteracoes(true);
  };

  const empresasUnicas = useMemo(() => {
    const set = new Set<string>();
    listaCtos.forEach(cto => {
      if (cto.endereco) set.add(cto.endereco);
    });
    return Array.from(set).sort();
  }, [listaCtos]);

  const ctosFiltradas = listaCtos.filter(cto => {
    const termo = buscaLista.toLowerCase();
    const matchBusca = cto.identificacao?.toLowerCase().includes(termo) || cto.endereco?.toLowerCase().includes(termo);
    const matchEmpresa = filtroEmpresa === 'todas' || cto.endereco === filtroEmpresa;
    return matchBusca && matchEmpresa;
  });

  const toggleSelecionarTodas = () => {
    tocarEfeitoSonoro('clique');
    if (idsSelecionados.length === ctosFiltradas.length) setIdsSelecionados([]);
    else setIdsSelecionados(ctosFiltradas.map(c => c.id));
  };

  const toggleSelecionarCaixa = (id: string) => {
    tocarEfeitoSonoro('clique');
    if (idsSelecionados.includes(id)) setIdsSelecionados(idsSelecionados.filter(i => i !== id));
    else setIdsSelecionados([...idsSelecionados, id]);
  };

  const aplicarEmpresaEmMassa = () => {
    if (!novoNomeEmpresaMassa || idsSelecionados.length === 0) return;
    tocarEfeitoSonoro('sucesso');
    const novaLista = listaCtos.map(item => idsSelecionados.includes(item.id) ? { ...item, endereco: novoNomeEmpresaMassa } : item);
    setListaCtos(novaLista);
    setTemAlteracoes(true);
    setNovoNomeEmpresaMassa('');
    alert(`Empresa atualizada em ${idsSelecionados.length} caixas!`);
  };

  const aplicarRaioEmMassa = () => {
    if (idsSelecionados.length === 0) return;
    tocarEfeitoSonoro('sucesso');
    const novaLista = listaCtos.map(item => idsSelecionados.includes(item.id) ? { ...item, raio: raioMassaSelecionadas } : item);
    setListaCtos(novaLista);
    setTemAlteracoes(true);
    alert(`Raio atualizado para ${raioMassaSelecionadas}m em ${idsSelecionados.length} caixas!`);
  };

  const apagarSelecionadasEmMassa = async () => {
    if (idsSelecionados.length === 0) return;
    tocarEfeitoSonoro('pop');
    const idsParaDeletarServidor = idsSelecionados.filter(id => !id.startsWith('temp-'));
    if (idsParaDeletarServidor.length > 0 && supabase) {
      try {
        for (let i = 0; i < idsParaDeletarServidor.length; i += 100) {
          const lote = idsParaDeletarServidor.slice(i, i + 100);
          const { error } = await supabase.from('ctos').delete().in('id', lote);
          if (error) throw error;
        }
      } catch (err: any) { tocarEfeitoSonoro('erro'); alert("Erro ao apagar no Supabase: " + err.message); return; }
    }
    tocarEfeitoSonoro('sucesso');
    const novaLista = listaCtos.filter(item => !idsSelecionados.includes(item.id));
    setListaCtos(novaLista);
    setIdsSelecionados([]);
    setModalListaAberto(false);
    setTemAlteracoes(true);
    if (idDaEmpresa) localStorage.setItem(`v5_ctos_cache_${idDaEmpresa}`, JSON.stringify(novaLista));
  };

  const abrirModalMapa = (cto: CtoItemSupabase) => {
    tocarEfeitoSonoro('pop');
    setCtoEditandoId(cto.id);
    setEnderecoBuscaMapa(nomeSedeDinamico);
    setCoordsTemp({ lat: cto.lat || latEmpresa, lon: cto.lon || lonEmpresa });
    setEnderecoReverso('');
    setModalMapaAberto(true);
  };

  const handleBuscarEnderecoMapa = async () => {
    if (!enderecoBuscaMapa) return;
    tocarEfeitoSonoro('clique');
    setCarregandoBusca(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(enderecoBuscaMapa + ", " + nomeSedeDinamico)}&limit=1`);
      const data = await res.json();
      if (data && data.length > 0) setCoordsTemp({ lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon) });
    } catch (err) {} finally { setCarregandoBusca(false); }
  };

  const handleSalvarCoordsCto = () => {
    tocarEfeitoSonoro('sucesso');
    if (ctoEditandoId) {
      setListaCtos(listaCtos.map(item => item.id === ctoEditandoId ? { ...item, lat: coordsTemp.lat, lon: coordsTemp.lon } : item));
      setTemAlteracoes(true);
    }
    setModalMapaAberto(false);
    setCtoEditandoId(null);
  };

  const handleSalvarTudoEmLote = async (e?: React.FormEvent | React.MouseEvent) => {
    if (e) e.preventDefault();
    if (!temAlteracoes || salvando) return;
    tocarEfeitoSonoro('clique');
    setSalvando(true);
    try {
      const novas = listaCtos.filter(c => c.id.startsWith('temp-')).map(({ id, ...rest }) => ({
        identificacao: rest.identificacao,
        endereco: rest.endereco,
        raio: rest.raio,
        lat: rest.lat,
        lon: rest.lon,
      }));
      const atualizadas = listaCtos.filter(c => !c.id.startsWith('temp-')).map(c => ({
        id: c.id,
        identificacao: c.identificacao,
        endereco: c.endereco,
        raio: c.raio,
        lat: c.lat,
        lon: c.lon,
      }));

      const res = await fetch('/api/ctos', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ novas, atualizadas, removidas: [] }),
      });
      const data = await res.json();
      if (!data.sucesso) throw new Error(data.erro || 'Erro ao salvar');

      // Atualiza cache local sem fazer nova requisição
      const chaveCache = `v5_ctos_cache_${idDaEmpresa}`;
      const cacheTimestampKey = `v5_ctos_cache_ts_${idDaEmpresa}`;
      localStorage.setItem(chaveCache, JSON.stringify(listaCtos));
      localStorage.setItem(cacheTimestampKey, String(Date.now()));

      tocarEfeitoSonoro('sucesso');
      setTemAlteracoes(false);
      setSalvo(true);
      setTimeout(() => setSalvo(false), 4000);
    } catch (err: any) {
      tocarEfeitoSonoro('erro');
      alert("Erro ao salvar: " + err.message);
    } finally {
      setSalvando(false);
    }
  };

  const pontosValidosCtos = useMemo(() => {
    const resultado: [number, number][] = [];
    for (const cto of listaCtos) {
      const ponto = normalizarCoordenada(cto?.lat, cto?.lon);
      if (ponto) resultado.push(ponto);
    }
    return resultado;
  }, [listaCtos]);

  const refSede = useMemo<[number, number]>(
    () => normalizarCoordenada(latEmpresa, lonEmpresa) || [-15.7641, -48.2743],
    [latEmpresa, lonEmpresa]
  );

  const alvoInicial = useMemo(
    () => (pontosValidosCtos.length > 0 ? pontoMaisProximo(pontosValidosCtos, refSede) : null),
    [pontosValidosCtos, refSede]
  );

  const alvoGps = useMemo(
    () => (posicaoUsuario && pontosValidosCtos.length > 0 ? pontoMaisProximo(pontosValidosCtos, posicaoUsuario) : null),
    [pontosValidosCtos, posicaoUsuario]
  );

  const centroGeral: [number, number] = alvoGps || alvoInicial || refSede;

  // Stats para dashboard de capacidade
  const totalPortas = Object.values(ocupacaoMap).reduce((acc, v) => acc + v.total, 0);
  const totalOcupadas = Object.values(ocupacaoMap).reduce((acc, v) => acc + v.ocupadas, 0);
  const totalLivres = totalPortas - totalOcupadas;
  const pctOcupacao = totalPortas > 0 ? Math.round((totalOcupadas / totalPortas) * 100) : 0;

  // ================================================================================
  // RENDER
  // ================================================================================
  return (
    <div className="p-8 space-y-6 bg-[#0a0a0a] min-h-screen text-zinc-50 font-sans relative">
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <style jsx global>{`
        .leaflet-tile-pane, .leaflet-tile-pane img, .leaflet-layer, .leaflet-container {
          filter: none !important; -webkit-filter: none !important;
        }
      `}</style>

      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight font-mono text-white flex items-center gap-2">
            <Network className="w-6 h-6 text-emerald-400" /> Rede FTTH & Caixas CTO
          </h1>
          <p className="text-zinc-400 text-sm mt-0.5">Gestão completa da infraestrutura de fibra óptica.</p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button type="button" onClick={() => { buscarCtosDaApi(true); buscarDadosRede(true); buscarOcupacaoGeral(true); }}
            className="px-4 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-emerald-400 text-xs font-mono font-bold uppercase transition-all flex items-center gap-2 cursor-pointer border border-zinc-700">
            <RefreshCw className="w-4 h-4" /> Atualizar Nuvem
          </button>
          <button type="button" onClick={handleAdicionarCto}
            className={`px-5 py-3 rounded-xl text-xs font-mono font-bold uppercase transition-all flex items-center gap-2 cursor-pointer ${
              bateuLimite ? 'bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20' : 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
            }`}>
            {bateuLimite ? <><Rocket className="w-4 h-4" /> Upgrade para Adicionar</> : <><Plus className="w-4 h-4" /> Adicionar CTO</>}
          </button>
        </div>
      </div>

      {/* DASHBOARD DE CAPACIDADE */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
          <div className="text-[10px] font-mono uppercase text-zinc-500 mb-1">CTOs Mapeadas</div>
          <div className="text-2xl font-black font-mono text-white">{totalCaixas}</div>
        </div>
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
          <div className="text-[10px] font-mono uppercase text-zinc-500 mb-1">Portas Totais</div>
          <div className="text-2xl font-black font-mono text-emerald-400">{totalPortas}</div>
        </div>
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
          <div className="text-[10px] font-mono uppercase text-zinc-500 mb-1">Portas Ocupadas</div>
          <div className="text-2xl font-black font-mono text-yellow-400">{totalOcupadas}</div>
        </div>
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
          <div className="text-[10px] font-mono uppercase text-zinc-500 mb-1">Portas Livres</div>
          <div className="text-2xl font-black font-mono text-emerald-400">{totalLivres}</div>
          <div className="mt-1 w-full bg-black rounded-full h-1.5 overflow-hidden">
            <div className="h-full rounded-full bg-yellow-500 transition-all" style={{ width: `${pctOcupacao}%` }}></div>
          </div>
        </div>
      </div>

      {/* ABAS DE NAVEGAÇÃO */}
      <div className="flex gap-1 bg-zinc-900/60 border border-zinc-800 rounded-xl p-1">
        {[
          { id: 'mapa' as const, icon: Globe, label: 'Mapa & CTOs' },
          { id: 'olts' as const, icon: Server, label: 'OLTs' },
          { id: 'projetos' as const, icon: FolderKanban, label: 'Projetos' },
          { id: 'hierarquia' as const, icon: GitBranch, label: 'Hierarquia' },
        ].map(tab => (
          <button key={tab.id} type="button" onClick={() => { tocarEfeitoSonoro('clique'); setAbaAtiva(tab.id); }}
            className={`flex-1 px-4 py-2.5 rounded-lg text-xs font-mono font-bold uppercase transition-all flex items-center justify-center gap-2 cursor-pointer ${
              abaAtiva === tab.id ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'
            }`}>
            <tab.icon className="w-4 h-4" /> {tab.label}
          </button>
        ))}
      </div>

      {/* BARRA DE LICENÇAS */}
      <Card className="border border-zinc-900 bg-zinc-900/40 backdrop-blur">
        <CardContent className="p-6">
          <div className="flex justify-between text-sm font-bold mb-3">
            <span className="text-zinc-300 font-mono uppercase tracking-widest text-xs flex items-center gap-2">
              Uso de Licenças de Rede (Plano {planoAtual ? planoAtual.toUpperCase() : 'CARREGANDO...'})
            </span>
            <span className={bateuLimite ? "text-red-400 font-mono" : "text-emerald-400 font-mono"}>
              {totalCaixas} / {limiteCtos} Caixas Mapeadas
            </span>
          </div>
          <div className="w-full bg-black rounded-full h-2.5 overflow-hidden border border-zinc-800">
            <div className={`h-full rounded-full transition-all duration-700 ${bateuLimite ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${porcentagemUso}%` }}></div>
          </div>
        </CardContent>
      </Card>

      {erroSegurancaKmz && (
        <div className="p-3.5 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs font-mono flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" /> {erroSegurancaKmz}
        </div>
      )}

      {salvo && (
        <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-xs font-mono flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> Caixas CTO sincronizadas com o Supabase com sucesso!
        </div>
      )}

      {/* ============================================================ */}
      {/* ABA: MAPA & CTOs */}
      {/* ============================================================ */}
      {abaAtiva === 'mapa' && (
        <form onSubmit={handleSalvarTudoEmLote} className="space-y-6">
          {/* Import/Export + Raio */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="border border-emerald-500/30 bg-emerald-500/5 backdrop-blur flex items-center">
              <CardContent className="p-6 w-full flex flex-col md:flex-row items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold font-mono text-white flex items-center gap-2"><Upload className="w-4 h-4 text-emerald-400" /> Importação / Exportação</h3>
                  <p className="text-xs text-zinc-400 font-mono mt-1">Gerencie a infraestrutura com total autonomia.</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <label className={`px-4 py-3 rounded-xl text-xs font-mono font-bold uppercase transition-all flex items-center justify-center gap-2 cursor-pointer ${importandoKmz ? 'bg-zinc-800 text-zinc-400' : 'bg-emerald-500 hover:bg-emerald-400 text-black'}`}>
                    {importandoKmz ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    {mensagemImportacao}
                    <input type="file" accept=".kmz,.kml" onChange={handleSelecionarArquivoInput} disabled={importandoKmz} className="hidden" />
                  </label>
                  <button type="button" onClick={exportarParaKml} className="px-4 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-emerald-400 border border-emerald-500/40 text-xs font-mono font-bold uppercase transition-all flex items-center gap-2 cursor-pointer">
                    <Download className="w-4 h-4" /> Exportar KML
                  </button>
                </div>
              </CardContent>
            </Card>
            <Card className="border border-zinc-800 bg-zinc-900/50 backdrop-blur flex items-center">
              <CardContent className="p-6 w-full flex flex-col md:flex-row items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold font-mono text-white flex items-center gap-2"><SlidersHorizontal className="w-4 h-4 text-emerald-400" /> Raio em Massa</h3>
                  <p className="text-xs text-zinc-400 font-mono mt-1">Metros para todas as caixas.</p>
                </div>
                <div className="flex items-center gap-2">
                  <input type="number" value={raioMassa} onChange={(e) => setRaioMassa(Number(e.target.value))} className="w-20 bg-black/50 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500 text-center" />
                  <button type="button" onClick={handleAplicarRaioEmMassa} className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-emerald-400 text-xs font-mono font-bold uppercase cursor-pointer border border-zinc-700">Aplicar</button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Lista CTO (5 primeiras) */}
          <Card className="border border-zinc-900 bg-zinc-900/40 backdrop-blur">
            <CardHeader className="border-b border-zinc-900/85 pb-4 flex flex-row items-center justify-between">
              <CardTitle className="text-xs uppercase font-mono tracking-wide text-zinc-400 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-400" /> Caixas Cadastradas ({nomeSedeDinamico})
              </CardTitle>
              <span className="text-[10px] font-mono text-zinc-500">Exibindo as 5 primeiras adições</span>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              {carregandoBanco ? (
                <div className="p-12 text-center text-emerald-400 font-mono text-xs flex items-center justify-center gap-2"><Loader2 className="w-5 h-5 animate-spin" /> Buscando caixas no cache local...</div>
              ) : (!listaCtos || listaCtos.length === 0) ? (
                <div className="p-12 text-center border border-dashed border-zinc-800 rounded-xl text-zinc-500 text-xs font-mono">Nenhuma caixa CTO cadastrada. Importe um arquivo KML/KMZ ou adicione manualmente.</div>
              ) : (
                <div className="space-y-3">
                  {listaCtos.slice(0, 5).map((cto) => (
                    <div key={cto.id} className={`p-4 bg-black/40 border rounded-xl grid grid-cols-1 md:grid-cols-12 gap-3 items-end transition-all ${cto.id.startsWith('temp-') ? 'border-emerald-500/50' : 'border-zinc-900'}`}>
                      <div className="md:col-span-3 space-y-1">
                        <label className="text-[10px] font-mono uppercase text-zinc-500">Identificação</label>
                        <input type="text" value={cto.identificacao} onChange={(e) => handleAtualizarCtoLocal(cto.id, 'identificacao', e.target.value)} className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                      </div>
                      <div className="md:col-span-3 space-y-1">
                        <label className="text-[10px] font-mono uppercase text-emerald-400 font-bold">Empresa / Provedor</label>
                        <input type="text" value={cto.endereco || ''} onChange={(e) => handleAtualizarCtoLocal(cto.id, 'endereco', e.target.value)} className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                      </div>
                      <div className="md:col-span-2 space-y-1">
                        <label className="text-[10px] font-mono uppercase text-zinc-500">Raio (Metros)</label>
                        <input type="number" value={cto.raio || 300} onChange={(e) => handleAtualizarCtoLocal(cto.id, 'raio', Number(e.target.value))} className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                      </div>
                      <div className="md:col-span-2 space-y-1">
                        <label className="text-[10px] font-mono uppercase text-emerald-400 font-bold">GPS</label>
                        <button type="button" onClick={() => abrirModalMapa(cto)} className="w-full py-2 px-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 text-xs font-mono font-bold uppercase transition-all flex items-center justify-center gap-1.5 cursor-pointer">
                          <MapPin className="w-3.5 h-3.5" /> {cto.lat && cto.lon ? "Alterar PIN" : "Posicionar PIN"}
                        </button>
                      </div>
                      <div className="md:col-span-1 flex items-center gap-1 justify-end">
                        <button type="button" onClick={() => abrirDetalheCto(cto)} className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-400 hover:bg-blue-500/20 transition-all cursor-pointer" title="Ver portas">
                          <Eye className="w-4 h-4" />
                        </button>
                        <button type="button" onClick={() => abrirModalDeletarCto(cto.id)} className="p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 transition-all cursor-pointer" title="Remover">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {listaCtos.length > 5 && (
                    <div className="flex justify-center pt-2">
                      <button type="button" onClick={() => { tocarEfeitoSonoro('clique'); setModalListaAberto(true); }} className="px-6 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-mono uppercase font-bold transition-all flex items-center gap-2 cursor-pointer border border-zinc-700">
                        <List className="w-4 h-4" /> Ver Todas as {listaCtos.length} Caixas
                      </button>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* MAPA GERAL com cores por ocupação */}
          <Card className="border border-zinc-900 bg-zinc-900/40 backdrop-blur">
            <CardHeader className="border-b border-zinc-900/85 pb-4 flex flex-col gap-3">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <CardTitle className="text-xs uppercase font-mono tracking-wide text-zinc-400 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-emerald-400" /> Mapa de Cobertura - Satélite HD ({nomeSedeDinamico})
                </CardTitle>
                <div className="flex items-center gap-2 flex-wrap">
                  <button type="button" onClick={() => { tocarEfeitoSonoro('clique'); setFiltroMapaAberto(!filtroMapaAberto); }}
                    className={`px-3 py-1 rounded-lg text-[10px] font-mono uppercase font-bold flex items-center gap-1 cursor-pointer border transition-colors ${filtroMapaAberto || filtroMapaEmpresa !== 'todas' || filtroMapaOcupacao !== 'todas' ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400' : 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-400'}`}>
                    <Filter className="w-3 h-3" /> Filtros {(filtroMapaEmpresa !== 'todas' || filtroMapaOcupacao !== 'todas') && <span className="bg-emerald-500 text-black rounded-full w-4 h-4 flex items-center justify-center text-[8px]">{(filtroMapaEmpresa !== 'todas' ? 1 : 0) + (filtroMapaOcupacao !== 'todas' ? 1 : 0)}</span>}
                  </button>
                  <button type="button" onClick={() => { tocarEfeitoSonoro('clique'); setModalBuscaCaixaAberto(true); }}
                    className="px-3 py-1 bg-zinc-800 hover:bg-zinc-700 text-emerald-400 rounded-lg text-[10px] font-mono uppercase font-bold flex items-center gap-1 cursor-pointer border border-zinc-700 transition-colors">
                    <Crosshair className="w-3 h-3" /> Centralizar
                  </button>
                  <div className="flex items-center gap-1 text-[9px] font-mono text-zinc-600">
                    <span className="inline-block w-2 h-2 rounded-sm bg-emerald-500"></span>Livre
                    <span className="inline-block w-2 h-2 rounded-sm bg-yellow-500 ml-1"></span>50%
                    <span className="inline-block w-2 h-2 rounded-sm bg-orange-500 ml-1"></span>75%
                    <span className="inline-block w-2 h-2 rounded-sm bg-red-500 ml-1"></span>Lotada
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500 bg-black/40 px-2 py-1 rounded-lg border border-zinc-800">Zoom: {zoomAtual}</span>
                </div>
              </div>
              {filtroMapaAberto && (
                <div className="flex flex-col md:flex-row gap-3 items-start md:items-center bg-black/40 border border-zinc-800 rounded-xl p-3">
                  <div className="space-y-1 flex-1 min-w-[160px]">
                    <label className="text-[10px] font-mono uppercase text-zinc-500">Empresa</label>
                    <select value={filtroMapaEmpresa} onChange={(e) => setFiltroMapaEmpresa(e.target.value)} className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500 cursor-pointer">
                      <option value="todas">Todas</option>
                      {empresasUnicas.map(emp => (
                        <option key={emp} value={emp}>{emp}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1 flex-1 min-w-[160px]">
                    <label className="text-[10px] font-mono uppercase text-zinc-500">Ocupação</label>
                    <select value={filtroMapaOcupacao} onChange={(e) => setFiltroMapaOcupacao(e.target.value)} className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500 cursor-pointer">
                      <option value="todas">Todas</option>
                      <option value="livre">Livre (0%)</option>
                      <option value="parcial">Parcial (1-74%)</option>
                      <option value="alta">Alta (75-99%)</option>
                      <option value="lotada">Lotada (100%)</option>
                      <option value="sem_splitter">Sem Splitter</option>
                    </select>
                  </div>
                  <div className="flex items-end gap-2 pt-4">
                    <span className="text-[10px] font-mono text-zinc-500">{ctosFiltradasMapa.length}/{listaCtos.length} caixas</span>
                    {(filtroMapaEmpresa !== 'todas' || filtroMapaOcupacao !== 'todas') && (
                      <button type="button" onClick={() => { setFiltroMapaEmpresa('todas'); setFiltroMapaOcupacao('todas'); }} className="text-[10px] font-mono text-red-400 hover:text-red-300 cursor-pointer flex items-center gap-1">
                        <X className="w-3 h-3" /> Limpar
                      </button>
                    )}
                  </div>
                </div>
              )}
            </CardHeader>
            <CardContent className="p-5">
              <div className="relative w-full h-[480px] bg-[#09090b] border border-emerald-500/30 rounded-2xl overflow-hidden shadow-[0_0_20px_rgba(16,185,129,0.1)] z-0">
                {!RL || !L || carregandoBanco ? (
                  <div className="w-full h-full flex flex-col items-center justify-center text-emerald-500/70 font-mono text-xs gap-3"><Loader2 className="w-6 h-6 animate-spin" /> Carregando mapa...</div>
                ) : (
                  <RL.MapContainer center={centroGeral} zoom={18} maxZoom={21} minZoom={3} maxBounds={[[-35.0, -75.0], [6.0, -32.0]]} maxBoundsViscosity={1.0} ref={mapGeralRef} style={{ width: '100%', height: '100%', background: '#09090b' }}>
                    <CentralizadorCaixaProxima alvoInicial={alvoInicial} alvoGps={alvoGps} />
                    <ZoomHandler setZoomAtual={setZoomAtual} />
                    <ViewportHandler setBounds={setMapBounds} />
                    <RL.TileLayer url="https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}" maxZoom={21} maxNativeZoom={20} />
                    {zoomAtual < 15 && (<RL.TileLayer url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}{r}.png" maxZoom={20} subdomains="abcd" opacity={0.85} />)}
                    {mascaraMundoGeoJson && (<RL.GeoJSON key="mascara-brasil-cto-geral" data={mascaraMundoGeoJson} style={{ color: '#ef4444', weight: 2, opacity: 0.8, dashArray: '5, 10', fillColor: '#09090b', fillOpacity: 0.95, fillRule: 'evenodd' }} />)}

                    {ctosAgrupadasParaExibir.map((item: any) => {
                      if (item.tipo === 'cluster') {
                        const iconeCluster = criarIconeCluster(item.quantidade);
                        if (!iconeCluster) return null;
                        return (
                          <RL.Marker key={item.id} position={[item.lat, item.lon]} icon={iconeCluster}>
                            <RL.Popup><div className="font-mono text-xs text-zinc-900 p-1"><strong className="text-emerald-700 block font-black text-sm uppercase">Região com {item.quantidade} Caixas</strong><span className="font-sans text-zinc-700 block">Aproxime o zoom para ver detalhes.</span></div></RL.Popup>
                          </RL.Marker>
                        );
                      } else {
                        if (item.lat !== undefined && item.lon !== undefined) {
                          const ocup = ocupacaoMap[item.id];
                          const cor = ocup ? corPorOcupacao(ocup.ocupadas, ocup.total) : '#10b981';
                          const icone = criarIconeCto(cor);
                          if (!icone) return null;
                          return (
                            <RL.Marker key={item.id} position={[item.lat, item.lon]} icon={icone}>
                              <RL.Popup>
                                <div className="font-mono text-xs text-zinc-900 p-1 space-y-1">
                                  <strong className="text-emerald-700 block font-black text-sm uppercase">{item.identificacao}</strong>
                                  <span className="text-emerald-600 block font-bold">Empresa: {item.endereco || "Não definida"}</span>
                                  {ocup && <span className="text-zinc-600 block font-bold">Portas: {labelOcupacao(ocup.ocupadas, ocup.total)}</span>}
                                  <div className="text-[10px] text-zinc-500 font-bold uppercase">Raio: {item.raio || 300}m</div>
                                  <button onClick={() => abrirDetalheCto(item)} style={{ marginTop: '6px', width: '100%', padding: '5px 10px', backgroundColor: '#10b981', color: '#000', border: 'none', borderRadius: '8px', fontFamily: 'monospace', fontSize: '11px', fontWeight: 'bold', textTransform: 'uppercase', cursor: 'pointer' }}>Editar</button>
                                </div>
                              </RL.Popup>
                            </RL.Marker>
                          );
                        }
                      }
                      return null;
                    })}
                  </RL.MapContainer>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <button type="submit" disabled={!temAlteracoes || salvando}
              className={`px-6 py-3 rounded-xl transition-all font-mono flex items-center gap-2 text-xs font-bold uppercase ${temAlteracoes ? 'bg-emerald-500 hover:bg-emerald-400 text-black cursor-pointer' : 'bg-zinc-800 text-zinc-500 cursor-not-allowed border border-zinc-700'}`}>
              {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {salvando ? 'Sincronizando...' : temAlteracoes ? 'Salvar Alterações em Lote' : 'Tudo Salvo'}
            </button>
          </div>
        </form>
      )}

      {/* ============================================================ */}
      {/* ABA: OLTs */}
      {/* ============================================================ */}
      {abaAtiva === 'olts' && (
        <div className="space-y-6">
          <Card className="border border-zinc-900 bg-zinc-900/40">
            <CardHeader className="border-b border-zinc-900/85 pb-4">
              <CardTitle className="text-xs uppercase font-mono tracking-wide text-zinc-400 flex items-center gap-2">
                <Server className="w-4 h-4 text-emerald-400" /> {editandoOltId ? 'Editar OLT' : 'Cadastrar Nova OLT'}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-zinc-500">Nome *</label>
                  <input type="text" value={formOlt.nome} onChange={e => setFormOlt({ ...formOlt, nome: e.target.value })} placeholder="Ex: OLT-01 Central" className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-zinc-500">Marca</label>
                  <input type="text" value={formOlt.marca} onChange={e => setFormOlt({ ...formOlt, marca: e.target.value })} placeholder="Ex: Huawei, ZTE" className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-zinc-500">Modelo</label>
                  <input type="text" value={formOlt.modelo} onChange={e => setFormOlt({ ...formOlt, modelo: e.target.value })} placeholder="Ex: MA5608T" className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-zinc-500">IP Gerência</label>
                  <input type="text" value={formOlt.ip_gerencia} onChange={e => setFormOlt({ ...formOlt, ip_gerencia: e.target.value })} placeholder="Ex: 10.0.0.1" className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-zinc-500">Localização</label>
                  <input type="text" value={formOlt.localizacao} onChange={e => setFormOlt({ ...formOlt, localizacao: e.target.value })} placeholder="Ex: POP Central" className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-zinc-500">Total de PONs</label>
                  <input type="number" value={formOlt.total_pons} onChange={e => setFormOlt({ ...formOlt, total_pons: Number(e.target.value) })} className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-4">
                {editandoOltId && (
                  <button type="button" onClick={() => { setEditandoOltId(null); setFormOlt({ nome: '', marca: '', modelo: '', ip_gerencia: '', localizacao: '', total_pons: 8 }); }} className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-mono uppercase font-bold cursor-pointer">Cancelar</button>
                )}
                <button type="button" onClick={handleSalvarOlt} disabled={salvandoOlt || !formOlt.nome.trim()} className="px-5 py-2 rounded-xl bg-emerald-500 text-black hover:bg-emerald-400 text-xs font-mono uppercase font-bold cursor-pointer flex items-center gap-2 disabled:opacity-50">
                  {salvandoOlt ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} {editandoOltId ? 'Atualizar' : 'Cadastrar'}
                </button>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-zinc-900 bg-zinc-900/40">
            <CardHeader className="border-b border-zinc-900/85 pb-4">
              <CardTitle className="text-xs uppercase font-mono tracking-wide text-zinc-400 flex items-center gap-2">
                <Server className="w-4 h-4 text-emerald-400" /> OLTs Cadastradas ({listaOlts.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-3">
              {carregandoRede ? (
                <div className="p-8 text-center text-emerald-400 font-mono text-xs flex items-center justify-center gap-2"><Loader2 className="w-5 h-5 animate-spin" /> Carregando...</div>
              ) : listaOlts.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-zinc-800 rounded-xl text-zinc-500 text-xs font-mono">Nenhuma OLT cadastrada.</div>
              ) : (
                listaOlts.map(olt => (
                  <div key={olt.id} className="p-4 bg-black/40 border border-zinc-900 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-2">
                      <div><span className="text-[10px] font-mono text-zinc-500 uppercase block">Nome</span><span className="text-xs text-white font-mono font-bold">{olt.nome}</span></div>
                      <div><span className="text-[10px] font-mono text-zinc-500 uppercase block">Marca/Modelo</span><span className="text-xs text-white font-mono">{[olt.marca, olt.modelo].filter(Boolean).join(' ') || '-'}</span></div>
                      <div><span className="text-[10px] font-mono text-zinc-500 uppercase block">IP</span><span className="text-xs text-emerald-400 font-mono">{olt.ip_gerencia || '-'}</span></div>
                      <div><span className="text-[10px] font-mono text-zinc-500 uppercase block">PONs</span><span className="text-xs text-white font-mono">{olt.total_pons || '-'}</span></div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => { setEditandoOltId(olt.id); setFormOlt({ nome: olt.nome, marca: olt.marca || '', modelo: olt.modelo || '', ip_gerencia: olt.ip_gerencia || '', localizacao: olt.localizacao || '', total_pons: olt.total_pons || 8 }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                        className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-400 hover:bg-blue-500/20 cursor-pointer"><Eye className="w-4 h-4" /></button>
                      <button type="button" onClick={() => handleDeletarOlt(olt.id)}
                        className="p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ============================================================ */}
      {/* ABA: PROJETOS */}
      {/* ============================================================ */}
      {abaAtiva === 'projetos' && (
        <div className="space-y-6">
          <Card className="border border-zinc-900 bg-zinc-900/40">
            <CardHeader className="border-b border-zinc-900/85 pb-4">
              <CardTitle className="text-xs uppercase font-mono tracking-wide text-zinc-400 flex items-center gap-2">
                <FolderKanban className="w-4 h-4 text-emerald-400" /> {editandoProjetoId ? 'Editar Projeto' : 'Novo Projeto de Rede'}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-zinc-500">Nome *</label>
                  <input type="text" value={formProjeto.nome} onChange={e => setFormProjeto({ ...formProjeto, nome: e.target.value })} placeholder="Ex: Expansão Setor Norte" className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-zinc-500">Descrição</label>
                  <input type="text" value={formProjeto.descricao} onChange={e => setFormProjeto({ ...formProjeto, descricao: e.target.value })} placeholder="Detalhes do projeto" className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-zinc-500">Responsável</label>
                  <input type="text" value={formProjeto.responsavel} onChange={e => setFormProjeto({ ...formProjeto, responsavel: e.target.value })} placeholder="Nome do responsável" className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-zinc-500">Cor do Projeto</label>
                  <input type="color" value={formProjeto.cor} onChange={e => setFormProjeto({ ...formProjeto, cor: e.target.value })} className="w-full h-9 bg-black/50 border border-zinc-800 rounded-lg cursor-pointer" />
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-4">
                {editandoProjetoId && (
                  <button type="button" onClick={() => { setEditandoProjetoId(null); setFormProjeto({ nome: '', descricao: '', cor: '#10b981', responsavel: '' }); }} className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-mono uppercase font-bold cursor-pointer">Cancelar</button>
                )}
                <button type="button" onClick={handleSalvarProjeto} disabled={salvandoProjeto || !formProjeto.nome.trim()} className="px-5 py-2 rounded-xl bg-emerald-500 text-black hover:bg-emerald-400 text-xs font-mono uppercase font-bold cursor-pointer flex items-center gap-2 disabled:opacity-50">
                  {salvandoProjeto ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} {editandoProjetoId ? 'Atualizar' : 'Criar Projeto'}
                </button>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-zinc-900 bg-zinc-900/40">
            <CardHeader className="border-b border-zinc-900/85 pb-4">
              <CardTitle className="text-xs uppercase font-mono tracking-wide text-zinc-400 flex items-center gap-2">
                <FolderKanban className="w-4 h-4 text-emerald-400" /> Projetos de Rede ({listaProjetos.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-3">
              {carregandoRede ? (
                <div className="p-8 text-center text-emerald-400 font-mono text-xs flex items-center justify-center gap-2"><Loader2 className="w-5 h-5 animate-spin" /> Carregando...</div>
              ) : listaProjetos.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-zinc-800 rounded-xl text-zinc-500 text-xs font-mono">Nenhum projeto cadastrado.</div>
              ) : (
                listaProjetos.map(proj => {
                  const ctosNoProjeto = listaCtos.filter(c => c.projeto_id === proj.id).length;
                  const cabosNoProjeto = listaCabos.filter(c => c.projeto_id === proj.id).length;
                  return (
                    <div key={proj.id} className="p-4 bg-black/40 border border-zinc-900 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 flex-1">
                        <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: proj.cor || '#10b981' }}></div>
                        <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-2">
                          <div><span className="text-[10px] font-mono text-zinc-500 uppercase block">Projeto</span><span className="text-xs text-white font-mono font-bold">{proj.nome}</span></div>
                          <div><span className="text-[10px] font-mono text-zinc-500 uppercase block">Responsável</span><span className="text-xs text-white font-mono">{proj.responsavel || '-'}</span></div>
                          <div><span className="text-[10px] font-mono text-zinc-500 uppercase block">CTOs</span><span className="text-xs text-emerald-400 font-mono font-bold">{ctosNoProjeto}</span></div>
                          <div><span className="text-[10px] font-mono text-zinc-500 uppercase block">Cabos</span><span className="text-xs text-emerald-400 font-mono font-bold">{cabosNoProjeto}</span></div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => { setEditandoProjetoId(proj.id); setFormProjeto({ nome: proj.nome, descricao: proj.descricao || '', cor: proj.cor || '#10b981', responsavel: proj.responsavel || '' }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                          className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-400 hover:bg-blue-500/20 cursor-pointer"><Eye className="w-4 h-4" /></button>
                        <button type="button" onClick={() => handleDeletarProjeto(proj.id)}
                          className="p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ============================================================ */}
      {/* ABA: HIERARQUIA */}
      {/* ============================================================ */}
      {abaAtiva === 'hierarquia' && (
        <Card className="border border-zinc-900 bg-zinc-900/40">
          <CardHeader className="border-b border-zinc-900/85 pb-4">
            <CardTitle className="text-xs uppercase font-mono tracking-wide text-zinc-400 flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-emerald-400" /> Hierarquia da Rede FTTH
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-4">
            {carregandoRede ? (
              <div className="p-8 text-center text-emerald-400 font-mono text-xs flex items-center justify-center gap-2"><Loader2 className="w-5 h-5 animate-spin" /> Carregando hierarquia...</div>
            ) : (
              <>
                {/* OLTs e suas CTOs */}
                {listaOlts.map(olt => {
                  const ctosVinculadas = listaCtos.filter(c => c.olt_id === olt.id);
                  const expandida = oltsExpandidas.includes(olt.id);
                  return (
                    <div key={olt.id} className="border border-zinc-800 rounded-xl overflow-hidden">
                      <button type="button" onClick={() => { tocarEfeitoSonoro('clique'); setOltsExpandidas(prev => prev.includes(olt.id) ? prev.filter(x => x !== olt.id) : [...prev, olt.id]); }}
                        className="w-full p-4 bg-zinc-900/80 flex items-center justify-between cursor-pointer hover:bg-zinc-800/80 transition-colors">
                        <div className="flex items-center gap-3">
                          <Server className="w-5 h-5 text-emerald-400" />
                          <div className="text-left">
                            <span className="text-sm text-white font-mono font-bold block">{olt.nome}</span>
                            <span className="text-[10px] text-zinc-500 font-mono">{[olt.marca, olt.modelo].filter(Boolean).join(' ')} • {olt.ip_gerencia || 'Sem IP'} • {ctosVinculadas.length} CTOs</span>
                          </div>
                        </div>
                        {expandida ? <ChevronDown className="w-4 h-4 text-zinc-500" /> : <ChevronRight className="w-4 h-4 text-zinc-500" />}
                      </button>
                      {expandida && (
                        <div className="p-3 space-y-2 bg-black/30">
                          {ctosVinculadas.length === 0 ? (
                            <div className="text-[10px] font-mono text-zinc-600 p-3 text-center">Nenhuma CTO vinculada a esta OLT</div>
                          ) : (
                            ctosVinculadas.map(cto => {
                              const ocup = ocupacaoMap[cto.id];
                              return (
                                <div key={cto.id} className="p-3 bg-zinc-900/50 border border-zinc-800 rounded-lg flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: ocup ? corPorOcupacao(ocup.ocupadas, ocup.total) : '#10b981' }}></div>
                                    <span className="text-xs text-white font-mono font-bold">{cto.identificacao}</span>
                                    {ocup && <span className="text-[10px] text-zinc-500 font-mono">{labelOcupacao(ocup.ocupadas, ocup.total)}</span>}
                                  </div>
                                  <button type="button" onClick={() => abrirDetalheCto(cto)} className="text-[10px] font-mono text-blue-400 hover:text-blue-300 cursor-pointer">Ver portas →</button>
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* CTOs órfãs (sem OLT vinculada) */}
                {(() => {
                  const ctosOrfas = listaCtos.filter(c => !c.olt_id);
                  if (ctosOrfas.length === 0) return null;
                  return (
                    <div className="border border-zinc-800 rounded-xl overflow-hidden mt-4">
                      <div className="p-4 bg-yellow-500/5 border-b border-yellow-500/20">
                        <span className="text-sm text-yellow-400 font-mono font-bold flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4" /> CTOs sem OLT ({ctosOrfas.length})
                        </span>
                      </div>
                      <div className="p-3 space-y-2 bg-black/30">
                        {ctosOrfas.slice(0, 20).map(cto => {
                          const ocup = ocupacaoMap[cto.id];
                          return (
                            <div key={cto.id} className="p-3 bg-zinc-900/50 border border-zinc-800 rounded-lg flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: ocup ? corPorOcupacao(ocup.ocupadas, ocup.total) : '#6b7280' }}></div>
                                <span className="text-xs text-white font-mono font-bold">{cto.identificacao}</span>
                                {ocup && <span className="text-[10px] text-zinc-500 font-mono">{labelOcupacao(ocup.ocupadas, ocup.total)}</span>}
                              </div>
                              <button type="button" onClick={() => abrirDetalheCto(cto)} className="text-[10px] font-mono text-blue-400 hover:text-blue-300 cursor-pointer">Ver portas →</button>
                            </div>
                          );
                        })}
                        {ctosOrfas.length > 20 && <div className="text-[10px] font-mono text-zinc-600 text-center p-2">...e mais {ctosOrfas.length - 20} CTOs</div>}
                      </div>
                    </div>
                  );
                })()}

                {listaOlts.length === 0 && listaCtos.length === 0 && (
                  <div className="p-12 text-center border border-dashed border-zinc-800 rounded-xl text-zinc-500 text-xs font-mono">Cadastre OLTs e CTOs para visualizar a hierarquia da rede.</div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* ============================================================ */}
      {/* MODAIS */}
      {/* ============================================================ */}

      {/* Modal deletar CTO */}
      {modalDeletarAberto && (
        <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-zinc-900 border border-red-500/30 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl flex flex-col p-6 space-y-4">
            <div className="flex items-center gap-3 text-red-400 font-mono text-sm font-bold uppercase">
              <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/20"><AlertTriangle className="w-5 h-5 text-red-500" /></div>
              <span>Apagar Caixa CTO?</span>
            </div>
            <p className="text-xs text-zinc-300 font-mono leading-relaxed">Esta ação removerá o ponto de atendimento da infraestrutura.</p>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => { tocarEfeitoSonoro('pop'); setModalDeletarAberto(false); setIdParaDeletar(null); }} className="px-4 py-2.5 rounded-xl bg-zinc-800 text-zinc-300 hover:bg-zinc-700 text-xs font-mono uppercase font-bold cursor-pointer">Cancelar</button>
              <button type="button" onClick={handleConfirmarDeletarCto} disabled={deletandoAcao} className="px-5 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-mono uppercase font-bold cursor-pointer flex items-center gap-2">
                {deletandoAcao ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />} {deletandoAcao ? 'Apagando...' : 'Apagar CTO'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal empresa */}
      {modalEmpresaAberto && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-emerald-500/40 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col p-6 space-y-4">
            <div className="flex items-center gap-2 text-emerald-400 font-mono text-sm font-bold uppercase"><Building2 className="w-5 h-5" /> Empresa Responsável pelo Mapa</div>
            <p className="text-xs text-zinc-400 font-mono">Informe o nome da empresa antes de iniciar a importação:</p>
            <input type="text" value={nomeEmpresaTemp} onChange={(e) => setNomeEmpresaTemp(e.target.value)} placeholder="Ex: V5 Telecom" className="w-full bg-black/60 border border-zinc-700 rounded-xl px-4 py-3 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" autoFocus />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => { tocarEfeitoSonoro('pop'); setModalEmpresaAberto(false); setArquivoPendente(null); }} className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 hover:bg-zinc-700 text-xs font-mono uppercase font-bold cursor-pointer">Cancelar</button>
              <button type="button" onClick={handleConfirmarImportacaoComEmpresa} className="px-5 py-2 rounded-xl bg-emerald-500 text-black hover:bg-emerald-400 text-xs font-mono uppercase font-bold cursor-pointer">Confirmar e Importar</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal busca caixa */}
      {modalBuscaCaixaAberto && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-zinc-900 border border-emerald-500/40 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col p-6 space-y-4">
            <div className="flex items-center justify-between text-emerald-400 font-mono text-sm font-bold uppercase">
              <span className="flex items-center gap-2"><Crosshair className="w-5 h-5" /> Localizar CTO no Mapa</span>
              <button type="button" onClick={() => { tocarEfeitoSonoro('pop'); setModalBuscaCaixaAberto(false); setErroBuscaCaixa(''); }} className="text-zinc-400 hover:text-white"><X size={18} /></button>
            </div>
            <form onSubmit={handleLocalizarCaixaPorNome} className="space-y-3">
              <input type="text" value={nomeBuscaCaixa} onChange={(e) => { setNomeBuscaCaixa(e.target.value); setErroBuscaCaixa(''); }} placeholder="Ex: CTO-01" className="w-full bg-black/60 border border-zinc-700 rounded-xl px-4 py-3 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" autoFocus />
              {erroBuscaCaixa && <div className="text-[11px] font-mono text-red-400 font-bold">{erroBuscaCaixa}</div>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => { tocarEfeitoSonoro('pop'); setModalBuscaCaixaAberto(false); setErroBuscaCaixa(''); }} className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 hover:bg-zinc-700 text-xs font-mono uppercase font-bold cursor-pointer">Cancelar</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-500 text-black hover:bg-emerald-400 text-xs font-mono uppercase font-bold cursor-pointer">Localizar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal lista completa */}
      {modalListaAberto && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 md:p-8 animate-fadeIn">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-6xl max-h-[90vh] flex flex-col shadow-2xl">
            <div className="p-5 border-b border-zinc-800 flex justify-between items-center bg-black/60 rounded-t-2xl">
              <div>
                <h3 className="text-sm uppercase font-mono tracking-wider text-white font-bold flex items-center gap-2"><List className="w-4 h-4 text-emerald-400" /> Lista Completa ({listaCtos.length})</h3>
                <p className="text-zinc-500 text-xs font-mono mt-1">Selecione caixas para editar ou apagar em massa.</p>
              </div>
              <button type="button" onClick={() => { tocarEfeitoSonoro('pop'); setModalListaAberto(false); }} className="text-zinc-400 hover:text-white p-2 rounded-xl hover:bg-zinc-800 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 border-b border-zinc-800 bg-[#0a0a0a] flex flex-col gap-3">
              <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
                <div className="flex items-center gap-3 bg-black border border-zinc-800 rounded-xl p-3 flex-1 focus-within:border-emerald-500 w-full">
                  <Search className="w-4 h-4 text-zinc-500 ml-1" />
                  <input type="text" value={buscaLista} onChange={(e) => setBuscaLista(e.target.value)} placeholder="Pesquisar caixa por nome ou empresa..." className="w-full bg-transparent text-xs text-white font-mono focus:outline-none" />
                </div>
                <select value={filtroEmpresa} onChange={(e) => { setFiltroEmpresa(e.target.value); setIdsSelecionados([]); }} className="bg-black border border-zinc-800 rounded-xl px-4 py-3 text-xs text-white font-mono focus:outline-none focus:border-emerald-500 cursor-pointer w-full md:w-auto min-w-[180px]">
                  <option value="todas">Todas as Empresas</option>
                  {empresasUnicas.map(emp => (
                    <option key={emp} value={emp}>{emp}</option>
                  ))}
                </select>
                <button type="button" onClick={toggleSelecionarTodas} className="px-4 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-mono font-bold uppercase flex items-center gap-2 cursor-pointer border border-zinc-700 shrink-0 w-full md:w-auto justify-center">
                  {idsSelecionados.length === ctosFiltradas.length && ctosFiltradas.length > 0 ? <><CheckSquare className="w-4 h-4 text-emerald-400" /> Desmarcar</> : <><Square className="w-4 h-4 text-emerald-400" /> Selecionar ({ctosFiltradas.length})</>}
                </button>
              </div>
              {filtroEmpresa !== 'todas' && (
                <div className="flex items-center gap-2 text-[10px] font-mono text-emerald-400 uppercase">
                  <Filter className="w-3 h-3" /> Filtrando por: <span className="text-white font-bold">{filtroEmpresa}</span> — {ctosFiltradas.length} caixas
                  <button type="button" onClick={() => { setFiltroEmpresa('todas'); setIdsSelecionados([]); }} className="ml-2 text-zinc-400 hover:text-white cursor-pointer"><X className="w-3 h-3" /></button>
                </div>
              )}
            </div>
            {idsSelecionados.length > 0 && (
              <div className="bg-emerald-500/10 border-y border-emerald-500/30 p-3 px-5 flex flex-col md:flex-row items-center justify-between gap-3">
                <span className="text-xs font-mono text-emerald-400 font-bold uppercase">{idsSelecionados.length} selecionadas</span>
                <div className="flex items-center gap-2 flex-wrap w-full md:w-auto justify-end">
                  <input type="text" value={novoNomeEmpresaMassa} onChange={(e) => setNovoNomeEmpresaMassa(e.target.value)} placeholder="Novo nome empresa..." className="bg-black/70 border border-emerald-500/40 rounded-lg px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500 w-[140px]" />
                  <button type="button" onClick={aplicarEmpresaEmMassa} className="px-3.5 py-1.5 bg-emerald-500 text-black hover:bg-emerald-400 rounded-lg text-xs font-mono font-bold uppercase cursor-pointer">Empresa</button>
                  <div className="w-px h-6 bg-zinc-700" />
                  <input type="number" value={raioMassaSelecionadas} onChange={(e) => setRaioMassaSelecionadas(Number(e.target.value))} className="bg-black/70 border border-blue-500/40 rounded-lg px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-blue-500 w-[80px]" />
                  <button type="button" onClick={aplicarRaioEmMassa} className="px-3.5 py-1.5 bg-blue-500 text-white hover:bg-blue-400 rounded-lg text-xs font-mono font-bold uppercase cursor-pointer">Raio</button>
                  <div className="w-px h-6 bg-zinc-700" />
                  <button type="button" onClick={apagarSelecionadasEmMassa} className="px-3.5 py-1.5 bg-red-500/20 border border-red-500/40 text-red-400 hover:bg-red-500/30 rounded-lg text-xs font-mono font-bold uppercase cursor-pointer flex items-center gap-1.5"><Trash2 className="w-3.5 h-3.5" /> Apagar</button>
                </div>
              </div>
            )}
            <div className="p-5 overflow-y-auto flex-1 space-y-3 bg-[#0a0a0a]">
              {ctosFiltradas.length === 0 ? (
                <div className="text-center py-10 text-zinc-500 font-mono text-xs">Nenhuma caixa encontrada.</div>
              ) : (
                ctosFiltradas.slice(0, 100).map((cto) => {
                  const selecionada = idsSelecionados.includes(cto.id);
                  return (
                    <div key={cto.id} className={`p-4 bg-black/40 border rounded-xl grid grid-cols-1 md:grid-cols-12 gap-3 items-end transition-all ${selecionada ? 'border-emerald-500 bg-emerald-500/5' : 'border-zinc-900'}`}>
                      <div className="md:col-span-1 flex items-center h-full pb-2">
                        <button type="button" onClick={() => toggleSelecionarCaixa(cto.id)} className="text-emerald-400 hover:text-emerald-300 cursor-pointer p-1">
                          {selecionada ? <CheckSquare className="w-5 h-5 text-emerald-400" /> : <Square className="w-5 h-5 text-zinc-600" />}
                        </button>
                      </div>
                      <div className="md:col-span-3 space-y-1">
                        <label className="text-[10px] font-mono uppercase text-zinc-500">Identificação</label>
                        <input type="text" value={cto.identificacao} onChange={(e) => handleAtualizarCtoLocal(cto.id, 'identificacao', e.target.value)} className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                      </div>
                      <div className="md:col-span-3 space-y-1">
                        <label className="text-[10px] font-mono uppercase text-emerald-400 font-bold">Empresa</label>
                        <input type="text" value={cto.endereco || ''} onChange={(e) => handleAtualizarCtoLocal(cto.id, 'endereco', e.target.value)} className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                      </div>
                      <div className="md:col-span-2 space-y-1">
                        <label className="text-[10px] font-mono uppercase text-zinc-500">Raio</label>
                        <input type="number" value={cto.raio || 300} onChange={(e) => handleAtualizarCtoLocal(cto.id, 'raio', Number(e.target.value))} className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                      </div>
                      <div className="md:col-span-2 space-y-1">
                        <label className="text-[10px] font-mono uppercase text-emerald-400 font-bold">GPS</label>
                        <button type="button" onClick={() => abrirModalMapa(cto)} className="w-full py-2 px-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 text-[11px] font-mono font-bold uppercase flex items-center justify-center gap-1 cursor-pointer">
                          <MapPin className="w-3 h-3" /> PIN
                        </button>
                      </div>
                      <div className="md:col-span-1 flex justify-end">
                        <button type="button" onClick={() => abrirModalDeletarCto(cto.id)} className="p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <div className="p-4 border-t border-zinc-800 bg-black/60 rounded-b-2xl flex justify-between items-center">
              <span className="text-[10px] font-mono text-zinc-500 uppercase">{idsSelecionados.length} selecionadas / {ctosFiltradas.length} exibidas</span>
              <div className="flex items-center gap-2">
                {temAlteracoes && (
                  <button type="button" onClick={async (e: any) => { await handleSalvarTudoEmLote(e); setModalListaAberto(false); }} disabled={salvando} className="px-5 py-2.5 bg-blue-500 hover:bg-blue-400 text-white rounded-xl text-xs font-mono uppercase font-bold cursor-pointer flex items-center gap-2">
                    {salvando ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Salvando...</> : <><Save className="w-3.5 h-3.5" /> Salvar Alterações</>}
                  </button>
                )}
                <button type="button" onClick={() => { tocarEfeitoSonoro('clique'); setModalListaAberto(false); }} className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black rounded-xl text-xs font-mono uppercase font-bold cursor-pointer">Concluir</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal mapa posicionamento */}
      {modalMapaAberto && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col">
            <div className="p-4 border-b border-zinc-800 flex justify-between items-center bg-black/40">
              <h3 className="text-xs uppercase font-mono tracking-wider text-emerald-400 font-bold flex items-center gap-2"><Navigation className="w-4 h-4" /> Posicionamento em {nomeSedeDinamico}</h3>
              <button onClick={() => { tocarEfeitoSonoro('pop'); setModalMapaAberto(false); }} className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-zinc-800 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex gap-2">
                <input type="text" value={enderecoBuscaMapa} onChange={(e) => setEnderecoBuscaMapa(e.target.value)} placeholder="Pesquisar rua ou bairro..." className="flex-1 bg-black/50 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                <button type="button" onClick={handleBuscarEnderecoMapa} disabled={carregandoBusca} className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-mono text-xs font-bold uppercase cursor-pointer flex items-center gap-1.5">
                  {carregandoBusca ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />} Localizar
                </button>
              </div>
              <div className="relative w-full h-96 bg-[#09090b] border border-emerald-500/50 rounded-2xl overflow-hidden shadow-lg z-10">
                {!RL || !L ? (
                  <div className="w-full h-full flex flex-col items-center justify-center text-emerald-500/70 font-mono text-xs gap-3"><Loader2 className="w-6 h-6 animate-spin" /> Carregando mapa...</div>
                ) : (
                  <RL.MapContainer center={[coordsTemp.lat, coordsTemp.lon]} zoom={19} maxZoom={21} minZoom={4} maxBounds={[[-35.0, -75.0], [6.0, -32.0]]} maxBoundsViscosity={1.0} ref={setMapModalInstancia} style={{ width: '100%', height: '100%', background: '#09090b' }}>
                    <RL.TileLayer url="https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}" maxZoom={21} maxNativeZoom={20} />
                    {mascaraMundoGeoJson && (<RL.GeoJSON key="mascara-brasil-cto-modal" data={mascaraMundoGeoJson} style={{ color: '#ef4444', weight: 2, opacity: 0.8, dashArray: '5, 10', fillColor: '#09090b', fillOpacity: 0.95, fillRule: 'evenodd' }} />)}
                    {iconeLimpoVerde && (<RL.Marker draggable={true} eventHandlers={eventHandlersArrasto} position={[coordsTemp.lat, coordsTemp.lon]} ref={markerRef} icon={iconeLimpoVerde} />)}
                  </RL.MapContainer>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalMapaAberto(false)} className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 hover:bg-zinc-700 text-xs font-mono uppercase font-bold cursor-pointer">Cancelar</button>
                <button type="button" onClick={handleSalvarCoordsCto} className="px-5 py-2 rounded-xl bg-emerald-500 text-black hover:bg-emerald-400 text-xs font-mono uppercase font-bold cursor-pointer">Confirmar Posição</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL DETALHE CTO (Splitters + Portas + Vincular Cliente) */}
      {/* ============================================================ */}
      {modalDetalheCtoAberto && ctoDetalhe && (
        <div className="fixed inset-0 z-[70] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 md:p-8 animate-fadeIn">
          <div className="bg-zinc-900 border border-emerald-500/30 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-zinc-800 bg-black/60 rounded-t-2xl space-y-3">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-400" />
                  <span className="text-sm uppercase font-mono tracking-wider text-white font-bold">{ctoDetalhe.identificacao}</span>
                </div>
                <button type="button" onClick={() => { setModalDetalheCtoAberto(false); setCtoDetalhe(null); setPortaVinculando(null); }} className="text-zinc-400 hover:text-white p-2 rounded-xl hover:bg-zinc-800 cursor-pointer"><X className="w-5 h-5" /></button>
              </div>
              <div className="flex gap-3 items-end flex-wrap">
                <div className="space-y-1 flex-1 min-w-[120px]">
                  <label className="text-[10px] font-mono uppercase text-zinc-500">Identificação</label>
                  <input type="text" value={ctoDetalhe.identificacao} onChange={(e) => { setCtoDetalhe({ ...ctoDetalhe, identificacao: e.target.value }); handleAtualizarCtoLocal(ctoDetalhe.id, 'identificacao', e.target.value); }} className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                </div>
                <div className="space-y-1 flex-1 min-w-[120px]">
                  <label className="text-[10px] font-mono uppercase text-zinc-500">Empresa</label>
                  <input type="text" value={ctoDetalhe.endereco || ''} onChange={(e) => { setCtoDetalhe({ ...ctoDetalhe, endereco: e.target.value }); handleAtualizarCtoLocal(ctoDetalhe.id, 'endereco', e.target.value); }} className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                </div>
                <div className="space-y-1 w-24">
                  <label className="text-[10px] font-mono uppercase text-zinc-500">Raio (m)</label>
                  <input type="number" value={ctoDetalhe.raio || 300} onChange={(e) => { const v = Number(e.target.value); setCtoDetalhe({ ...ctoDetalhe, raio: v }); handleAtualizarCtoLocal(ctoDetalhe.id, 'raio', v); }} className="w-full bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                </div>
                <button type="button" onClick={handleSalvarTudoEmLote} disabled={!temAlteracoes || salvando} className={`px-4 py-2 rounded-lg text-xs font-mono font-bold uppercase flex items-center gap-1.5 ${temAlteracoes ? 'bg-emerald-500 text-black hover:bg-emerald-400 cursor-pointer' : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'}`}>
                  {salvando ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />} {salvando ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-5">
              {carregandoDetalhe ? (
                <div className="p-8 text-center text-emerald-400 font-mono text-xs flex items-center justify-center gap-2"><Loader2 className="w-5 h-5 animate-spin" /> Carregando splitters e portas...</div>
              ) : (
                <>
                  {/* Adicionar Splitter */}
                  <div className="bg-black/40 border border-zinc-800 rounded-xl p-4">
                    <h4 className="text-[10px] font-mono uppercase text-zinc-500 mb-3 font-bold">Adicionar Splitter</h4>
                    <div className="flex gap-3 items-end flex-wrap">
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono uppercase text-zinc-500">Tipo</label>
                        <select value={formSplitter.tipo} onChange={e => setFormSplitter({ ...formSplitter, tipo: e.target.value })} className="bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500">
                          <option value="1:2">1:2</option>
                          <option value="1:4">1:4</option>
                          <option value="1:8">1:8</option>
                          <option value="1:16">1:16</option>
                          <option value="1:32">1:32</option>
                          <option value="1:64">1:64</option>
                        </select>
                      </div>
                      <div className="space-y-1 flex-1">
                        <label className="text-[10px] font-mono uppercase text-zinc-500">Nome (opcional)</label>
                        <input type="text" value={formSplitter.nome} onChange={e => setFormSplitter({ ...formSplitter, nome: e.target.value })} placeholder="Ex: Splitter A" className="w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500" />
                      </div>
                      <button type="button" onClick={handleAdicionarSplitter} disabled={salvandoSplitter} className="px-4 py-2 rounded-lg bg-emerald-500 text-black hover:bg-emerald-400 text-xs font-mono font-bold uppercase cursor-pointer flex items-center gap-2 disabled:opacity-50">
                        {salvandoSplitter ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Adicionar
                      </button>
                    </div>
                  </div>

                  {/* Splitters e Portas */}
                  {splittersDetalhe.length === 0 ? (
                    <div className="p-8 text-center border border-dashed border-zinc-800 rounded-xl text-zinc-500 text-xs font-mono">Nenhum splitter nesta CTO. Adicione um acima.</div>
                  ) : (
                    splittersDetalhe.map(splitter => {
                      const portasDeste = portasDetalhe.filter(p => p.splitter_id === splitter.id);
                      const ocupadasDeste = portasDeste.filter(p => p.status === 'ocupada' || p.cliente_id).length;
                      return (
                        <div key={splitter.id} className="bg-black/30 border border-zinc-800 rounded-xl p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Cable className="w-4 h-4 text-emerald-400" />
                              <span className="text-xs text-white font-mono font-bold">{splitter.nome || 'Splitter'} ({splitter.tipo})</span>
                              <span className="text-[10px] font-mono text-zinc-500">{ocupadasDeste}/{portasDeste.length} ocupadas</span>
                            </div>
                          </div>

                          <div className="grid grid-cols-4 md:grid-cols-8 gap-2">
                            {portasDeste.map(porta => {
                              const isOcupada = porta.status === 'ocupada' || !!porta.cliente_id;
                              const isVinculando = portaVinculando === porta.id;
                              return (
                                <div key={porta.id} className={`relative p-2 rounded-lg border text-center ${isOcupada ? 'bg-red-500/10 border-red-500/30' : 'bg-emerald-500/10 border-emerald-500/30'}`}>
                                  <div className="text-[10px] font-mono font-bold text-zinc-300">P{porta.numero}</div>
                                  <div className={`w-3 h-3 rounded-full mx-auto mt-1 ${isOcupada ? 'bg-red-500' : 'bg-emerald-500'}`}></div>
                                  {isOcupada && porta.cliente_nome && (
                                    <div className="text-[8px] font-mono text-zinc-400 mt-1 truncate" title={porta.cliente_nome}>{porta.cliente_nome}</div>
                                  )}
                                  <div className="mt-1.5">
                                    {isOcupada ? (
                                      <button type="button" onClick={() => handleLiberarPorta(porta.id)} className="text-[8px] font-mono text-red-400 hover:text-red-300 cursor-pointer flex items-center gap-0.5 mx-auto">
                                        <Unlink className="w-2.5 h-2.5" /> Liberar
                                      </button>
                                    ) : (
                                      <button type="button" onClick={() => { setPortaVinculando(porta.id); setBuscaCliente(''); setResultadosClientes([]); }} className="text-[8px] font-mono text-emerald-400 hover:text-emerald-300 cursor-pointer flex items-center gap-0.5 mx-auto">
                                        <Link2 className="w-2.5 h-2.5" /> Vincular
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })
                  )}

                  {/* Painel de vincular cliente */}
                  {portaVinculando && (
                    <div className="bg-blue-500/5 border border-blue-500/30 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono text-blue-400 font-bold uppercase flex items-center gap-2"><Users className="w-4 h-4" /> Vincular Cliente à Porta</span>
                        <button type="button" onClick={() => setPortaVinculando(null)} className="text-zinc-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
                      </div>
                      <div className="flex gap-2">
                        <input type="text" value={buscaCliente} onChange={e => setBuscaCliente(e.target.value)} placeholder="Buscar cliente por nome..." className="flex-1 bg-black/50 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-blue-500" onKeyDown={e => { if (e.key === 'Enter') handleBuscarClientes(); }} />
                        <button type="button" onClick={handleBuscarClientes} disabled={buscandoClientes} className="px-4 py-2 rounded-lg bg-blue-500 text-white hover:bg-blue-400 text-xs font-mono font-bold uppercase cursor-pointer flex items-center gap-1.5">
                          {buscandoClientes ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />} Buscar
                        </button>
                      </div>
                      {resultadosClientes.length > 0 && (
                        <div className="max-h-40 overflow-y-auto space-y-1">
                          {resultadosClientes.slice(0, 10).map(cliente => (
                            <button key={cliente.id} type="button" onClick={() => handleVincularCliente(portaVinculando, cliente.id)}
                              className="w-full p-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-left hover:border-blue-500/50 hover:bg-blue-500/5 cursor-pointer transition-colors">
                              <span className="text-xs text-white font-mono font-bold">{cliente.nome}</span>
                              {cliente.cpf && <span className="text-[10px] text-zinc-500 font-mono ml-2">{cliente.cpf}</span>}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="p-4 border-t border-zinc-800 bg-black/60 rounded-b-2xl flex justify-end">
              <button type="button" onClick={() => { setModalDetalheCtoAberto(false); setCtoDetalhe(null); setPortaVinculando(null); }} className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black rounded-xl text-xs font-mono uppercase font-bold cursor-pointer">Fechar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ================================================================================
// COMPONENTES AUXILIARES DO MAPA
// ================================================================================
function ZoomHandler({ setZoomAtual }: { setZoomAtual: (zoom: number) => void }) {
  const { useMapEvents } = require('react-leaflet');
  useMapEvents({
    zoomend(e: any) { setZoomAtual(e.target.getZoom()); },
    load(e: any) { setZoomAtual(e.target.getZoom()); }
  });
  return null;
}

function ViewportHandler({ setBounds }: { setBounds: (b: any) => void }) {
  const { useMapEvents } = require('react-leaflet');
  const boundsRef = useRef<any>(null);

  const atualizarBounds = useCallback((map: any) => {
    const novosBounds = map.getBounds();
    if (boundsRef.current) {
      const ne = boundsRef.current.getNorthEast();
      const sw = boundsRef.current.getSouthWest();
      const neNovo = novosBounds.getNorthEast();
      const swNovo = novosBounds.getSouthWest();
      const threshold = 0.0001;
      if (
        Math.abs(ne.lat - neNovo.lat) < threshold &&
        Math.abs(ne.lng - neNovo.lng) < threshold &&
        Math.abs(sw.lat - swNovo.lat) < threshold &&
        Math.abs(sw.lng - swNovo.lng) < threshold
      ) {
        return;
      }
    }
    boundsRef.current = novosBounds;
    setBounds(novosBounds);
  }, [setBounds]);

  const map = useMapEvents({
    moveend() { atualizarBounds(map); },
    zoomend() { atualizarBounds(map); },
    load() { atualizarBounds(map); }
  });
  return null;
}
