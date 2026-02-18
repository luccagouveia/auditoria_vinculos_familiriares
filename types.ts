
export interface Pensionista {
  NUMFUNC: string;
  CPF: string;
  NOME: string;
  MAE: string;
  ESTCIVIL: string;
}

export interface Servidor {
  ORIGEM: string;
  ANO_DECLARACAO: string;
  CPF_SERVIDOR: string;
  NUMERO_FUNCIONAL: string;
  NOME_SERVIDOR: string;
  SITUACAO: string;
}

export interface Dependente {
  ORIGEM: string;
  CPF_SERVIDOR: string;
  NOME_SERVIDOR: string;
  CPF_DEPENDENTE: string;
  NOME_DEPENDENTE: string;
  MAE_DEPENDENTE: string;
  CODIGO_DEPENDENCIA: string;
}

export interface AuditSummary {
  runId: string;
  timestamp: string;
  counts: {
    pensionistasTotal: number;
    pensionistasValidos: number;
    servidoresTotal: number;
    servidoresValidos: number;
    dependentesTotal: number;
    dependentesValidos: number;
    matchesFrente1: number;
    matchesFrente2: number;
  };
  diagnosis: {
    pensionistasCols: string[];
    servidoresCols: string[];
    dependentesCols: string[];
    renamedCols: string[];
  };
  alerts: string[];
  duplicates: string[];
}

export interface Frente1Row {
  CPF_servidor: string;
  Nome_servidor: string;
  CPF_dependente: string;
  Nome_dependente: string;
  Codigo_dependencia: string;
}

export interface Frente2Row {
  CPF_dependente: string;
  Nome_dependente: string;
  Nome_servidor: string;
  CPF_servidor: string;
  Numero_funcional_servidor: string;
  Codigo_dependencia: string;
}

export enum FileType {
  PENSIONISTAS = 'PENSIONISTAS',
  SERVIDORES = 'SERVIDORES',
  DEPENDENTES = 'DEPENDENTES',
  UNKNOWN = 'UNKNOWN'
}
