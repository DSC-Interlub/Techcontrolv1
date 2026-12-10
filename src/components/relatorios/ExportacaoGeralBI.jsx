import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import {
  Database,
  FileSpreadsheet,
  FileJson,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Calendar,
  Link2,
  ShieldCheck
} from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import {
  GRUPOS_BI,
  MODULOS_BI,
  executarExtracaoGeralBI
} from "@/utils/exportarDadosBI";
import ConexaoPowerBIAutomatica from "@/components/relatorios/ConexaoPowerBIAutomatica";

const PRESETS_PERIODO = [
  { id: "tudo", label: "Todo o histórico" },
  { id: "30d", label: "Últimos 30 dias" },
  { id: "90d", label: "Últimos 90 dias" },
  { id: "ano", label: "Este ano" },
  { id: "custom", label: "Personalizado" }
];

function calcularDatasPreset(presetId) {
  const hoje = new Date();
  const fmt = (d) => d.toISOString().split("T")[0];

  if (presetId === "30d") {
    const ini = new Date(hoje);
    ini.setDate(ini.getDate() - 30);
    return { dataInicio: fmt(ini), dataFim: fmt(hoje) };
  }
  if (presetId === "90d") {
    const ini = new Date(hoje);
    ini.setDate(ini.getDate() - 90);
    return { dataInicio: fmt(ini), dataFim: fmt(hoje) };
  }
  if (presetId === "ano") {
    return { dataInicio: `${hoje.getFullYear()}-01-01`, dataFim: fmt(hoje) };
  }
  return { dataInicio: "", dataFim: "" };
}

