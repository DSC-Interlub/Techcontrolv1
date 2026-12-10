import React, { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import {
  Sparkles,
  Copy,
  Check,
  RefreshCw,
  KeyRound,
  Download,
  ShieldCheck,
  Eye,
  EyeOff,
  FileCode2,
  FileSpreadsheet,
  Code2,
  Loader2,
  Trash2,
  Clock,
  FolderArchive
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/components/ui/use-toast";
import {
  gerarScriptTMDL,
  gerarScriptPowerQueryM,
  listarMedidasDAX
} from "../../../shared/biStarSchema";
import { gerarZipProjetoPowerBI } from "../../../shared/pbipGenerator";
import { executarExtracaoStarSchemaBI } from "@/utils/exportarDadosBI";

function downloadBlobFile(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function downloadTextFile(filename, content) {
  downloadBlobFile(filename, new Blob([content], { type: "text/plain;charset=utf-8" }));
}

const TTL_OPTIONS = [
  { value: "15", label: "15 minutos" },
  { value: "30", label: "30 minutos" },
  { value: "60", label: "1 hora (Recomendado)" },
  { value: "240", label: "4 horas" },
  { value: "720", label: "12 horas" },
  { value: "1440", label: "24 horas (Mínimo consumo)" }
];

export default function ConexaoPowerBIAutomatica() {
  const { toast } = useToast();

  const [loadingStatus, setLoadingStatus] = useState(true);
  const [busyAction, setBusyAction] = useState(null);
  const [statusData, setStatusData] = useState(null);
  const [showToken, setShowToken] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const [exportingModelado, setExportingModelado] = useState(false);
  const [modalCodigo, setModalCodigo] = useState(null); // 'tmdl' | 'm' | 'dax' | null

  const apiEndpointBase = typeof window !== "undefined"
    ? `${window.location.origin}/api/biExport`
    : "https://techcontrol.site/api/biExport";

  const fullPowerBiUrl = statusData?.token
    ? `${apiEndpointBase}?token=${statusData.token}`
    : "";

  const getAuthHeaders = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const accessToken = data?.session?.access_token;
    return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
  }, []);

  const carregarStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch("/api/biExport?action=status", {
        headers,
        cache: "no-store"
      });
      if (!resp.ok) {
        setStatusData(null);
        return;
      }
      const data = await resp.json();
      setStatusData(data);
    } catch {
      setStatusData(null);
    } finally {
      setLoadingStatus(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    carregarStatus();
  }, [carregarStatus]);

  const executarAcaoApi = async (action, extraBody = {}, successTitle = "Configuração atualizada") => {
    setBusyAction(action);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch("/api/biExport", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...headers
        },
        body: JSON.stringify({ action, ...extraBody })
      });
      const json = await resp.json();
      if (!resp.ok) {
        throw new Error(json?.error || "Erro ao comunicar com a API BI");
      }
      setStatusData(json);
      toast({ title: successTitle });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Falha na ação Power BI",
        description: err?.message || "Erro inesperado."
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopiar = async (id, text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
      toast({ title: `${label} copiado` });
    } catch {
      toast({ variant: "destructive", title: "Não foi possível copiar automaticamente" });
    }
  };

  const handleBaixarExcelModelado = async () => {
    setExportingModelado(true);
    try {
      const res = await executarExtracaoStarSchemaBI();
      const limpo = res.resumoLimpeza || {};
      const removidos =
        (limpo.colaboradores_teste_removidos || 0) +
        (limpo.chamados_teste_removidos || 0) +
        (limpo.reservas_teste_removidos || 0) +
        (limpo.agendamentos_teste_removidos || 0);

      toast({
        title: "Excel Star Schema pronto para Power BI",
        description: `${res.totalRegistros.toLocaleString("pt-BR")} registros em ${res.totalAbas} tabelas modeladas (${removidos} registros de teste filtrados).`
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Erro ao gerar Excel modelado",
        description: err?.message || "Tente novamente."
      });
    } finally {
      setExportingModelado(false);
    }
  };

  const handleBaixarProjetoPbipZip = () => {
    try {
      const zipBytes = gerarZipProjetoPowerBI({
        apiBaseUrl: apiEndpointBase,
        token: statusData?.token || "SEU_TOKEN_AQUI"
      });
      downloadBlobFile(
        "TechControl_PowerBI_Pronto.zip",
        new Blob([zipBytes], { type: "application/zip" })
      );
      toast({
        title: "Projeto Power BI completo (.zip) baixado!",
        description: "Extraia a pasta, abra TechControl_BI.pbip e clique em Atualizar."
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Erro ao gerar projeto .pbip",
        description: err?.message || "Tente novamente."
      });
    }
  };

  const tmdlCode = gerarScriptTMDL(apiEndpointBase, statusData?.token || "SEU_TOKEN_AQUI");
  const powerQueryCode = gerarScriptPowerQueryM(apiEndpointBase, statusData?.token || "SEU_TOKEN_AQUI");
  const medidasDax = listarMedidasDAX();

  const cacheInfo = statusData?.cache;

  return (
    <>
      <Card className="border-emerald-300/80 dark:border-emerald-900/60 bg-gradient-to-br from-emerald-50/50 via-background to-indigo-50/40 dark:from-emerald-950/20 dark:via-background dark:to-indigo-950/20 shadow-sm">
        <CardHeader className="pb-4 border-b">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                  <Sparkles className="w-3.5 h-3.5 mr-1" />
                  Power BI Automático (Ao Vivo)
                </Badge>
                <Badge variant="outline" className="text-xs gap-1 bg-background">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Protegido por Cache Anti-Sobrecarga Supabase
                </Badge>
              </div>
              <CardTitle className="text-lg sm:text-xl text-foreground">
                Modelo Star Schema Pronto + Atualização Automática via Web
              </CardTitle>
              <CardDescription className="text-sm max-w-3xl">
                Em vez de tratar 35 planilhas toda semana, conecte o Power BI Desktop uma única vez ao endpoint seguro abaixo.
                Os dados já chegam limpos (sem linhas de teste, com datas tratadas, áreas/terceiros padronizados,{" "}
                <code className="font-mono text-xs">dCalendario</code> e 35 medidas DAX).
              </CardDescription>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                disabled={exportingModelado}
                onClick={handleBaixarExcelModelado}
                className="gap-2 bg-background font-medium"
              >
                {exportingModelado ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Modelando Excel...
                  </>
                ) : (
                  <>
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    Excel Modelado (BI-Ready)
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-5 space-y-5">
          {/* Bloco de proteção Supabase */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-lg border bg-background/80 p-3 space-y-1">
              <div className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-indigo-600" />
                Janela de Cache (Proteção Supabase)
              </div>
              <div className="flex items-center gap-2 pt-0.5">
                <Select
                  value={String(statusData?.ttl_minutos || 60)}
                  disabled={loadingStatus || busyAction === "configurar" || !statusData}
                  onValueChange={(val) =>
                    executarAcaoApi("configurar", { ttl_minutos: Number(val) }, "Janela de cache atualizada")
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TTL_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value} className="text-xs">
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Cliques repetidos no Power BI usam o snapshot cacheado sem reconsultar o banco.
              </p>
            </div>

            <div className="rounded-lg border bg-background/80 p-3 space-y-1">
              <div className="text-xs font-medium text-muted-foreground">Último Snapshot Gerado</div>
              <div className="text-sm font-semibold text-foreground tabular-nums">
                {cacheInfo?.disponivel
                  ? `${cacheInfo.total_registros?.toLocaleString("pt-BR")} linhas (${cacheInfo.tamanho_kb} KB)`
                  : "Aguardando 1ª coleta"}
              </div>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {cacheInfo?.disponivel && cacheInfo.gerado_em
                  ? `Gerado em ${new Date(cacheInfo.gerado_em).toLocaleString("pt-BR")} · ~${cacheInfo.queries_supabase_executadas} queries na coleta`
                  : "Cada renovação faz ~14 queries leves (~1 MB) e fica em cache."}
              </p>
            </div>

            <div className="rounded-lg border bg-background/80 p-3 space-y-1">
              <div className="text-xs font-medium text-muted-foreground">Consumo Poupado pelo Cache</div>
              <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {(cacheInfo?.queries_economizadas || 0).toLocaleString("pt-BR")} queries evitadas
              </div>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {cacheInfo?.cache_hits || 0} leituras servidas diretamente da memória/snapshot.
              </p>
            </div>
          </div>

          {/* Token & URL */}
          <div className="rounded-xl border bg-background p-4 space-y-3">
            {loadingStatus ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" />
                Verificando configuração da conexão Power BI...
              </div>
            ) : !statusData?.configurado ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Gere seu Token Secreto para conectar o Power BI Desktop
                  </p>
                  <p className="text-xs text-muted-foreground">
                    O acesso aos dados é bloqueado sem token. Você pode revogar ou trocar a chave a qualquer momento.
                  </p>
                </div>
                <Button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => executarAcaoApi("gerar_token", {}, "Link automático do Power BI gerado!")}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 shrink-0"
                >
                  {busyAction === "gerar_token" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <KeyRound className="w-4 h-4" />
                  )}
                  Gerar Link Automático
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-end gap-2">
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs font-semibold text-muted-foreground">
                      Endpoint Automático do Power BI (URL com Token)
                    </Label>
                    <div className="flex gap-1.5">
                      <Input
                        readOnly
                        type={showToken ? "text" : "password"}
                        value={fullPowerBiUrl}
                        aria-label="URL da API Power BI"
                        className="font-mono text-xs h-9"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-9 w-9 shrink-0"
                        onClick={() => setShowToken((v) => !v)}
                        title={showToken ? "Ocultar token" : "Mostrar token"}
                      >
                        {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-9 gap-1.5 shrink-0 text-xs"
                        onClick={() => handleCopiar("url", fullPowerBiUrl, "Link Power BI")}
                      >
                        {copiedId === "url" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        Copiar URL
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={Boolean(busyAction)}
                      onClick={() => executarAcaoApi("atualizar_cache", {}, "Cache BI atualizado com sucesso")}
                      className="h-9 gap-1.5 text-xs"
                    >
                      {busyAction === "atualizar_cache" ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" />
                      )}
                      Atualizar Cache Agora
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={Boolean(busyAction)}
                      onClick={() => executarAcaoApi("gerar_token", {}, "Novo token gerado (link antigo invalidado)")}
                      className="h-9 gap-1.5 text-xs"
                      title="Gerar novo token e invalidar o anterior"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Trocar Token
                    </Button>
                    {!statusData.usando_env_token && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={Boolean(busyAction)}
                        onClick={() => executarAcaoApi("revogar_token", {}, "Token revogado")}
                        className="h-9 gap-1 text-xs text-destructive hover:text-destructive"
                        title="Desativar acesso via API"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                {/* Botões do Kit Pronto Power BI */}
                <div className="pt-3 border-t flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="text-xs text-muted-foreground space-y-0.5">
                    <div>
                      <strong className="text-foreground">Mais fácil (tudo pronto com 7 abas e gráficos):</strong> baixe o{" "}
                      <strong className="text-foreground">Projeto Power BI Completo (.zip)</strong> → extraia a pasta → dê dois cliques em{" "}
                      <code className="font-mono text-[11px]">TechControl_BI.pbip</code> → clique em{" "}
                      <strong className="text-foreground">Atualizar</strong>.
                    </div>
                    <div className="text-[11px]">
                      Ou use apenas o script <code className="font-mono">.tmdl</code> / Power Query M se preferir montar em um arquivo em branco.
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleBaixarProjetoPbipZip}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-1.5 text-xs shadow-sm"
                    >
                      <FolderArchive className="w-3.5 h-3.5" />
                      Baixar Projeto Power BI Pronto (.zip)
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => downloadTextFile("TechControl_Modelo_Completo.tmdl", tmdlCode)}
                      className="gap-1.5 text-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Baixar Script TMDL (.tmdl)
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleCopiar("tmdl", tmdlCode, "Script TMDL completo")}
                      className="gap-1.5 text-xs"
                    >
                      {copiedId === "tmdl" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <FileCode2 className="w-3.5 h-3.5" />}
                      Copiar TMDL
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setModalCodigo("m")}
                      className="gap-1.5 text-xs"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      Power Query M / Medidas DAX
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Modal para visualizar Power Query M e lista de Medidas DAX */}
      <Dialog open={Boolean(modalCodigo)} onOpenChange={(open) => !open && setModalCodigo(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center justify-between gap-2">
              <span>
                {modalCodigo === "m"
                  ? "Consultas Power Query (M) — Alternativa para versões sem TMDL View"
                  : modalCodigo === "dax"
                  ? `Medidas DAX Prontas (${medidasDax.length} KPIs)`
                  : "Script Completo TMDL"}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              Já configurado com a URL da sua API, limpeza de registros de teste e tipagem regional segura.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap gap-2 pb-2 border-b">
            <Button
              type="button"
              size="sm"
              variant={modalCodigo === "tmdl" ? "default" : "outline"}
              onClick={() => setModalCodigo("tmdl")}
              className="text-xs"
            >
              TMDL Completo (Tudo de uma vez)
            </Button>
            <Button
              type="button"
              size="sm"
              variant={modalCodigo === "m" ? "default" : "outline"}
              onClick={() => setModalCodigo("m")}
              className="text-xs"
            >
              Power Query (M)
            </Button>
            <Button
              type="button"
              size="sm"
              variant={modalCodigo === "dax" ? "default" : "outline"}
              onClick={() => setModalCodigo("dax")}
              className="text-xs"
            >
              Lista de Medidas DAX ({medidasDax.length})
            </Button>

            <div className="ml-auto flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="text-xs gap-1.5"
                onClick={() => {
                  const content =
                    modalCodigo === "tmdl"
                      ? tmdlCode
                      : modalCodigo === "m"
                      ? powerQueryCode
                      : medidasDax.map((m) => `// Tabela: ${m.tabela}\n${m.name} = ${m.expr}`).join("\n\n");
                  handleCopiar("modal", content, "Código");
                }}
              >
                <Copy className="w-3.5 h-3.5" />
                Copiar Tudo
              </Button>
              {modalCodigo === "m" && (
                <Button
                  type="button"
                  size="sm"
                  className="text-xs gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white"
                  onClick={() => downloadTextFile("TechControl_PowerQuery_M.pq", powerQueryCode)}
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar .pq
                </Button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {modalCodigo === "dax" ? (
              <div className="space-y-2 py-2">
                {medidasDax.map((m) => (
                  <div key={`${m.tabela}-${m.name}`} className="p-2.5 rounded-lg border bg-muted/30 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="font-mono text-[10px]">{m.tabela}</Badge>
                        <span className="text-xs font-semibold text-foreground">{m.name}</span>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 text-[11px] gap-1"
                        onClick={() => handleCopiar(m.name, `${m.name} = ${m.expr}`, m.name)}
                      >
                        <Copy className="w-3 h-3" />
                        Copiar
                      </Button>
                    </div>
                    <pre className="text-[11px] font-mono text-muted-foreground whitespace-pre-wrap break-all">
                      {m.name} = {m.expr}
                    </pre>
                  </div>
                ))}
              </div>
            ) : (
              <pre className="p-3 rounded-lg bg-muted/40 border font-mono text-[11px] whitespace-pre overflow-x-auto">
                {modalCodigo === "tmdl" ? tmdlCode : powerQueryCode}
              </pre>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
