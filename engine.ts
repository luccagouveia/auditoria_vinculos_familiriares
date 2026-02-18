
import { 
  Pensionista, Servidor, Dependente, 
  AuditSummary, Frente1Row, Frente2Row, FileType 
} from './types';
import { 
  normalizeCPF, isValidCPF, normalizeName, 
  generateRunId, findColumn, canonicalize 
} from './utils';

export const processAudit = (
  pensionistasRaw: any[],
  servidoresRaw: any[],
  dependentesRaw: any[]
): {
  summary: AuditSummary;
  frente1: Frente1Row[];
  frente2: Frente2Row[];
} => {
  const alerts: string[] = [];
  const runId = generateRunId();
  const timestamp = new Date().toLocaleString('pt-BR');
  const renamedCols: string[] = [];

  // 1. Normalização Pensionistas
  const pensionistas: Pensionista[] = pensionistasRaw.map(row => {
    const colCpf = findColumn(row, 'CPF');
    const colNome = findColumn(row, 'NOME');
    const colMae = findColumn(row, 'MAE');
    const cpf = normalizeCPF(row[colCpf]);
    return {
      NUMFUNC: String(row[findColumn(row, 'NUMFUNC')] || ''),
      CPF: cpf,
      NOME: normalizeName(row[colNome]),
      MAE: normalizeName(row[colMae]),
      ESTCIVIL: String(row[findColumn(row, 'ESTCIVIL')] || '')
    };
  });
  const validPensionistas = pensionistas.filter(p => isValidCPF(p.CPF));
  const pensionistaMap = new Map<string, Pensionista>();
  const duplicates: string[] = [];
  validPensionistas.forEach(p => {
    if (pensionistaMap.has(p.CPF)) duplicates.push(p.CPF);
    pensionistaMap.set(p.CPF, p);
  });

  // 2. Normalização Servidores
  const servidores: Servidor[] = servidoresRaw.map(row => {
    const colCpf = findColumn(row, 'CPF_SERVIDOR');
    const colNome = findColumn(row, 'NOME_SERVIDOR');
    const colRf = findColumn(row, 'NUMERO_FUNCIONAL');
    return {
      ORIGEM: String(row[findColumn(row, 'ORIGEM')] || ''),
      ANO_DECLARACAO: String(row[findColumn(row, 'ANO_DECLARACAO')] || ''),
      CPF_SERVIDOR: normalizeCPF(row[colCpf]),
      NUMERO_FUNCIONAL: String(row[colRf] || ''),
      NOME_SERVIDOR: normalizeName(row[colNome]),
      SITUACAO: normalizeName(row[findColumn(row, 'SITUACAO')])
    };
  });
  const validServidores = servidores.filter(s => isValidCPF(s.CPF_SERVIDOR));
  const servidorMap = new Map<string, Servidor>();
  validServidores.forEach(s => servidorMap.set(s.CPF_SERVIDOR, s));

  // 3. Normalização Dependentes
  const dependentes: Dependente[] = dependentesRaw.map(row => {
    const colCpfServ = findColumn(row, 'CPF_SERVIDOR');
    const colCpfDep = findColumn(row, 'CPF_DEPENDENTE');
    const colNomeDep = findColumn(row, 'NOME_DEPENDENTE');
    const colCodDep = findColumn(row, 'CODIGO_DEPENDENCIA');
    return {
      ORIGEM: String(row[findColumn(row, 'ORIGEM')] || ''),
      CPF_SERVIDOR: normalizeCPF(row[colCpfServ]),
      NOME_SERVIDOR: normalizeName(row[findColumn(row, 'NOME_SERVIDOR')]),
      CPF_DEPENDENTE: normalizeCPF(row[colCpfDep]),
      NOME_DEPENDENTE: normalizeName(row[colNomeDep]),
      MAE_DEPENDENTE: normalizeName(row[findColumn(row, 'MAE_DEPENDENTE')]),
      CODIGO_DEPENDENCIA: String(row[colCodDep] || '')
    };
  });
  const validDependentes = dependentes.filter(d => isValidCPF(d.CPF_DEPENDENTE));

  // --- FRENTE 1: Pensionista é o próprio Servidor que declara dependentes ---
  const frente1: Frente1Row[] = [];
  validServidores.forEach(serv => {
    if (pensionistaMap.has(serv.CPF_SERVIDOR)) {
      const deps = validDependentes.filter(d => d.CPF_SERVIDOR === serv.CPF_SERVIDOR);
      deps.forEach(dep => {
        frente1.push({
          CPF_servidor: serv.CPF_SERVIDOR,
          Nome_servidor: serv.NOME_SERVIDOR,
          CPF_dependente: dep.CPF_DEPENDENTE,
          Nome_dependente: dep.NOME_DEPENDENTE,
          Codigo_dependencia: dep.CODIGO_DEPENDENCIA
        });
      });
    }
  });

  // --- FRENTE 2: Pensionista consta como dependente de outro servidor ---
  const frente2: Frente2Row[] = [];
  const processedFrente2Keys = new Set<string>();
  validDependentes.forEach(dep => {
    if (pensionistaMap.has(dep.CPF_DEPENDENTE)) {
      const serv = servidorMap.get(dep.CPF_SERVIDOR);
      if (serv) {
        const key = `${dep.CPF_DEPENDENTE}-${serv.CPF_SERVIDOR}`;
        if (!processedFrente2Keys.has(key)) {
          frente2.push({
            CPF_dependente: dep.CPF_DEPENDENTE,
            Nome_dependente: dep.NOME_DEPENDENTE,
            Nome_servidor: serv.NOME_SERVIDOR,
            CPF_servidor: serv.CPF_SERVIDOR,
            Numero_funcional_servidor: serv.NUMERO_FUNCIONAL,
            Codigo_dependencia: dep.CODIGO_DEPENDENCIA
          });
          processedFrente2Keys.add(key);
        }
      }
    }
  });

  const summary: AuditSummary = {
    runId,
    timestamp,
    counts: {
      pensionistasTotal: pensionistasRaw.length,
      pensionistasValidos: validPensionistas.length,
      servidoresTotal: servidoresRaw.length,
      servidoresValidos: validServidores.length,
      dependentesTotal: dependentesRaw.length,
      dependentesValidos: validDependentes.length,
      matchesFrente1: frente1.length,
      matchesFrente2: frente2.length,
    },
    diagnosis: {
      pensionistasCols: Object.keys(pensionistasRaw[0] || {}),
      servidoresCols: Object.keys(servidoresRaw[0] || {}),
      dependentesCols: Object.keys(dependentesRaw[0] || {}),
      renamedCols
    },
    alerts,
    duplicates: Array.from(new Set(duplicates))
  };

  return { summary, frente1, frente2 };
};

/**
 * Detecção de tipo baseada em múltiplos critérios de canonização
 */
export const detectFileType = (row: any): FileType => {
  if (!row) return FileType.UNKNOWN;
  const cols = Object.keys(row).map(c => canonicalize(c));
  
  // Servidores: Tem SITUACAO ou STATUS
  if (cols.some(c => c.includes('SITUACAO') || c.includes('STATUS'))) {
    return FileType.SERVIDORES;
  }

  // Dependentes: Tem termos relacionados a DEPENDENTE ou PARENTESCO
  if (cols.some(c => 
    c.includes('DEPENDENTE') || 
    c.includes('CODDEP') || 
    c.includes('PARENTESCO') || 
    c.includes('GRAUPARENTESCO') ||
    (c.includes('CPF') && cols.some(c2 => c2.includes('DEPENDENTE')))
  )) {
    return FileType.DEPENDENTES;
  }

  // Pensionistas: Tem MAE, ESTCIVIL ou se não for nenhum dos outros e tiver MAE
  if (cols.includes('MAE') || cols.includes('NOMEMAE') || cols.includes('ESTCIVIL') || cols.includes('ESTADOCIVIL')) {
    return FileType.PENSIONISTAS;
  }
  
  return FileType.UNKNOWN;
};
