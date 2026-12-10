/**
 * Motor compartilhado de modelagem Star Schema ("BI-Ready") do TechControl.
 * Usado tanto pela API ao vivo (/api/biExport) quanto pela exportação Excel modelada (/Resumo),
 * além de gerar os scripts Power Query M e TMDL (modelo + relacionamentos + medidas DAX) para Power BI.
 *
 * Módulo ESM puro: sem dependências de DOM ou Node-specific APIs.
 */

const BR_TZ = "America/Sao_Paulo";

function asArray(val) {
  if (Array.isArray(val)) return val;
  if (typeof val === "string" && val.trim().startsWith("[")) {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function cleanStr(val) {
  if (val === undefined || val === null) return null;
  const s = String(val).trim();
  return s === "" ? null : s;
}

function toNumber(val) {
  if (val === undefined || val === null || val === "") return null;
  if (typeof val === "number") return Number.isFinite(val) ? val : null;
  const n = Number(String(val).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function toInt(val) {
  const n = toNumber(val);
  return n === null ? null : Math.round(n);
}

function toBool(val) {
  if (typeof val === "boolean") return val;
  if (typeof val === "string") {
    const low = val.trim().toLowerCase();
    if (["true", "sim", "1", "s"].includes(low)) return true;
    if (["false", "não", "nao", "0", "n"].includes(low)) return false;
  }
  if (typeof val === "number") return val !== 0;
  return null;
}

/**
 * Converte string/ISO timestamp para YYYY-MM-DD no fuso de Brasília,
 * preservando datas puras YYYY-MM-DD sem deslocamento UTC.
 */
export function toDateOnly(val) {
  if (!val) return null;
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return null;
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: BR_TZ,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(val);
    } catch {
      return val.toISOString().slice(0, 10);
    }
  }
  const s = String(val).trim();
  if (!s) return null;
  const bareMatch = s.match(/^(\d{4}-\d{2}-\d{2})$/);
  if (bareMatch) return bareMatch[1];

  // Se vier formato DD/MM/AAAA
  const brMatch = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (brMatch) return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;

  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: BR_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function diffDays(dateStrStart, dateStrEnd) {
  const a = toDateOnly(dateStrStart);
  const b = toDateOnly(dateStrEnd);
  if (!a || !b) return null;
  const da = new Date(`${a}T00:00:00Z`);
  const db = new Date(`${b}T00:00:00Z`);
  return Math.round((db.getTime() - da.getTime()) / (1000 * 60 * 60 * 24));
}

function diffHoursDateTime(startVal, endVal) {
  if (!startVal || !endVal) return null;
  const a = new Date(startVal);
  const b = new Date(endVal);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  return Number(((b.getTime() - a.getTime()) / (1000 * 60 * 60)).toFixed(2));
}

function diffHoursTimeOnly(dateStr, timeStart, timeEnd) {
  const d = toDateOnly(dateStr);
  const ts = cleanStr(timeStart);
  const te = cleanStr(timeEnd);
  if (!d || !ts || !te) return null;
  const a = new Date(`${d}T${ts.length === 5 ? `${ts}:00` : ts}`);
  const b = new Date(`${d}T${te.length === 5 ? `${te}:00` : te}`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  const h = (b.getTime() - a.getTime()) / (1000 * 60 * 60);
  return h >= 0 ? Number(h.toFixed(2)) : null;
}

/**
 * Identifica registros de teste/automação para não poluir indicadores executivos.
 */
export function isTestRecord(...fields) {
  const joined = fields
    .filter((f) => f !== undefined && f !== null)
    .map((f) => String(f).trim().toLowerCase())
    .join(" ");
  if (!joined) return false;
  if (joined.includes("playwright")) return true;
  if (/\bteste\b|\bteste\d+\b|^teste|teste_realtime/.test(joined)) return true;
  return false;
}

export function normalizarArea(val) {
  const s = cleanStr(val);
  if (!s) return "Não informada";
  const low = s.toLowerCase();
  if (low === "suplly chain" || low === "supply chain") return "Supply Chain";
  if (low === "aprendiz1" || low === "aprendiz") return "Aprendiz";
  if (low === "dsc" || low === "data science") return "Data Science";
  if (low === "teste") return "Teste";
  return s;
}

export function normalizarEmpresaTerceira(val) {
  const s = cleanStr(val);
  if (!s) return null;
  const low = s.toLowerCase();
  if (low === "tecnocomp") return "TecnoComp";
  if (low === "infolaser") return "InfoLaser";
  if (low === "powerone") return "PowerOne";
  if (low === "smartone") return "SmartOne";
  if (/^\d+$/.test(s)) return "Código/Não identificado";
  return s;
}

/**
 * Corrige casos raros em que cotacao_valor foi digitado com separador de milhar virando decimal
 * (ex: 1.112 quando cotacao_comentario diz "R$ 1.112,00", ou 1.3 com "R$ 1.300,00").
 */
function resolverValorCotacaoBI(valorRaw, comentario) {
  const num = toNumber(valorRaw);
  if (num === null) return { valor: null, ajustado: false };
  const com = cleanStr(comentario);
  if (num > 0 && num < 50 && com) {
    const match = com.match(/R\$\s*([\d.]+,\d{2})/i);
    if (match) {
      const parsedCom = Number(match[1].replace(/\./g, "").replace(",", "."));
      if (Number.isFinite(parsedCom) && parsedCom >= 100) {
        const razao = parsedCom / num;
        if (Math.abs(razao - 1000) < 2) {
          return { valor: Number(parsedCom.toFixed(2)), ajustado: true };
        }
      }
    }
  }
  return { valor: Number(num.toFixed(2)), ajustado: false };
}

function extrairRamGb(memoriaStr) {
  const s = cleanStr(memoriaStr);
  if (!s) return null;
  const m = s.match(/(\d+(?:[.,]\d+)?)/);
  return m ? Number(m[1].replace(",", ".")) : null;
}

function limparVersaoWindows(versaoStr) {
  const s = cleanStr(versaoStr);
  if (!s) return null;
  const parte = s.split("|")[0]?.trim();
  if (!parte) return null;
  if (parte.includes("Windows 11")) return "Windows 11";
  if (parte.includes("Windows 10")) return "Windows 10";
  return parte.slice(0, 60);
}

/**
 * Gera tabela dCalendario cobrindo o intervalo válido das datas do sistema.
 */
function buildCalendario(minDateStr, maxDateStr) {
  const hojeStr = toDateOnly(new Date());
  const hojeYear = Number((hojeStr || "2026-12-31").slice(0, 4));
  const rawMinYear = minDateStr && minDateStr >= "2020-01-01" ? Number(minDateStr.slice(0, 4)) : hojeYear;
  const minYear = Math.min(rawMinYear, hojeYear);
  const rawMaxYear = maxDateStr && maxDateStr <= `${hojeYear + 1}-03-31` ? Number(maxDateStr.slice(0, 4)) : hojeYear;
  const maxYear = Math.max(hojeYear, Math.min(rawMaxYear, hojeYear + 1));

  const minValid = `${minYear}-01-01`;
  const maxValid = `${maxYear}-12-31`;

  const meses = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  const diasSemana = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  const out = [];
  const cur = new Date(`${minValid}T00:00:00Z`);
  const end = new Date(`${maxValid}T00:00:00Z`);

  while (cur <= end) {
    const iso = cur.toISOString().slice(0, 10);
    const ano = cur.getUTCFullYear();
    const mesNum = cur.getUTCMonth() + 1;
    const dow = cur.getUTCDay(); // 0=Dom..6=Sab
    const startOfYear = new Date(Date.UTC(ano, 0, 1));
    const dayOfYear = Math.floor((cur.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    const semanaAno = Math.ceil(dayOfYear / 7);

    out.push({
      data: iso,
      ano,
      mes_num: mesNum,
      mes_nome: meses[mesNum - 1],
      mes_ano: `${meses[mesNum - 1]}/${String(ano).slice(-2)}`,
      mes_ano_ordem: ano * 100 + mesNum,
      trimestre: `T${Math.ceil(mesNum / 3)}/${ano}`,
      semana_ano: semanaAno,
      dia_semana_num: dow === 0 ? 7 : dow,
      dia_semana: diasSemana[dow],
      eh_dia_util: dow >= 1 && dow <= 5
    });

    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

/**
 * Definição declarativa das 15 tabelas do modelo Star Schema (ordem, tipos e formatação).
 */
export const BI_TABLE_SCHEMAS = [
  {
    name: "dCalendario",
    kind: "dim",
    label: "Calendário",
    columns: [
      { name: "data", type: "dateTime", formatString: "dd/MM/yyyy", isKey: true, summarizeBy: "none" },
      { name: "ano", type: "int64", formatString: "0", summarizeBy: "none" },
      { name: "mes_num", type: "int64", formatString: "0", summarizeBy: "none" },
      { name: "mes_nome", type: "string", sortByColumn: "mes_num" },
      { name: "mes_ano", type: "string", sortByColumn: "mes_ano_ordem" },
      { name: "mes_ano_ordem", type: "int64", formatString: "0", summarizeBy: "none" },
      { name: "trimestre", type: "string" },
      { name: "semana_ano", type: "int64", formatString: "0", summarizeBy: "none" },
      { name: "dia_semana_num", type: "int64", formatString: "0", summarizeBy: "none" },
      { name: "dia_semana", type: "string", sortByColumn: "dia_semana_num" },
      { name: "eh_dia_util", type: "boolean" }
    ]
  },
  {
    name: "dColaboradores",
    kind: "dim",
    label: "Colaboradores",
    columns: [
      { name: "id", type: "string", isKey: true },
      { name: "nome_completo", type: "string" },
      { name: "email", type: "string" },
      { name: "area", type: "string" },
      { name: "area_original", type: "string" },
      { name: "cargo", type: "string" },
      { name: "tipo_funcionario", type: "string" },
      { name: "local_trabalho", type: "string" },
      { name: "status", type: "string" },
      { name: "eh_ativo", type: "boolean" },
      { name: "eh_comprador", type: "boolean" },
      { name: "eh_diretor", type: "boolean" },
      { name: "eh_facilities", type: "boolean" },
      { name: "data_admissao", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "data_desligamento", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" }
    ]
  },
  {
    name: "dCentrosCusto",
    kind: "dim",
    label: "Centros de Custo",
    columns: [
      { name: "codigo", type: "string", isKey: true },
      { name: "id", type: "string" },
      { name: "nome", type: "string" },
      { name: "codigo_nome", type: "string" },
      { name: "ativo", type: "boolean" }
    ]
  },
  {
    name: "dAtivosTI",
    kind: "dim",
    label: "Ativos de TI & Conformidade",
    columns: [
      { name: "id", type: "string", isKey: true },
      { name: "tipo", type: "string" },
      { name: "etiqueta_interna", type: "string" },
      { name: "maquina", type: "string" },
      { name: "marca", type: "string" },
      { name: "modelo", type: "string" },
      { name: "status", type: "string" },
      { name: "colaborador_id", type: "string" },
      { name: "colaborador_nome", type: "string" },
      { name: "colaborador_area", type: "string" },
      { name: "usuario_atual", type: "string" },
      { name: "valor_aquisicao", type: "double", formatString: "R$ #,##0.00" },
      { name: "data_aquisicao", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "antivirus", type: "string" },
      { name: "tem_antivirus", type: "boolean" },
      { name: "status_formatacao", type: "string" },
      { name: "status_vida_util", type: "string" },
      { name: "fora_vida_util", type: "boolean" }
    ]
  },
  {
    name: "dSalas",
    kind: "dim",
    label: "Salas",
    columns: [
      { name: "id", type: "string", isKey: true },
      { name: "nome", type: "string" },
      { name: "capacidade", type: "int64", formatString: "#,##0", summarizeBy: "none" },
      { name: "ativo", type: "boolean" }
    ]
  },
  {
    name: "fChamadosTI",
    kind: "fact",
    label: "Chamados de TI",
    columns: [
      { name: "id", type: "string", isKey: true },
      { name: "numero_chamado", type: "string" },
      { name: "data_abertura_date", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "data_conclusao_date", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "colaborador_id", type: "string" },
      { name: "solicitante_nome", type: "string" },
      { name: "solicitante_email", type: "string" },
      { name: "solicitante_area", type: "string" },
      { name: "tipo_solicitacao", type: "string" },
      { name: "subtipo_detalhe", type: "string" },
      { name: "titulo_chamado", type: "string" },
      { name: "urgencia", type: "string" },
      { name: "status", type: "string" },
      { name: "eh_resolvido", type: "boolean" },
      { name: "responsavel", type: "string" },
      { name: "tipo_resolucao", type: "string" },
      { name: "tempo_resolucao_horas", type: "double", formatString: "#,##0.00" },
      { name: "tempo_util_horas", type: "double", formatString: "#,##0.00" },
      { name: "terceiro_envolvido", type: "boolean" },
      { name: "terceiro_empresa", type: "string" },
      { name: "terceiro_dias", type: "double", formatString: "#,##0.0" },
      { name: "avaliacao_nota_geral", type: "double", formatString: "0.00" },
      { name: "avaliacao_tempo_resolucao", type: "double", formatString: "0.00" },
      { name: "avaliacao_qualidade_atendimento", type: "double", formatString: "0.00" },
      { name: "avaliacao_qualidade_solucao", type: "double", formatString: "0.00" },
      { name: "avaliacao_comunicacao", type: "double", formatString: "0.00" },
      { name: "qtd_interacoes", type: "int64", formatString: "#,##0" }
    ]
  },
  {
    name: "fChamadosFacilities",
    kind: "fact",
    label: "Chamados Facilities",
    columns: [
      { name: "id", type: "string", isKey: true },
      { name: "numero_solicitacao", type: "string" },
      { name: "data_abertura_date", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "data_conclusao_date", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "colaborador_id", type: "string" },
      { name: "solicitante_nome", type: "string" },
      { name: "area_departamento", type: "string" },
      { name: "local_ocorrencia", type: "string" },
      { name: "tipo_servico", type: "string" },
      { name: "prioridade", type: "string" },
      { name: "status", type: "string" },
      { name: "eh_concluido", type: "boolean" },
      { name: "fornecedor_nome", type: "string" },
      { name: "orcamento_valor", type: "double", formatString: "R$ #,##0.00" },
      { name: "tempo_resolucao_horas", type: "double", formatString: "#,##0.00" },
      { name: "avaliacao_nota_geral", type: "double", formatString: "0.00" },
      { name: "qtd_eventos", type: "int64", formatString: "#,##0" }
    ]
  },
  {
    name: "fRequisicoesCompra",
    kind: "fact",
    label: "Requisições de Compra",
    columns: [
      { name: "id", type: "string", isKey: true },
      { name: "numero_requisicao", type: "string" },
      { name: "data_abertura_date", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "aprovada_em_date", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "entrega_data_date", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "previsao_entrega_date", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "colaborador_id", type: "string" },
      { name: "colaborador_nome", type: "string" },
      { name: "colaborador_area", type: "string" },
      { name: "centro_custo_codigo", type: "string" },
      { name: "item", type: "string" },
      { name: "material", type: "string" },
      { name: "quantidade", type: "double", formatString: "#,##0.##" },
      { name: "unidade_medida", type: "string" },
      { name: "urgencia", type: "string" },
      { name: "status", type: "string" },
      { name: "etapa_compra", type: "string" },
      { name: "sap_pedido_numero", type: "string" },
      { name: "cotacao_fornecedor", type: "string" },
      { name: "cotacao_comprador_nome", type: "string" },
      { name: "cotacao_valor", type: "double", formatString: "R$ #,##0.00" },
      { name: "cotacao_valor_original", type: "double", formatString: "R$ #,##0.00" },
      { name: "cotacao_valor_ajustado_escala", type: "boolean" },
      { name: "lead_time_aprovacao_dias", type: "int64", formatString: "#,##0" },
      { name: "lead_time_entrega_dias", type: "int64", formatString: "#,##0" }
    ]
  },
  {
    name: "fRequisicoesHistorico",
    kind: "fact",
    label: "Histórico de Requisições",
    columns: [
      { name: "chave_evento", type: "string", isKey: true },
      { name: "requisicao_id", type: "string" },
      { name: "numero_requisicao", type: "string" },
      { name: "ordem", type: "int64", formatString: "0", summarizeBy: "none" },
      { name: "data_evento_date", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "tipo", type: "string" },
      { name: "titulo", type: "string" },
      { name: "usuario", type: "string" }
    ]
  },
  {
    name: "fVistoriasTI",
    kind: "fact",
    label: "Vistorias de Equipamentos",
    columns: [
      { name: "id", type: "string", isKey: true },
      { name: "numero_avaliacao", type: "string" },
      { name: "data_avaliacao_date", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "equipamento_id", type: "string" },
      { name: "equipamento_nome", type: "string" },
      { name: "usuario_equipamento", type: "string" },
      { name: "avaliador", type: "string" },
      { name: "ram_gb", type: "double", formatString: "#,##0" },
      { name: "tipo_armazenamento", type: "string" },
      { name: "versao_windows_limpa", type: "string" },
      { name: "desempenho", type: "string" },
      { name: "classificacao", type: "string" },
      { name: "pontuacao_total", type: "double", formatString: "#,##0.0" },
      { name: "satisfacao", type: "double", formatString: "0.0" },
      { name: "tempo_uso_anos", type: "double", formatString: "0.0" },
      { name: "qtd_problemas", type: "int64", formatString: "#,##0" }
    ]
  },
  {
    name: "fTarefasManutencao",
    kind: "fact",
    label: "Tarefas de Manutenção TI",
    columns: [
      { name: "id", type: "string", isKey: true },
      { name: "data_criacao_date", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "equipamento_id", type: "string" },
      { name: "avaliacao_id", type: "string" },
      { name: "descricao", type: "string" },
      { name: "origem", type: "string" },
      { name: "status", type: "string" },
      { name: "eh_pendente", type: "boolean" }
    ]
  },
  {
    name: "fReservasNotebooks",
    kind: "fact",
    label: "Reservas de Equipamentos",
    columns: [
      { name: "id", type: "string", isKey: true },
      { name: "data_inicio_date", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "data_fim_date", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "equipamento_id", type: "string" },
      { name: "equipamento_nome", type: "string" },
      { name: "colaborador_id", type: "string" },
      { name: "solicitante_nome", type: "string" },
      { name: "solicitante_area", type: "string" },
      { name: "hora_inicio", type: "string" },
      { name: "hora_fim", type: "string" },
      { name: "duracao_horas", type: "double", formatString: "#,##0.0" },
      { name: "status", type: "string" },
      { name: "eh_cancelada", type: "boolean" },
      { name: "motivo", type: "string" }
    ]
  },
  {
    name: "fAgendamentosSalas",
    kind: "fact",
    label: "Agendamentos de Salas",
    columns: [
      { name: "id", type: "string", isKey: true },
      { name: "data_date", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "sala_id", type: "string" },
      { name: "sala_nome", type: "string" },
      { name: "colaborador_id", type: "string" },
      { name: "solicitante_nome", type: "string" },
      { name: "solicitante_area", type: "string" },
      { name: "hora_inicio", type: "string" },
      { name: "hora_fim", type: "string" },
      { name: "duracao_horas", type: "double", formatString: "#,##0.0" },
      { name: "num_participantes", type: "int64", formatString: "#,##0" },
      { name: "precisa_coffee_break", type: "boolean" },
      { name: "status", type: "string" },
      { name: "eh_cancelada", type: "boolean" },
      { name: "motivo", type: "string" }
    ]
  },
  {
    name: "fProjetosTI",
    kind: "fact",
    label: "Projetos Internos TI",
    columns: [
      { name: "id", type: "string", isKey: true },
      { name: "codigo_projeto", type: "string" },
      { name: "titulo", type: "string" },
      { name: "programa_nome", type: "string" },
      { name: "status", type: "string" },
      { name: "prioridade", type: "string" },
      { name: "responsavel_nome", type: "string" },
      { name: "custo_estimado", type: "double", formatString: "R$ #,##0.00" },
      { name: "custo_real", type: "double", formatString: "R$ #,##0.00" },
      { name: "data_inicio_prevista", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "data_fim_prevista", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "data_conclusao", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "qtd_participantes", type: "int64", formatString: "#,##0" },
      { name: "qtd_marcos", type: "int64", formatString: "#,##0" }
    ]
  },
  {
    name: "fComunicados",
    kind: "fact",
    label: "Comunicados & Endomarketing",
    columns: [
      { name: "id", type: "string", isKey: true },
      { name: "data_evento_date", type: "dateTime", formatString: "dd/MM/yyyy", summarizeBy: "none" },
      { name: "colaborador_id", type: "string" },
      { name: "colaborador_nome", type: "string" },
      { name: "tipo_comunicado", type: "string" },
      { name: "status_arte", type: "string" },
      { name: "ano_referencia", type: "int64", formatString: "0", summarizeBy: "none" },
      { name: "anos_empresa", type: "int64", formatString: "#,##0" }
    ]
  }
];

/**
 * Transforma tabelas brutas do Supabase no modelo Star Schema limpo e pronto para Power BI.
 */
export function buildStarSchemaFromRaw(raw = {}) {
  const resumoLimpeza = {
    colaboradores_teste_removidos: 0,
    chamados_teste_removidos: 0,
    reservas_teste_removidos: 0,
    agendamentos_teste_removidos: 0,
    cotacoes_escala_corrigida: 0
  };

  // 1. dColaboradores (sem testes e sem senhas)
  const seenColab = new Set();
  const emailToColabId = new Map();
  const dColaboradores = [];

  for (const r of raw.colaboradores || []) {
    if (!r?.id || seenColab.has(r.id)) continue;
    if (isTestRecord(r.nome_completo, r.email, r.area)) {
      resumoLimpeza.colaboradores_teste_removidos += 1;
      continue;
    }
    seenColab.add(r.id);
    const emailNorm = cleanStr(r.email)?.toLowerCase() || null;
    if (emailNorm) emailToColabId.set(emailNorm, String(r.id));

    dColaboradores.push({
      id: String(r.id),
      nome_completo: cleanStr(r.nome_completo) || "Sem nome",
      email: emailNorm,
      area: normalizarArea(r.area),
      area_original: cleanStr(r.area),
      cargo: cleanStr(r.cargo),
      tipo_funcionario: cleanStr(r.tipo_funcionario) || "Não informado",
      local_trabalho: cleanStr(r.local_trabalho),
      status: cleanStr(r.status) || "Ativo",
      eh_ativo: cleanStr(r.status) !== "Desligado",
      eh_comprador: Boolean(r.eh_comprador || (r.area && String(r.area).toLowerCase().includes("compras"))),
      eh_diretor: Boolean(r.eh_diretor),
      eh_facilities: Boolean(r.eh_facilities),
      data_admissao: toDateOnly(r.data_admissao),
      data_desligamento: toDateOnly(r.data_desligamento)
    });
  }

  // 2. dCentrosCusto
  const seenCC = new Set();
  const dCentrosCusto = [];
  for (const r of raw.centros_custo || []) {
    const cod = cleanStr(r?.codigo);
    if (!cod || seenCC.has(cod)) continue;
    seenCC.add(cod);
    const nome = cleanStr(r.nome) || cod;
    dCentrosCusto.push({
      codigo: cod,
      id: cleanStr(r.id),
      nome,
      codigo_nome: `${cod} — ${nome}`,
      ativo: r.ativo !== false
    });
  }

  // 3. dAtivosTI (Conformidade + Patrimonio Consolidado)
  const patrimonioById = new Map();
  for (const p of raw.visao_patrimonio_consolidado || []) {
    if (p?.id) patrimonioById.set(String(p.id), p);
  }
  const seenAtivo = new Set();
  const dAtivosTI = [];
  for (const r of raw.conformidade_ti || []) {
    if (!r?.id || seenAtivo.has(String(r.id))) continue;
    seenAtivo.add(String(r.id));
    const pat = patrimonioById.get(String(r.id)) || {};
    const statusVida = cleanStr(r.status_vida_util) || "ok";
    const ant = cleanStr(r.antivirus) || "Não";

    dAtivosTI.push({
      id: String(r.id),
      tipo: cleanStr(r.tipo || pat.tipo_equipamento) || "Equipamento",
      etiqueta_interna: cleanStr(r.etiqueta_interna || pat.etiqueta_interna),
      maquina: cleanStr(r.maquina),
      marca: cleanStr(pat.marca),
      modelo: cleanStr(pat.modelo),
      status: cleanStr(r.status || pat.status) || "Disponível",
      colaborador_id: r.colaborador_id ? String(r.colaborador_id) : (pat.colaborador_id ? String(pat.colaborador_id) : null),
      colaborador_nome: cleanStr(r.colaborador_nome),
      colaborador_area: normalizarArea(r.colaborador_area),
      usuario_atual: cleanStr(r.usuario_atual || pat.usuario_atual),
      valor_aquisicao: toNumber(pat.valor),
      data_aquisicao: toDateOnly(r.data_aquisicao || pat.data_aquisicao),
      antivirus: ant,
      tem_antivirus: ant.toLowerCase() === "sim",
      status_formatacao: cleanStr(r.status_formatacao) || "sem_registro",
      status_vida_util: statusVida,
      fora_vida_util: statusVida.toLowerCase() === "atrasado"
    });
  }

  // 4. dSalas
  const seenSalas = new Set();
  const salaNameMap = new Map();
  const dSalas = [];
  for (const r of raw.salas || []) {
    if (!r?.id || seenSalas.has(String(r.id))) continue;
    seenSalas.add(String(r.id));
    const nome = cleanStr(r.nome) || "Sala";
    salaNameMap.set(String(r.id), nome);
    dSalas.push({
      id: String(r.id),
      nome,
      capacidade: toInt(r.capacidade),
      ativo: r.ativo !== false
    });
  }

  // 5. fChamadosTI
  const fChamadosTI = [];
  for (const r of raw.chamados || []) {
    if (!r?.id) continue;
    if (isTestRecord(r.titulo_chamado, r.solicitante_nome, r.solicitante_email)) {
      resumoLimpeza.chamados_teste_removidos += 1;
      continue;
    }
    const emailNorm = cleanStr(r.solicitante_email)?.toLowerCase() || null;
    const subtipo = cleanStr(r.sistema_tipo || r.sistema_subtipo || r.impressora_subtipo || r.equipamento_subtipo || r.servidor_subtipo);
    const tResolHoras = r.tempo_resolucao_minutos != null ? Number((Number(r.tempo_resolucao_minutos) / 60).toFixed(2)) : null;
    const tUtilHoras = r.tempo_util_minutos != null ? Number((Number(r.tempo_util_minutos) / 60).toFixed(2)) : null;
    const tTercHoras = diffHoursDateTime(r.terceiro_data_abertura, r.terceiro_data_resolucao);

    fChamadosTI.push({
      id: String(r.id),
      numero_chamado: cleanStr(r.numero_chamado),
      data_abertura_date: toDateOnly(r.data_abertura || r.created_date),
      data_conclusao_date: toDateOnly(r.data_conclusao),
      colaborador_id: emailNorm ? (emailToColabId.get(emailNorm) || null) : null,
      solicitante_nome: cleanStr(r.solicitante_nome),
      solicitante_email: emailNorm,
      solicitante_area: normalizarArea(r.solicitante_area),
      tipo_solicitacao: cleanStr(r.tipo_solicitacao) || "Outros",
      subtipo_detalhe: subtipo,
      titulo_chamado: cleanStr(r.titulo_chamado),
      urgencia: cleanStr(r.urgencia) || "Média",
      status: cleanStr(r.status) || "Aberto",
      eh_resolvido: cleanStr(r.status) === "Resolvido",
      responsavel: cleanStr(r.responsavel) || "Não atribuído",
      tipo_resolucao: cleanStr(r.tipo_resolucao),
      tempo_resolucao_horas: tResolHoras,
      tempo_util_horas: tUtilHoras,
      terceiro_envolvido: Boolean(toBool(r.terceiro_envolvido) || cleanStr(r.terceiro_empresa)),
      terceiro_empresa: normalizarEmpresaTerceira(r.terceiro_empresa),
      terceiro_dias: tTercHoras != null ? Number((tTercHoras / 24).toFixed(1)) : null,
      avaliacao_nota_geral: toNumber(r.avaliacao_nota_geral),
      avaliacao_tempo_resolucao: toNumber(r.avaliacao_tempo_resolucao),
      avaliacao_qualidade_atendimento: toNumber(r.avaliacao_qualidade_atendimento),
      avaliacao_qualidade_solucao: toNumber(r.avaliacao_qualidade_solucao),
      avaliacao_comunicacao: toNumber(r.avaliacao_comunicacao),
      qtd_interacoes: asArray(r.historico).length
    });
  }

  // 6. fChamadosFacilities
  const fChamadosFacilities = (raw.chamados_facilities || [])
    .filter((r) => r?.id)
    .map((r) => ({
      id: String(r.id),
      numero_solicitacao: cleanStr(r.numero_solicitacao),
      data_abertura_date: toDateOnly(r.data_recebimento || r.created_date),
      data_conclusao_date: toDateOnly(r.data_conclusao),
      colaborador_id: r.solicitante_id ? String(r.solicitante_id) : null,
      solicitante_nome: cleanStr(r.solicitante_nome),
      area_departamento: normalizarArea(r.area_departamento),
      local_ocorrencia: cleanStr(r.local_ocorrencia),
      tipo_servico: cleanStr(r.tipo_servico) || "Outros",
      prioridade: cleanStr(r.prioridade_definida || r.prioridade) || "Média",
      status: cleanStr(r.status) || "Em Análise",
      eh_concluido: cleanStr(r.status) === "Concluído",
      fornecedor_nome: cleanStr(r.fornecedor_nome || r.terceiro_empresa),
      orcamento_valor: toNumber(r.orcamento_valor),
      tempo_resolucao_horas: diffHoursDateTime(r.data_recebimento || r.created_date, r.data_conclusao),
      avaliacao_nota_geral: toNumber(r.avaliacao_nota_geral),
      qtd_eventos: asArray(r.historico).length
    }));

  // 7. fRequisicoesCompra & 8. fRequisicoesHistorico
  const fRequisicoesCompra = [];
  const fRequisicoesHistorico = [];

  for (const r of raw.requisicao_compras || []) {
    if (!r?.id) continue;
    const { valor: valCorrigido, ajustado } = resolverValorCotacaoBI(r.cotacao_valor, r.cotacao_comentario);
    if (ajustado) resumoLimpeza.cotacoes_escala_corrigida += 1;

    const abertura = toDateOnly(r.created_date);
    const aprovadaEm = toDateOnly(r.aprovada_em || (r.status === "Aprovada" ? r.diretor_data : null));
    const entregueEm = toDateOnly(r.entrega_data);

    fRequisicoesCompra.push({
      id: String(r.id),
      numero_requisicao: cleanStr(r.numero_requisicao),
      data_abertura_date: abertura,
      aprovada_em_date: aprovadaEm,
      entrega_data_date: entregueEm,
      previsao_entrega_date: toDateOnly(r.previsao_entrega),
      colaborador_id: r.colaborador_id ? String(r.colaborador_id) : null,
      colaborador_nome: cleanStr(r.colaborador_nome),
      colaborador_area: normalizarArea(r.colaborador_area),
      centro_custo_codigo: cleanStr(r.centro_custo_codigo),
      item: cleanStr(r.item),
      material: cleanStr(r.material),
      quantidade: toNumber(r.quantidade),
      unidade_medida: cleanStr(r.unidade_medida),
      urgencia: cleanStr(r.urgencia) || "Média",
      status: cleanStr(r.status),
      etapa_compra: cleanStr(r.etapa_compra) || (r.status === "Aprovada" ? "Lançar no SAP" : "Pré-aprovação"),
      sap_pedido_numero: cleanStr(r.sap_pedido_numero),
      cotacao_fornecedor: cleanStr(r.cotacao_fornecedor || r.fornecedor_sugerido),
      cotacao_comprador_nome: cleanStr(r.cotacao_comprador_nome),
      cotacao_valor: valCorrigido,
      cotacao_valor_original: toNumber(r.cotacao_valor),
      cotacao_valor_ajustado_escala: ajustado,
      lead_time_aprovacao_dias: diffDays(abertura, aprovadaEm),
      lead_time_entrega_dias: diffDays(aprovadaEm, entregueEm)
    });

    asArray(r.historico).forEach((h, idx) => {
      fRequisicoesHistorico.push({
        chave_evento: `${r.id}#${idx + 1}`,
        requisicao_id: String(r.id),
        numero_requisicao: cleanStr(r.numero_requisicao),
        ordem: idx + 1,
        data_evento_date: toDateOnly(h?.data_hora || h?.data),
        tipo: cleanStr(h?.tipo || h?.k),
        titulo: cleanStr(h?.titulo),
        usuario: cleanStr(h?.usuario || h?.autor)
      });
    });
  }

  // 9. fVistoriasTI
  const fVistoriasTI = (raw.avaliacoes_equipamentos || [])
    .filter((r) => r?.id)
    .map((r) => ({
      id: String(r.id),
      numero_avaliacao: cleanStr(r.numero_avaliacao),
      data_avaliacao_date: toDateOnly(r.data_avaliacao || r.created_date),
      equipamento_id: r.equipamento_id ? String(r.equipamento_id) : null,
      equipamento_nome: cleanStr(r.equipamento_nome),
      usuario_equipamento: cleanStr(r.usuario_equipamento),
      avaliador: cleanStr(r.avaliador),
      ram_gb: extrairRamGb(r.memoria_ram),
      tipo_armazenamento: cleanStr(r.tipo_armazenamento) || "Não informado",
      versao_windows_limpa: limparVersaoWindows(r.versao_windows),
      desempenho: cleanStr(r.desempenho),
      classificacao: cleanStr(r.classificacao) || "Manter",
      pontuacao_total: toNumber(r.pontuacao_total),
      satisfacao: toNumber(r.satisfacao),
      tempo_uso_anos: toNumber(r.tempo_uso_anos),
      qtd_problemas: asArray(r.problemas).length
    }));

  // 10. fTarefasManutencao
  const fTarefasManutencao = (raw.tarefas_manutencao || [])
    .filter((r) => r?.id)
    .map((r) => ({
      id: String(r.id),
      data_criacao_date: toDateOnly(r.created_date),
      equipamento_id: r.equipamento_id ? String(r.equipamento_id) : null,
      avaliacao_id: r.avaliacao_id ? String(r.avaliacao_id) : null,
      descricao: cleanStr(r.descricao),
      origem: cleanStr(r.origem) || "Regra automática",
      status: cleanStr(r.status) || "Pendente",
      eh_pendente: cleanStr(r.status) !== "Concluída"
    }));

  // 11. fReservasNotebooks (removendo linhas de teste)
  const fReservasNotebooks = [];
  for (const r of raw.reservas_equipamentos || []) {
    if (!r?.id) continue;
    if (isTestRecord(r.solicitante_nome, r.motivo, r.observacoes)) {
      resumoLimpeza.reservas_teste_removidos += 1;
      continue;
    }
    const emailNorm = cleanStr(r.solicitante_email)?.toLowerCase() || null;
    const dIni = toDateOnly(r.data_inicio);
    fReservasNotebooks.push({
      id: String(r.id),
      data_inicio_date: dIni,
      data_fim_date: toDateOnly(r.data_fim),
      equipamento_id: r.equipamento_id ? String(r.equipamento_id) : null,
      equipamento_nome: cleanStr(r.equipamento_nome),
      colaborador_id: emailNorm ? (emailToColabId.get(emailNorm) || null) : null,
      solicitante_nome: cleanStr(r.solicitante_nome),
      solicitante_area: normalizarArea(r.solicitante_area),
      hora_inicio: cleanStr(r.hora_inicio),
      hora_fim: cleanStr(r.hora_fim),
      duracao_horas: diffHoursTimeOnly(dIni, r.hora_inicio, r.hora_fim),
      status: cleanStr(r.status) || "Confirmada",
      eh_cancelada: cleanStr(r.status) === "Cancelada",
      motivo: cleanStr(r.motivo)
    });
  }

  // 12. fAgendamentosSalas (removendo linhas de teste)
  const fAgendamentosSalas = [];
  for (const r of raw.agendamentos_salas || []) {
    if (!r?.id) continue;
    if (isTestRecord(r.solicitante_nome, r.motivo, r.observacoes)) {
      resumoLimpeza.agendamentos_teste_removidos += 1;
      continue;
    }
    const emailNorm = cleanStr(r.solicitante_email)?.toLowerCase() || null;
    const dData = toDateOnly(r.data);
    fAgendamentosSalas.push({
      id: String(r.id),
      data_date: dData,
      sala_id: r.sala_id ? String(r.sala_id) : null,
      sala_nome: cleanStr(r.sala_nome || (r.sala_id ? salaNameMap.get(String(r.sala_id)) : null)) || "Sala",
      colaborador_id: emailNorm ? (emailToColabId.get(emailNorm) || null) : null,
      solicitante_nome: cleanStr(r.solicitante_nome),
      solicitante_area: normalizarArea(r.solicitante_area),
      hora_inicio: cleanStr(r.hora_inicio),
      hora_fim: cleanStr(r.hora_fim),
      duracao_horas: diffHoursTimeOnly(dData, r.hora_inicio, r.hora_fim),
      num_participantes: toInt(r.num_participantes),
      precisa_coffee_break: Boolean(toBool(r.precisa_coffee_break)),
      status: cleanStr(r.status) || "Confirmada",
      eh_cancelada: cleanStr(r.status) === "Cancelada",
      motivo: cleanStr(r.motivo)
    });
  }

  // 13. fProjetosTI
  const fProjetosTI = (raw.projetos_internos || [])
    .filter((r) => r?.id)
    .map((r) => ({
      id: String(r.id),
      codigo_projeto: cleanStr(r.codigo_projeto),
      titulo: cleanStr(r.titulo),
      programa_nome: cleanStr(r.programa_nome),
      status: cleanStr(r.status) || "Em Planejamento",
      prioridade: cleanStr(r.prioridade) || "Média",
      responsavel_nome: cleanStr(r.responsavel_nome),
      custo_estimado: toNumber(r.custo_estimado),
      custo_real: toNumber(r.custo_real),
      data_inicio_prevista: toDateOnly(r.data_inicio_prevista),
      data_fim_prevista: toDateOnly(r.data_fim_prevista),
      data_conclusao: toDateOnly(r.data_conclusao),
      qtd_participantes: asArray(r.participantes_ids || r.participantes).length,
      qtd_marcos: asArray(r.marcos).length
    }));

  // 14. fComunicados
  const fComunicados = (raw.comunicados_artes || [])
    .filter((r) => r?.id && !isTestRecord(r.colaborador_nome, r.observacoes))
    .map((r) => ({
      id: String(r.id),
      data_evento_date: toDateOnly(r.data_evento || r.created_date),
      colaborador_id: r.colaborador_id ? String(r.colaborador_id) : null,
      colaborador_nome: cleanStr(r.colaborador_nome),
      tipo_comunicado: cleanStr(r.tipo_comunicado),
      status_arte: cleanStr(r.status_arte),
      ano_referencia: toInt(r.ano_referencia),
      anos_empresa: toInt(r.anos_empresa)
    }));

  // Calcular intervalo de dCalendario com base nas datas reais válidas
  const allDates = [
    ...fChamadosTI.map((x) => x.data_abertura_date),
    ...fChamadosFacilities.map((x) => x.data_abertura_date),
    ...fRequisicoesCompra.map((x) => x.data_abertura_date),
    ...fVistoriasTI.map((x) => x.data_avaliacao_date),
    ...fReservasNotebooks.map((x) => x.data_inicio_date),
    ...fAgendamentosSalas.map((x) => x.data_date),
    ...fComunicados.map((x) => x.data_evento_date)
  ].filter((d) => d && d >= "2020-01-01" && d <= "2030-12-31");

  allDates.sort();
  const dCalendario = buildCalendario(allDates[0], allDates[allDates.length - 1]);

  const tabelas = {
    dCalendario,
    dColaboradores,
    dCentrosCusto,
    dAtivosTI,
    dSalas,
    fChamadosTI,
    fChamadosFacilities,
    fRequisicoesCompra,
    fRequisicoesHistorico,
    fVistoriasTI,
    fTarefasManutencao,
    fReservasNotebooks,
    fAgendamentosSalas,
    fProjetosTI,
    fComunicados
  };

  const contagens = {};
  let totalRegistros = 0;
  for (const [k, list] of Object.entries(tabelas)) {
    contagens[k] = list.length;
    totalRegistros += list.length;
  }

  return {
    metadata: {
      modelo: "TechControl Star Schema BI-Ready v1",
      total_tabelas: Object.keys(tabelas).length,
      total_registros: totalRegistros,
      contagens,
      resumo_limpeza: resumoLimpeza
    },
    tabelas
  };
}

function mapColumnTypeToPowerQuery(colType) {
  switch (colType) {
    case "dateTime":
      return "type date";
    case "int64":
      return "Int64.Type";
    case "double":
      return "type number";
    case "boolean":
      return "type logical";
    default:
      return "type text";
  }
}

function makeUuid(index) {
  const hex = index.toString(16).padStart(12, "0");
  return `a1b2c3d4-0001-4000-8000-${hex}`;
}

function buildMPartitionLines(schema, apiBaseUrl, token) {
  const colNamesList = schema.columns.map((c) => `"${c.name}"`).join(", ");
  const typesList = schema.columns
    .map((c) => `{"${c.name}", ${mapColumnTypeToPowerQuery(c.type)}}`)
    .join(", ");

  return [
    "let",
    `    Fonte = Json.Document(Web.Contents("${apiBaseUrl}", [Query=[token="${token}", tabela="${schema.name}"]])),`,
    `    TabelaBase = if List.IsEmpty(Fonte) then #table({${colNamesList}}, {}) else Table.FromRecords(Fonte, {${colNamesList}}, MissingField.UseNull),`,
    `    TiposDefinidos = Table.TransformColumnTypes(TabelaBase, {${typesList}}, "en-US")`,
    "in",
    "    TiposDefinidos"
  ];
}

/**
 * Gera script Power Query M completo com todas as 15 consultas individuais prontas.
 */
export function gerarScriptPowerQueryM(apiBaseUrl, token) {
  const cleanUrl = (apiBaseUrl || "https://SEU-DOMINIO/api/biExport").replace(/\/+$/, "");
  const tok = token || "SEU_TOKEN_AQUI";

  const sections = BI_TABLE_SCHEMAS.map((schema) => {
    const lines = buildMPartitionLines(schema, cleanUrl, tok);
    return `// === ${schema.name} (${schema.label}) ===\n${lines.join("\n")}`;
  });

  return [
    "// ============================================================================",
    "// TechControl BI Automático - Consultas Power Query (M)",
    "// DICA: Se o seu Power BI Desktop tiver 'Exibição TMDL', prefira o arquivo .tmdl",
    "// pois ele cria TODAS as 15 tabelas, relacionamentos e 25+ medidas de uma só vez!",
    "// Caso contrário, crie uma Consulta Nula para cada bloco abaixo (nome = título).",
    "// ============================================================================",
    "",
    ...sections
  ].join("\n\n");
}

const MEASURES_BY_TABLE = {
  fChamadosTI: [
    { name: "Total Chamados TI", expr: "COUNTROWS('fChamadosTI')", fmt: "#,##0" },
    { name: "Chamados TI Resolvidos", expr: "CALCULATE(COUNTROWS('fChamadosTI'), 'fChamadosTI'[eh_resolvido] = TRUE())", fmt: "#,##0" },
    { name: "Chamados TI Em Aberto", expr: "CALCULATE(COUNTROWS('fChamadosTI'), 'fChamadosTI'[eh_resolvido] = FALSE())", fmt: "#,##0" },
    { name: "% Resolução Chamados TI", expr: "DIVIDE([Chamados TI Resolvidos], [Total Chamados TI], 0)", fmt: "0.0%" },
    { name: "Tempo Médio Útil TI (h)", expr: "AVERAGE('fChamadosTI'[tempo_util_horas])", fmt: "0.0" },
    { name: "Tempo Médio Total TI (h)", expr: "AVERAGE('fChamadosTI'[tempo_resolucao_horas])", fmt: "0.0" },
    { name: "Nota Média TI", expr: "AVERAGE('fChamadosTI'[avaliacao_nota_geral])", fmt: "0.00" },
    { name: "Chamados com Terceiros", expr: "CALCULATE(COUNTROWS('fChamadosTI'), 'fChamadosTI'[terceiro_envolvido] = TRUE())", fmt: "#,##0" }
  ],
  fChamadosFacilities: [
    { name: "Total Chamados Facilities", expr: "COUNTROWS('fChamadosFacilities')", fmt: "#,##0" },
    { name: "Facilities Concluídos", expr: "CALCULATE(COUNTROWS('fChamadosFacilities'), 'fChamadosFacilities'[eh_concluido] = TRUE())", fmt: "#,##0" },
    { name: "% Conclusão Facilities", expr: "DIVIDE([Facilities Concluídos], [Total Chamados Facilities], 0)", fmt: "0.0%" },
    { name: "Valor Orçado Facilities", expr: "SUM('fChamadosFacilities'[orcamento_valor])", fmt: "R$ #,##0.00" },
    { name: "Nota Média Facilities", expr: "AVERAGE('fChamadosFacilities'[avaliacao_nota_geral])", fmt: "0.00" }
  ],
  fRequisicoesCompra: [
    { name: "Total Requisições Compra", expr: "COUNTROWS('fRequisicoesCompra')", fmt: "#,##0" },
    { name: "Compras Aprovadas", expr: "CALCULATE(COUNTROWS('fRequisicoesCompra'), 'fRequisicoesCompra'[status] = \"Aprovada\")", fmt: "#,##0" },
    { name: "Compras Reprovadas", expr: "CALCULATE(COUNTROWS('fRequisicoesCompra'), 'fRequisicoesCompra'[status] = \"Reprovada pelo Diretor\")", fmt: "#,##0" },
    { name: "Valor Total Compras", expr: "CALCULATE(SUM('fRequisicoesCompra'[cotacao_valor]), 'fRequisicoesCompra'[status] = \"Aprovada\")", fmt: "R$ #,##0.00" },
    { name: "Pendentes Lançar SAP", expr: "CALCULATE(COUNTROWS('fRequisicoesCompra'), 'fRequisicoesCompra'[etapa_compra] = \"Lançar no SAP\")", fmt: "#,##0" },
    { name: "Lead Time Médio Aprovação (d)", expr: "AVERAGE('fRequisicoesCompra'[lead_time_aprovacao_dias])", fmt: "0.0" },
    { name: "Lead Time Médio Entrega (d)", expr: "AVERAGE('fRequisicoesCompra'[lead_time_entrega_dias])", fmt: "0.0" }
  ],
  dAtivosTI: [
    { name: "Total Ativos TI", expr: "COUNTROWS('dAtivosTI')", fmt: "#,##0" },
    { name: "Ativos Fora Vida Útil", expr: "CALCULATE(COUNTROWS('dAtivosTI'), 'dAtivosTI'[fora_vida_util] = TRUE())", fmt: "#,##0" },
    { name: "% Sem Antivírus", expr: "DIVIDE(CALCULATE(COUNTROWS('dAtivosTI'), 'dAtivosTI'[tem_antivirus] = FALSE()), [Total Ativos TI], 0)", fmt: "0.0%" },
    { name: "Valor Total Patrimônio TI", expr: "SUM('dAtivosTI'[valor_aquisicao])", fmt: "R$ #,##0.00" }
  ],
  fVistoriasTI: [
    { name: "Total Vistorias TI", expr: "COUNTROWS('fVistoriasTI')", fmt: "#,##0" },
    { name: "Equipamentos para Upgrade/Troca", expr: "CALCULATE(COUNTROWS('fVistoriasTI'), 'fVistoriasTI'[classificacao] IN {\"Upgrade\", \"Substituir\"})", fmt: "#,##0" }
  ],
  fTarefasManutencao: [
    { name: "Tarefas Manutenção Pendentes", expr: "CALCULATE(COUNTROWS('fTarefasManutencao'), 'fTarefasManutencao'[eh_pendente] = TRUE())", fmt: "#,##0" }
  ],
  fReservasNotebooks: [
    { name: "Total Reservas Notebooks", expr: "COUNTROWS('fReservasNotebooks')", fmt: "#,##0" },
    { name: "Horas Reservadas Notebooks", expr: "SUM('fReservasNotebooks'[duracao_horas])", fmt: "#,##0.0" }
  ],
  fAgendamentosSalas: [
    { name: "Total Agendamentos Salas", expr: "COUNTROWS('fAgendamentosSalas')", fmt: "#,##0" },
    { name: "Horas Ocupação Salas", expr: "CALCULATE(SUM('fAgendamentosSalas'[duracao_horas]), 'fAgendamentosSalas'[eh_cancelada] = FALSE())", fmt: "#,##0.0" }
  ],
  fProjetosTI: [
    { name: "Total Projetos TI", expr: "COUNTROWS('fProjetosTI')", fmt: "#,##0" },
    { name: "Projetos Concluídos", expr: "CALCULATE(COUNTROWS('fProjetosTI'), 'fProjetosTI'[status] = \"Concluído\")", fmt: "#,##0" },
    { name: "Custo Estimado Projetos", expr: "SUM('fProjetosTI'[custo_estimado])", fmt: "R$ #,##0.00" },
    { name: "Custo Real Projetos", expr: "SUM('fProjetosTI'[custo_real])", fmt: "R$ #,##0.00" }
  ],
  dColaboradores: [
    { name: "Colaboradores Ativos", expr: "CALCULATE(COUNTROWS('dColaboradores'), 'dColaboradores'[eh_ativo] = TRUE())", fmt: "#,##0" },
    { name: "Colaboradores Desligados", expr: "CALCULATE(COUNTROWS('dColaboradores'), 'dColaboradores'[eh_ativo] = FALSE())", fmt: "#,##0" }
  ],
  fComunicados: [
    { name: "Total Comunicados", expr: "COUNTROWS('fComunicados')", fmt: "#,##0" }
  ]
};

const MODEL_RELATIONSHIPS = [
  { name: "rel_chamados_data_abertura", from: "fChamadosTI.data_abertura_date", to: "dCalendario.data" },
  { name: "rel_chamados_data_conclusao", from: "fChamadosTI.data_conclusao_date", to: "dCalendario.data", isActive: false },
  { name: "rel_chamados_colaborador", from: "fChamadosTI.colaborador_id", to: "dColaboradores.id" },

  { name: "rel_facilities_data_abertura", from: "fChamadosFacilities.data_abertura_date", to: "dCalendario.data" },
  { name: "rel_facilities_colaborador", from: "fChamadosFacilities.colaborador_id", to: "dColaboradores.id" },

  { name: "rel_compras_data_abertura", from: "fRequisicoesCompra.data_abertura_date", to: "dCalendario.data" },
  { name: "rel_compras_aprovada_em", from: "fRequisicoesCompra.aprovada_em_date", to: "dCalendario.data", isActive: false },
  { name: "rel_compras_colaborador", from: "fRequisicoesCompra.colaborador_id", to: "dColaboradores.id" },
  { name: "rel_compras_cc", from: "fRequisicoesCompra.centro_custo_codigo", to: "dCentrosCusto.codigo" },
  { name: "rel_compras_hist", from: "fRequisicoesHistorico.requisicao_id", to: "fRequisicoesCompra.id" },

  { name: "rel_ativos_colaborador", from: "dAtivosTI.colaborador_id", to: "dColaboradores.id", isActive: false },
  { name: "rel_vistorias_data", from: "fVistoriasTI.data_avaliacao_date", to: "dCalendario.data" },
  { name: "rel_vistorias_ativo", from: "fVistoriasTI.equipamento_id", to: "dAtivosTI.id" },
  { name: "rel_tarefas_data", from: "fTarefasManutencao.data_criacao_date", to: "dCalendario.data" },
  { name: "rel_tarefas_ativo", from: "fTarefasManutencao.equipamento_id", to: "dAtivosTI.id" },

  { name: "rel_reservas_data", from: "fReservasNotebooks.data_inicio_date", to: "dCalendario.data" },
  { name: "rel_reservas_colaborador", from: "fReservasNotebooks.colaborador_id", to: "dColaboradores.id" },
  { name: "rel_reservas_ativo", from: "fReservasNotebooks.equipamento_id", to: "dAtivosTI.id" },

  { name: "rel_salas_data", from: "fAgendamentosSalas.data_date", to: "dCalendario.data" },
  { name: "rel_salas_sala", from: "fAgendamentosSalas.sala_id", to: "dSalas.id" },
  { name: "rel_salas_colaborador", from: "fAgendamentosSalas.colaborador_id", to: "dColaboradores.id" },

  { name: "rel_projetos_data_inicio", from: "fProjetosTI.data_inicio_prevista", to: "dCalendario.data" },
  { name: "rel_comunicados_data", from: "fComunicados.data_evento_date", to: "dCalendario.data" },
  { name: "rel_comunicados_colaborador", from: "fComunicados.colaborador_id", to: "dColaboradores.id" }
];

/**
 * Gera script completo TMDL (createOrReplace) para colar na Exibição TMDL do Power BI Desktop.
 * Cria todas as 15 tabelas conectadas à API, todos os relacionamentos e 30+ medidas DAX de uma única vez.
 */
export function gerarScriptTMDL(apiBaseUrl, token) {
  const cleanUrl = (apiBaseUrl || "https://SEU-DOMINIO/api/biExport").replace(/\/+$/, "");
  const tok = token || "SEU_TOKEN_AQUI";

  const lines = ["createOrReplace"];
  let uuidCounter = 1;

  for (const schema of BI_TABLE_SCHEMAS) {
    lines.push("");
    lines.push(`\ttable ${schema.name}`);
    lines.push(`\t\tlineageTag: ${makeUuid(uuidCounter++)}`);

    for (const col of schema.columns) {
      lines.push("");
      lines.push(`\t\tcolumn ${col.name}`);
      lines.push(`\t\t\tdataType: ${col.type}`);
      if (col.isKey) lines.push("\t\t\tisKey");
      if (col.formatString) lines.push(`\t\t\tformatString: ${col.formatString}`);
      if (col.sortByColumn) lines.push(`\t\t\tsortByColumn: ${col.sortByColumn}`);
      if (col.summarizeBy) lines.push(`\t\t\tsummarizeBy: ${col.summarizeBy}`);
      else if (col.type === "string" || col.type === "boolean") lines.push("\t\t\tsummarizeBy: none");
      lines.push(`\t\t\tlineageTag: ${makeUuid(uuidCounter++)}`);
      lines.push(`\t\t\tsourceColumn: ${col.name}`);
    }

    const tableMeasures = MEASURES_BY_TABLE[schema.name] || [];
    for (const m of tableMeasures) {
      lines.push("");
      lines.push(`\t\tmeasure '${m.name}' = ${m.expr}`);
      if (m.fmt) lines.push(`\t\t\tformatString: ${m.fmt}`);
      lines.push(`\t\t\tlineageTag: ${makeUuid(uuidCounter++)}`);
    }

    lines.push("");
    lines.push(`\t\tpartition ${schema.name}-partition = m`);
    lines.push("\t\t\tmode: import");
    lines.push("\t\t\tsource =");
    const mLines = buildMPartitionLines(schema, cleanUrl, tok);
    for (const ml of mLines) {
      lines.push(`\t\t\t\t${ml}`);
    }
  }

  for (const rel of MODEL_RELATIONSHIPS) {
    lines.push("");
    lines.push(`\trelationship ${rel.name}`);
    if (rel.isActive === false) lines.push("\t\tisActive: false");
    lines.push(`\t\tfromColumn: ${rel.from}`);
    lines.push(`\t\ttoColumn: ${rel.to}`);
  }

  return lines.join("\n");
}

export function listarMedidasDAX() {
  const out = [];
  for (const [tabela, medidas] of Object.entries(MEASURES_BY_TABLE)) {
    for (const m of medidas) {
      out.push({ tabela, ...m });
    }
  }
  return out;
}
