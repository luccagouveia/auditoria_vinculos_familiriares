
import React, { useState, useEffect } from 'react';
import { 
  AuditSummary, Frente1Row, Frente2Row, FileType 
} from './types';
import { processAudit, detectFileType } from './engine';
import { maskCPF, downloadFile, downloadXLSX } from './utils';

declare var Papa: any;
declare var XLSX: any;

const App: React.FC = () => {
  const [fileData, setFileData] = useState<{
    [FileType.PENSIONISTAS]: any[] | null;
    [FileType.SERVIDORES]: any[] | null;
    [FileType.DEPENDENTES]: any[] | null;
  }>({
    [FileType.PENSIONISTAS]: null,
    [FileType.SERVIDORES]: null,
    [FileType.DEPENDENTES]: null
  });

  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<{
    summary: AuditSummary;
    frente1: Frente1Row[];
    frente2: Frente2Row[];
  } | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach(file => {
      const reader = new FileReader();
      const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

      reader.onload = (event) => {
        const data = event.target?.result;
        if (isExcel) {
          const workbook = XLSX.read(data, { type: 'binary' });
          const sheet = workbook.Sheets[workbook.SheetNames[0]];
          const parsed = XLSX.utils.sheet_to_json(sheet);
          autoAssign(parsed, file.name);
        } else {
          Papa.parse(data, {
            header: true,
            skipEmptyLines: true,
            complete: (res: any) => autoAssign(res.data, file.name)
          });
        }
      };

      if (isExcel) reader.readAsBinaryString(file);
      else reader.readAsText(file);
    });
  };

  const autoAssign = (data: any[], fileName: string) => {
    if (!data || data.length === 0) return;
    const type = detectFileType(data[0]);
    if (type !== FileType.UNKNOWN) {
      setFileData(prev => ({ ...prev, [type]: data }));
    } else {
      const cols = Object.keys(data[0]).join(', ');
      alert(`Não foi possível identificar o tipo do arquivo "${fileName}" automaticamente.\n\nColunas encontradas: ${cols}\n\nCertifique-se de que o arquivo de DEPENDENTES contém palavras-chave como "DEPENDENTE" ou "PARENTESCO" no cabeçalho.`);
    }
  };

  const runAudit = () => {
    const { PENSIONISTAS, SERVIDORES, DEPENDENTES } = fileData;
    if (!PENSIONISTAS || !SERVIDORES || !DEPENDENTES) return;

    setIsLoading(true);
    setTimeout(() => {
      try {
        const out = processAudit(PENSIONISTAS, SERVIDORES, DEPENDENTES);
        setResults(out);
      } catch (e) {
        console.error(e);
        alert("Erro no processamento. Verifique se os arquivos possuem colunas de CPF identificáveis.");
      } finally {
        setIsLoading(false);
      }
    }, 800);
  };

  const getFrente1CSV = () => {
    if (!results) return "";
    const header = "CPF_servidor,Nome_servidor,CPF_dependente,Nome_dependente,Codigo_dependencia\n";
    return header + results.frente1.map(r => 
      `${r.CPF_servidor},"${r.Nome_servidor}",${r.CPF_dependente},"${r.Nome_dependente}",${r.Codigo_dependencia}`
    ).join("\n");
  };

  const getFrente2CSV = () => {
    if (!results) return "";
    const header = "CPF_dependente,Nome_dependente,Nome_servidor,CPF_servidor,Numero_funcional_servidor,Codigo_dependencia\n";
    return header + results.frente2.map(r => 
      `${r.CPF_dependente},"${r.Nome_dependente}","${r.Nome_servidor}",${r.CPF_servidor},${r.Numero_funcional_servidor},${r.Codigo_dependencia}`
    ).join("\n");
  };

  const getReportText = () => {
    if (!results) return "";
    const s = results.summary;
    return `AUDITORIA DE VÍNCULOS FAMILIARES - RELATÓRIO TÉCNICO
=====================================================
ID DA EXECUÇÃO: ${s.runId}
DATA/HORA: ${s.timestamp}

1. RESUMO DE PROCESSAMENTO
-----------------------------------------------------
PENSIONISTAS: ${s.counts.pensionistasTotal} lidos (${s.counts.pensionistasValidos} CPFs válidos)
SERVIDORES: ${s.counts.servidoresTotal} lidos (${s.counts.servidoresValidos} CPFs válidos)
DEPENDENTES: ${s.counts.dependentesTotal} lidos (${s.counts.dependentesValidos} CPFs válidos)

2. RESULTADOS DO CRUZAMENTO (MATCHES)
-----------------------------------------------------
FRENTE 1 (Pensionista é Servidor): ${s.counts.matchesFrente1} registros
FRENTE 2 (Pensionista é Dependente): ${s.counts.matchesFrente2} registros

3. DIAGNÓSTICO DE QUALIDADE
-----------------------------------------------------
- CPFs Duplicados (Pensionistas): ${s.duplicates.length}
- Alertas: ${s.alerts.length > 0 ? s.alerts.join(', ') : 'Nenhum alerta crítico encontrado.'}

4. OBSERVAÇÕES LEGAIS
-----------------------------------------------------
Os resultados acima constituem indícios técnicos para análise administrativa.
Conforme Art. 21 da Lei Municipal 15.080/2009, o acúmulo deve ser analisado sob o rito próprio.
=====================================================
FIM DO RELATÓRIO`;
  };

  return (
    <div className="max-w-6xl mx-auto p-6 md:p-10 bg-white min-h-screen shadow-2xl">
      <header className="mb-10 text-center md:text-left flex flex-col md:flex-row justify-between items-center border-b pb-8">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tighter">Auditoria de Vínculos</h1>
          <p className="text-slate-500 font-medium text-lg">Processamento de Batimento DFW × Pensionistas</p>
        </div>
        <div className="mt-4 md:mt-0 flex gap-2">
          <div className="bg-blue-50 text-blue-700 px-4 py-2 rounded-full text-xs font-bold border border-blue-100 uppercase tracking-widest">
            Versão 2.3 • Multi-Format Export
          </div>
        </div>
      </header>

      {!results ? (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
          <div className="bg-slate-50 border-2 border-dashed border-slate-200 p-8 rounded-2xl text-center">
            <label className="cursor-pointer block">
              <div className="bg-blue-600 text-white inline-block px-10 py-4 rounded-xl font-bold shadow-xl hover:bg-blue-700 transition-all hover:scale-105">
                CARREGAR ARQUIVOS (.XLSX ou .CSV)
              </div>
              <input type="file" multiple className="hidden" onChange={handleFileUpload} />
              <p className="mt-4 text-slate-400 text-sm">Selecione os 3 arquivos de uma vez ou um por um.</p>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[FileType.PENSIONISTAS, FileType.SERVIDORES, FileType.DEPENDENTES].map(type => (
              <div key={type} className={`p-6 rounded-2xl border transition-all ${fileData[type] ? 'bg-green-50 border-green-200' : 'bg-white border-slate-100 shadow-sm'}`}>
                <h3 className="font-bold text-slate-800 text-sm mb-2 uppercase tracking-wide">
                  {type === FileType.PENSIONISTAS ? '1. Pensionistas' : type === FileType.SERVIDORES ? '2. Servidores' : '3. Dependentes'}
                </h3>
                {fileData[type] ? (
                  <div>
                    <span className="text-2xl font-black text-green-600">{fileData[type]?.length}</span>
                    <span className="text-xs text-green-700 font-bold ml-2">Registros</span>
                    <div className="mt-4 flex gap-2">
                       <button onClick={() => setFileData(prev => ({...prev, [type]: null}))} className="text-[10px] font-bold text-red-500 hover:underline uppercase">Remover</button>
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-300 italic text-sm">Aguardando arquivo...</p>
                )}
              </div>
            ))}
          </div>

          <div className="flex justify-center pt-10">
            <button 
              onClick={runAudit}
              disabled={!fileData[FileType.PENSIONISTAS] || !fileData[FileType.SERVIDORES] || !fileData[FileType.DEPENDENTES] || isLoading}
              className={`px-16 py-5 rounded-2xl font-black text-xl shadow-2xl transition-all ${
                isLoading || !fileData[FileType.PENSIONISTAS] || !fileData[FileType.SERVIDORES] || !fileData[FileType.DEPENDENTES]
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                : 'bg-slate-900 text-white hover:bg-black active:scale-95'
              }`}
            >
              {isLoading ? 'ESTRUTURANDO DADOS...' : 'INICIAR AUDITORIA'}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-10 animate-in zoom-in-95 duration-500">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-blue-600 text-white p-6 rounded-2xl shadow-xl">
              <p className="text-[10px] font-bold uppercase opacity-70 tracking-widest mb-1">Frente 1 Matches</p>
              <h2 className="text-4xl font-black">{results.summary.counts.matchesFrente1}</h2>
            </div>
            <div className="bg-indigo-600 text-white p-6 rounded-2xl shadow-xl">
              <p className="text-[10px] font-bold uppercase opacity-70 tracking-widest mb-1">Frente 2 Matches</p>
              <h2 className="text-4xl font-black">{results.summary.counts.matchesFrente2}</h2>
            </div>
            <div className="bg-slate-100 p-6 rounded-2xl border border-slate-200">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">CPFs Válidos</p>
              <h2 className="text-4xl font-black text-slate-800">{results.summary.counts.pensionistasValidos}</h2>
            </div>
            <div className="bg-red-50 p-6 rounded-2xl border border-red-100">
              <p className="text-[10px] font-bold text-red-500 uppercase tracking-widest mb-1">Duplicidades</p>
              <h2 className="text-4xl font-black text-red-600">{results.summary.duplicates.length}</h2>
            </div>
          </div>

          <div className="bg-slate-50 p-6 rounded-3xl border border-slate-200">
            <h3 className="text-lg font-black text-slate-800 mb-4 uppercase tracking-tighter">Exportar Resultados</h3>
            <div className="flex flex-wrap gap-4">
              <div className="flex flex-col gap-2">
                <span className="text-[10px] font-black text-slate-400 uppercase">Frente 1 (Pensionista = Servidor)</span>
                <div className="flex gap-2">
                  <button onClick={() => downloadXLSX(results.frente1, 'resultado_frente01.xlsx')} className="bg-green-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-green-700 transition-colors shadow-lg">XLSX</button>
                  <button onClick={() => downloadFile(getFrente1CSV(), 'resultado_frente01.csv')} className="bg-slate-200 text-slate-700 px-4 py-2 rounded-xl text-xs font-bold hover:bg-slate-300 transition-colors">CSV</button>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[10px] font-black text-slate-400 uppercase">Frente 2 (Pensionista = Dependente)</span>
                <div className="flex gap-2">
                  <button onClick={() => downloadXLSX(results.frente2, 'resultado_frente02.xlsx')} className="bg-green-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-green-700 transition-colors shadow-lg">XLSX</button>
                  <button onClick={() => downloadFile(getFrente2CSV(), 'resultado_frente02.csv')} className="bg-slate-200 text-slate-700 px-4 py-2 rounded-xl text-xs font-bold hover:bg-slate-300 transition-colors">CSV</button>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[10px] font-black text-slate-400 uppercase">Documentação</span>
                <button onClick={() => downloadFile(getReportText(), 'relatorio_execucao.txt', 'text/plain')} className="bg-slate-900 text-white px-5 py-2 rounded-xl text-xs font-bold hover:bg-black transition-colors shadow-lg">Baixar Relatório (TXT)</button>
              </div>

              <div className="flex flex-col gap-2 ml-auto">
                <span className="text-[10px] font-black text-slate-400 uppercase">Ações</span>
                <button onClick={() => { setResults(null); setFileData({[FileType.PENSIONISTAS]:null,[FileType.SERVIDORES]:null,[FileType.DEPENDENTES]:null}); }} className="text-red-500 font-bold hover:underline text-xs uppercase">Reiniciar Auditoria</button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="bg-slate-50 p-4 border-b font-black text-xs text-slate-500 uppercase tracking-widest">Amostra: Frente 1 — Pensionista Declarante</div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-white border-b text-slate-400 font-bold uppercase">
                    <tr>
                      <th className="p-3">CPF Serv</th>
                      <th className="p-3">Nome Servidor</th>
                      <th className="p-3">CPF Dep</th>
                      <th className="p-3 text-center">Tipo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {results.frente1.slice(0, 8).map((r, i) => (
                      <tr key={i} className="hover:bg-blue-50/30">
                        <td className="p-3 font-mono text-slate-500">{maskCPF(r.CPF_servidor)}</td>
                        <td className="p-3 font-bold text-slate-800">{r.Nome_servidor}</td>
                        <td className="p-3 font-mono text-slate-400">{maskCPF(r.CPF_dependente)}</td>
                        <td className="p-3 text-center"><span className="bg-blue-100 text-blue-600 px-2 py-0.5 rounded font-black">{r.Codigo_dependencia}</span></td>
                      </tr>
                    ))}
                    {results.frente1.length === 0 && <tr><td colSpan={4} className="p-10 text-center text-slate-400 italic">Nenhum vínculo detectado nesta frente.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="bg-slate-50 p-4 border-b font-black text-xs text-slate-500 uppercase tracking-widest">Amostra: Frente 2 — Pensionista como Dependente</div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-white border-b text-slate-400 font-bold uppercase">
                    <tr>
                      <th className="p-3">CPF Dep (Pensi)</th>
                      <th className="p-3">Nome Dependente</th>
                      <th className="p-3">Nome Servidor</th>
                      <th className="p-3 text-center">RF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {results.frente2.slice(0, 8).map((r, i) => (
                      <tr key={i} className="hover:bg-indigo-50/30">
                        <td className="p-3 font-mono text-slate-500">{maskCPF(r.CPF_dependente)}</td>
                        <td className="p-3 font-bold text-slate-800">{r.Nome_dependente}</td>
                        <td className="p-3 text-slate-600">{r.Nome_servidor}</td>
                        <td className="p-3 text-center text-slate-400 font-mono">{r.Numero_funcional_servidor}</td>
                      </tr>
                    ))}
                    {results.frente2.length === 0 && <tr><td colSpan={4} className="p-10 text-center text-slate-400 italic">Nenhum vínculo detectado nesta frente.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="bg-slate-900 p-8 rounded-3xl text-blue-400 font-mono text-[10px] leading-tight overflow-x-auto border-4 border-slate-800">
            <p className="text-white font-bold text-sm mb-4 border-b border-slate-700 pb-2 flex justify-between">
              <span>PRÉVIA RAW: RELATÓRIO DE EXECUÇÃO</span>
              <span className="text-slate-500">{results.summary.runId}</span>
            </p>
            <pre>{getReportText()}</pre>
          </div>
        </div>
      )}
      
      <footer className="mt-20 border-t pt-8 text-center text-slate-400 text-xs">
        Desenvolvido para Auditoria Técnica Municipal • Dados processados localmente no navegador.
      </footer>
    </div>
  );
};

export default App;
