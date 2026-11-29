"use client"
import React, { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface OperadorInfo {
  id: string;
  nome: string;
  email: string;
  role: string;
  empresaId: string;
}

interface ToleranciaInfo {
  ativa: boolean;
  expirada: boolean;
  diasRestantes: number;
  expiraEm: string;
}

interface CadastroPJInfo {
  preenchido: boolean;
  diasRestantes: number;
  prazoExpirado: boolean;
  bloqueado: boolean;
}

interface EmpresaInfo {
  id: string;
  nomeEmpresa: string;
  codigoConvite: string;
  endereco: string;
  plano: string;
  tolerancia: ToleranciaInfo | null;
  cadastroPJ: CadastroPJInfo | null;
}

interface AuthContextType {
  autenticado: boolean;
  carregando: boolean;
  operador: OperadorInfo | null;
  empresa: EmpresaInfo | null;
  logout: () => Promise<void>;
  verificarSessao: () => Promise<void>;
  atualizarNomeUsuario: (novoNome: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [autenticado, setAutenticado] = useState<boolean>(false);
  const [carregando, setCarregando] = useState<boolean>(true);
  const [operador, setOperador] = useState<OperadorInfo | null>(null);
  const [empresa, setEmpresa] = useState<EmpresaInfo | null>(null);
  const router = useRouter();

  const verificarSessao = async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.sucesso) {
          setAutenticado(true);
          setOperador(data.operador);
          setEmpresa(data.empresa);

          // Salvar tenant_id automaticamente para o backend financeiro
          if (typeof window !== 'undefined') {
            localStorage.setItem('v5_tenant_id', data.empresa?.id || data.operador?.empresaId || '');
          }
        } else {
          setAutenticado(false);
          setOperador(null);
          setEmpresa(null);
        }
      } else {
        setAutenticado(false);
        setOperador(null);
        setEmpresa(null);
      }
    } catch (e) {
      setAutenticado(false);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    verificarSessao();
  }, []);

  const atualizarNomeUsuario = (novoNome: string) => {
    if (operador) {
      setOperador({ ...operador, nome: novoNome });
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (e) {}

    document.cookie = 'v5_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 UTC;';

    if (typeof window !== 'undefined') {
      localStorage.clear();
    }

    setAutenticado(false);
    setOperador(null);
    setEmpresa(null);

    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider value={{ autenticado, carregando, operador, empresa, logout, verificarSessao, atualizarNomeUsuario }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth precisa ser usado dentro de um AuthProvider');
  return context;
}