export default function ExportacaoGeralBI() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [selectedIds, setSelectedIds] = useState(() => MODULOS_BI.map((m) => m.id));
  const [presetPeriodo, setPresetPeriodo] = useState("tudo");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");

  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(null);
  const [ultimoResultado, setUltimoResultado] = useState(null);

  const modulosPorGrupo = useMemo(() => {
    return GRUPOS_BI.map((grupo) => ({
      ...grupo,
      modulos: MODULOS_BI.filter((m) => m.grupoId === grupo.id)
    }));
  }, []);

  const todosSelecionados = selectedIds.length === MODULOS_BI.length;

  const handleToggleAll = () => {
    if (todosSelecionados) {
      setSelectedIds([]);
    } else {
      setSelectedIds(MODULOS_BI.map((m) => m.id));
    }
  };

  const handleToggleGrupo = (grupoModulos) => {
    const idsGrupo = grupoModulos.map((m) => m.id);
    const todosNoGrupo = idsGrupo.every((id) => selectedIds.includes(id));

    if (todosNoGrupo) {
      setSelectedIds((prev) => prev.filter((id) => !idsGrupo.includes(id)));
    } else {
      setSelectedIds((prev) => [...new Set([...prev, ...idsGrupo])]);
    }
  };

  const handleToggleModulo = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectPreset = (presetId) => {
    setPresetPeriodo(presetId);
    if (presetId !== "custom") {
      const { dataInicio: ini, dataFim: fim } = calcularDatasPreset(presetId);
      setDataInicio(ini);
      setDataFim(fim);
    }
  };

  const handleExportar = async (formato) => {
    if (selectedIds.length === 0) {
      toast({
        variant: "destructive",
        title: "Selecione ao menos um módulo",
        description: "Marque os conjuntos de dados que deseja incluir na extração."
      });
      return;
    }

    setIsExporting(true);
    setProgress({ current: 0, total: selectedIds.length, moduleLabel: "Iniciando...", totalRegistros: 0 });

    try {
      const res = await executarExtracaoGeralBI({
        selectedModuleIds: selectedIds,
        dataInicio,
        dataFim,
        formato,
        usuarioEmail: user?.email || user?.name || "admin",
        onProgress: (p) => setProgress(p)
      });

      setUltimoResultado(res);
      toast({
        title: "Extração concluída",
        description: `${res.totalRegistros.toLocaleString("pt-BR")} registros exportados em ${res.totalAbas} abas (${res.fileName}).`
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Erro na extração geral",
        description: err?.message || "Não foi possível concluir o download da base."
      });
    } finally {
      setIsExporting(false);
    }
  };

  const progressPct = progress?.total
    ? Math.round((progress.current / progress.total) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Power BI Automático (Ao Vivo + Cache Protegido + Kit TMDL/M) */}
      <ConexaoPowerBIAutomatica />

      {/* Cabeçalho / Extração Manual Completa (Auditoria 35 Abas) */}
      <Card className="border-indigo-200/80 dark:border-indigo-900/60 bg-card shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800">
                  <Database className="w-3.5 h-3.5 mr-1" />
                  Extração Geral Power BI
                </Badge>
                <Badge variant="outline" className="text-xs gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Senhas e tokens sensíveis omitidos automaticamente
                </Badge>
              </div>
              <CardTitle className="text-xl text-foreground">
                Exportar Base Completa do TechControl
              </CardTitle>
              <CardDescription className="text-sm">
                Gera uma pasta de trabalho Excel (.xlsx) com abas separadas por módulo, paginação ilimitada (&gt;1.000 linhas),
                datas no fuso de Brasília, números tipados para medidas DAX e históricos normalizados.
              </CardDescription>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
              <Button
                size="lg"
                disabled={isExporting || selectedIds.length === 0}
                onClick={() => handleExportar("xlsx")}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-2 shadow-sm"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Extraindo ({progressPct}%)...
                  </>
                ) : (
                  <>
                    <FileSpreadsheet className="w-4 h-4" />
                    Exportar Excel Completo (.xlsx)
                  </>
                )}
              </Button>

              <Button
                variant="outline"
                size="lg"
                disabled={isExporting || selectedIds.length === 0}
                onClick={() => handleExportar("json")}
                className="gap-2 font-medium"
              >
                <FileJson className="w-4 h-4" />
                Exportar JSON
              </Button>
            </div>
          </div>

          {/* Barra de Progresso */}
          {isExporting && progress && (
            <div className="mt-4 p-3.5 rounded-lg bg-muted/50 border space-y-2">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="text-foreground">
                  Extraindo ({progress.current}/{progress.total}): <strong>{progress.moduleLabel}</strong>
                </span>
                <span className="text-muted-foreground tabular-nums">
                  {progress.totalRegistros.toLocaleString("pt-BR")} registros coletados
                </span>
              </div>
              <Progress value={progressPct} className="h-2" />
            </div>
          )}
        </CardHeader>

        {/* Filtro de Período */}
        <CardContent className="border-t pt-4 space-y-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Período dos Registros Transacionais (Chamados, Compras, Vistorias, Reservas, Logs)
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS_PERIODO.map((p) => (
                  <Button
                    key={p.id}
                    type="button"
                    size="sm"
                    variant={presetPeriodo === p.id ? "default" : "outline"}
                    onClick={() => handleSelectPreset(p.id)}
                    className="h-8 text-xs"
                  >
                    {p.label}
                  </Button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Cadastros base (Colaboradores, Equipamentos, Centros de Custo, Salas, Ramais) sempre vão completos para preservar os relacionamentos no Power BI.
              </p>
            </div>

            {presetPeriodo === "custom" && (
              <div className="flex items-center gap-2">
                <div>
                  <Label className="text-xs text-muted-foreground">De</Label>
                  <Input
                    type="date"
                    value={dataInicio}
                    onChange={(e) => setDataInicio(e.target.value)}
                    className="h-8 text-xs w-36"
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Até</Label>
                  <Input
                    type="date"
                    value={dataFim}
                    onChange={(e) => setDataFim(e.target.value)}
                    className="h-8 text-xs w-36"
                  />
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Seleção de Módulos */}
      <Card>
        <CardHeader className="pb-3 border-b flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="text-base">
              Módulos e Tabelas Incluídos ({selectedIds.length} de {MODULOS_BI.length})
            </CardTitle>
            <CardDescription className="text-xs">
              Por padrão, absolutamente todos os dados estão selecionados. Desmarque apenas o que não quiser levar para o relatório.
            </CardDescription>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={handleToggleAll} className="text-xs shrink-0">
            {todosSelecionados ? "Desmarcar todos" : "Selecionar todos"}
          </Button>
        </CardHeader>

        <CardContent className="pt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          {modulosPorGrupo.map((grupo) => {
            const idsGrupo = grupo.modulos.map((m) => m.id);
            const qtdSel = idsGrupo.filter((id) => selectedIds.includes(id)).length;
            const tudoMarcado = qtdSel === idsGrupo.length;

            return (
              <div key={grupo.id} className="border rounded-xl p-4 bg-muted/20 space-y-3">
                <div className="flex items-center justify-between border-b pb-2">
                  <label className="flex items-center gap-2 text-left font-semibold text-sm text-foreground hover:text-indigo-600 transition-colors cursor-pointer">
                    <Checkbox
                      checked={tudoMarcado}
                      onCheckedChange={() => handleToggleGrupo(grupo.modulos)}
                      aria-label={`Alternar grupo ${grupo.label}`}
                    />
                    <span>{grupo.label}</span>
                  </label>
                  <Badge variant="secondary" className="text-[11px] tabular-nums">
                    {qtdSel}/{idsGrupo.length}
                  </Badge>
                </div>

                <div className="space-y-2">
                  {grupo.modulos.map((mod) => {
                    const checked = selectedIds.includes(mod.id);
                    return (
                      <label
                        key={mod.id}
                        className="flex items-start gap-2.5 cursor-pointer rounded-md p-1.5 hover:bg-muted/50 transition-colors"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => handleToggleModulo(mod.id)}
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium text-foreground">{mod.label}</span>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                              {mod.sheetName}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground leading-snug">{mod.description}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Resultado da Última Extração */}
      {ultimoResultado && (
        <Card className="border-emerald-200 dark:border-emerald-900/60">
          <CardHeader className="pb-3 border-b">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <CardTitle className="text-base">
                    Resumo da Extração: {ultimoResultado.fileName}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {ultimoResultado.totalRegistros.toLocaleString("pt-BR")} registros distribuídos em {ultimoResultado.totalAbas} abas.
                  </CardDescription>
                </div>
              </div>
              {ultimoResultado.erros.length > 0 && (
                <Badge variant="destructive" className="gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {ultimoResultado.erros.length} falha(s)
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-96 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="text-xs">Aba no Arquivo</TableHead>
                    <TableHead className="text-xs">Módulo</TableHead>
                    <TableHead className="text-xs">Tabela / View Origem</TableHead>
                    <TableHead className="text-xs text-right">Registros</TableHead>
                    <TableHead className="text-xs">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ultimoResultado.resumo.map((item, idx) => (
                    <TableRow key={`${item.aba_excel}-${idx}`}>
                      <TableCell className="font-mono text-xs font-medium">{item.aba_excel}</TableCell>
                      <TableCell className="text-xs">{item.modulo}</TableCell>
                      <TableCell className="font-mono text-[11px] text-muted-foreground">{item.tabela_origem}</TableCell>
                      <TableCell className="text-xs text-right font-semibold tabular-nums">
                        {item.registros.toLocaleString("pt-BR")}
                      </TableCell>
                      <TableCell className="text-xs">
                        {item.status === "OK" && (
                          <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px]">
                            OK
                          </Badge>
                        )}
                        {item.status === "Vazia" && (
                          <Badge variant="outline" className="text-muted-foreground text-[11px]">
                            Vazia
                          </Badge>
                        )}
                        {item.status === "Erro" && (
                          <Badge variant="destructive" className="text-[11px]" title={item.detalhe || ""}>
                            Erro
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Guia de Relacionamentos para Power BI */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Link2 className="w-4 h-4 text-indigo-600" />
            Guia Rápido de Importação e Relacionamentos no Power BI
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground space-y-2">
          <p>
            No Power BI Desktop, clique em <strong className="text-foreground">Obter Dados → Pasta de Trabalho do Excel</strong>,
            selecione o arquivo baixado e marque todas as abas desejadas. Em <strong className="text-foreground">Modelagem</strong>, use as chaves abaixo:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
            <div className="p-2 rounded bg-muted/40 border">
              Chamados_TI[id] → Chamados_TI_Chat[chamado_id] / Chamados_TI_Hist[chamado_id]
            </div>
            <div className="p-2 rounded bg-muted/40 border">
              Chamados_Facilities[id] → Facilities_Hist[chamado_facilities_id]
            </div>
            <div className="p-2 rounded bg-muted/40 border">
              Requisicoes_Compra[id] → Requisicoes_Hist[requisicao_id]
            </div>
            <div className="p-2 rounded bg-muted/40 border">
              Centros_Custo[codigo] → Requisicoes_Compra[centro_custo_codigo]
            </div>
            <div className="p-2 rounded bg-muted/40 border">
              Colaboradores[id] → Patrimonio_Consolidado[colaborador_id] / Requisicoes_Compra[colaborador_id]
            </div>
            <div className="p-2 rounded bg-muted/40 border">
              Salas[id] → Agendamentos_Salas[sala_id] &nbsp;|&nbsp; Projetos_Internos[id] → Projetos_Chat[projeto_id]
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
