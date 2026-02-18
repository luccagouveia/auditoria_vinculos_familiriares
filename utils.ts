
export const normalizeCPF = (cpf: any): string => {
  if (!cpf) return '';
  const cleaned = String(cpf).replace(/\D/g, '');
  return cleaned.padStart(11, '0').slice(-11);
};

export const isValidCPF = (cpf: string): boolean => {
  if (cpf.length !== 11) return false;
  if (/^(.)\1+$/.test(cpf)) return false;
  return true;
};

/**
 * Transforma uma string em um formato comparável (UPPERCASE, sem acentos, sem espaços/caracteres especiais)
 * Ex: "C.P.F. Dependente" -> "CPFDEPENDENTE"
 */
export const canonicalize = (str: any): string => {
  if (!str) return '';
  return String(str)
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove acentos
    .replace(/[^a-zA-Z0-9]/g, '')   // Remove tudo que não for letra ou número
    .toUpperCase();
};

export const normalizeName = (name: any): string => {
  if (!name) return '';
  return String(name)
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
};

export const maskCPF = (cpf: string): string => {
  if (!cpf || cpf.length < 11) return '***.***.***-**';
  return `${cpf.substring(0, 3)}.***.***-${cpf.substring(9)}`;
};

export const generateRunId = (): string => {
  const ts = Date.now().toString(36);
  const hash = Math.random().toString(36).substring(2, 7);
  return `${ts}-${hash}`.toUpperCase();
};

export const downloadFile = (content: string, filename: string, type: string = 'text/csv') => {
  const blob = new Blob([content], { type: `${type};charset=utf-8;` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

/**
 * Exporta dados JSON para arquivo Excel utilizando a global XLSX
 */
export const downloadXLSX = (data: any[], filename: string) => {
  const XLSX = (window as any).XLSX;
  if (!XLSX) {
    console.error("Biblioteca XLSX não encontrada.");
    return;
  }
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Resultados");
  XLSX.writeFile(wb, filename);
};

// Mapeamento Inteligente de Colunas (Canonizado)
const COLUMN_MAPS: Record<string, string[]> = {
  CPF_SERVIDOR: ['CPFSERVIDOR', 'CPFSERV', 'CPFDOESCRITURARIO', 'CPF'],
  CPF_DEPENDENTE: ['CPFDEPENDENTE', 'CPFDEP', 'CPFDODEPENDENTE', 'CPF'],
  NOME_SERVIDOR: ['NOMESERVIDOR', 'NOME', 'NOMECOMPLETO'],
  NOME_DEPENDENTE: ['NOMEDEPENDENTE', 'NOME', 'NOMEDODEPENDENTE'],
  NUMERO_FUNCIONAL: ['NUMEROFUNCIONAL', 'RF', 'REGISTRO', 'NUMFUNC', 'NUMEROFUNCIONALSERVIDOR', 'REGISTROFUNCIONAL'],
  SITUACAO: ['SITUACAO', 'STATUS'],
  MAE_DEPENDENTE: ['NOMEMAEDEPENDENTE', 'MAEDEPENDENTE', 'MAE', 'NOMEMAE'],
  CODIGO_DEPENDENCIA: ['CODIGODEPENDENCIA', 'CODDEP', 'TIPODEP', 'GRAUPARENTESCO', 'PARENTESCO']
};

export const findColumn = (row: any, target: string): string => {
  const keys = Object.keys(row);
  const targetCanon = canonicalize(target);
  
  // 1. Busca direta por canonização
  const found = keys.find(k => canonicalize(k) === targetCanon);
  if (found) return found;

  // 2. Busca por sinônimos canonizados
  const synonyms = COLUMN_MAPS[target] || [];
  for (const syn of synonyms) {
    const synCanon = canonicalize(syn);
    const foundSyn = keys.find(k => canonicalize(k) === synCanon);
    if (foundSyn) return foundSyn;
  }

  return '';
};
