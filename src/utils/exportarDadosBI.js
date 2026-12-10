import * as XLSX from "xlsx";
import { supabase } from "@/lib/supabase";
import { buildStarSchemaFromRaw } from "../../shared/biStarSchema";

const PAGE_SIZE = 1000;
const MAX_EXCEL_CELL_LEN = 32000;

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

export const GRUPOS_BI = [
  { id: "atendimento", label: "Chamados & Atendimento (TI e Facilities)" },
  { id: "compras", label: "Compras & Centros de Custo" },
  { id: "pessoas", label: "Pessoas, Usuários & Ramais" },
  { id: "inventario", label: "Inventário de Equipamentos & Conformidade" },
  { id: "vistorias", label: "Vistorias, Avaliações & Manutenção" },
  { id: "reservas", label: "Reservas & Agendamentos de Salas" },
  { id: "projetos_comunicacao", label: "Projetos, Comunicados & Sistema" }
];

/**
 * Definição completa de todas as extrações disponíveis para Power BI.
 * Nomes de abas limitados a <= 31 caracteres, sem acentos ou caracteres especiais.
 */
export const MODULOS_BI = [
  // 1. Chamados & Atendimento
  {
    id: "chamados",
    grupoId: "atendimento",
    label: "Chamados de TI",
    sheetName: "Chamados_TI",
    tableName: "chamados",
    dateField: "created_date",
    orderBy: "created_date",
    description: "Tickets de suporte, SLA, responsáveis, avaliações e terceiros",
    omitColumns: ["historico", "anexos", "equipamentos_usuario", "projeto_envolvidos", "projeto_marcos", "projeto_aprovacoes"],
    enrichRow: (r) => ({
      ...r,
      qtd_anexos: asArray(r.anexos).length,
      qtd_interacoes_historico: asArray(r.historico).length,
      tempo_resolucao_horas: r.tempo_resolucao_minutos != null ? Number((Number(r.tempo_resolucao_minutos) / 60).toFixed(2)) : null,
      tempo_util_horas: r.tempo_util_minutos != null ? Number((Number(r.tempo_util_minutos) / 60).toFixed(2)) : null
    }),
    derivedChildren: [
      {
        id: "chamados_historico",
        label: "Histórico de Eventos dos Chamados TI",
        sheetName: "Chamados_TI_Hist",
        extract: (rows) => {
          const out = [];
          for (const r of rows) {
            const hist = asArray(r.historico);
            hist.forEach((h, idx) => {
              out.push({
                chamado_id: r.id,
                numero_chamado: r.numero_chamado || null,
                ordem: idx + 1,
                data_hora: h?.data_hora || h?.data || null,
                usuario: h?.usuario || h?.autor || null,
                tipo: h?.tipo || h?.acao || null,
                descricao: h?.descricao || h?.detalhes || h?.mensagem || (typeof h === "string" ? h : null)
              });
            });
          }
          return out;
        }
      }
    ]
  },
  {
    id: "chamados_chat",
    grupoId: "atendimento",
    label: "Chat dos Chamados TI",
    sheetName: "Chamados_TI_Chat",
    tableName: "chamados_chat",
    dateField: "data_hora",
    orderBy: "data_hora",
    description: "Mensagens trocadas entre solicitantes e equipe de TI"
  },
  {
    id: "chamados_facilities",
    grupoId: "atendimento",
    label: "Chamados Facilities & Predial",
    sheetName: "Chamados_Facilities",
    tableName: "chamados_facilities",
    dateField: "created_date",
    orderBy: "created_date",
    description: "Solicitações prediais, prazos, fornecedores e notas de satisfação",
    omitColumns: ["historico", "anexos"],
    enrichRow: (r) => ({
      ...r,
      qtd_anexos: asArray(r.anexos).length,
      qtd_eventos_historico: asArray(r.historico).length
    }),
    derivedChildren: [
      {
        id: "facilities_historico",
        label: "Histórico de Eventos Facilities",
        sheetName: "Facilities_Hist",
        extract: (rows) => {
          const out = [];
          for (const r of rows) {
            const hist = asArray(r.historico);
            hist.forEach((h, idx) => {
              out.push({
                chamado_facilities_id: r.id,
                numero_solicitacao: r.numero_solicitacao || null,
                ordem: idx + 1,
                data_hora: h?.data_hora || h?.data || null,
                usuario: h?.usuario || h?.autor || null,
                tipo: h?.tipo || h?.evento || h?.status || null,
                descricao: h?.descricao || h?.detalhes || h?.observacao || (typeof h === "string" ? h : null)
              });
            });
          }
          return out;
        }
      }
    ]
  },
  {
    id: "empresas_terceiras",
    grupoId: "atendimento",
    label: "Empresas Terceiras",
    sheetName: "Empresas_Terceiras",
    tableName: "empresas_terceiras",
    dateField: null,
    orderBy: null,
    description: "Cadastro de prestadores e fornecedores de atendimento"
  },

  // 2. Compras & Custos
  {
    id: "requisicao_compras",
    grupoId: "compras",
    label: "Requisições de Compra",
    sheetName: "Requisicoes_Compra",
    tableName: "requisicao_compras",
    dateField: "created_date",
    orderBy: "created_date",
    description: "Fluxo completo: abertura, diretoria, cotações, SAP e entrega",
    omitColumns: ["token_aprovacao", "historico", "anexos", "cotacao_anexos"],
    enrichRow: (r) => ({
      ...r,
      qtd_anexos_solicitante: asArray(r.anexos).length,
      qtd_anexos_cotacao: asArray(r.cotacao_anexos).length,
      qtd_eventos_historico: asArray(r.historico).length
    }),
    derivedChildren: [
      {
        id: "requisicoes_historico",
        label: "Histórico de Etapas de Compras",
        sheetName: "Requisicoes_Hist",
        extract: (rows) => {
          const out = [];
          for (const r of rows) {
            const hist = asArray(r.historico);
            hist.forEach((h, idx) => {
              out.push({
                requisicao_id: r.id,
                numero_requisicao: r.numero_requisicao || null,
                ordem: idx + 1,
                data_hora: h?.data_hora || h?.data || null,
                tipo: h?.tipo || h?.k || null,
                titulo: h?.titulo || null,
                usuario: h?.usuario || h?.autor || null,
                descricao: h?.descricao || null
              });
            });
          }
          return out;
        }
      }
    ]
  },
  {
    id: "centros_custo",
    grupoId: "compras",
    label: "Centros de Custo",
    sheetName: "Centros_Custo",
    tableName: "centros_custo",
    dateField: null,
    orderBy: "codigo",
    description: "Códigos e nomes contábeis vinculados às requisições"
  },

  // 3. Pessoas & Acessos
  {
    id: "colaboradores",
    grupoId: "pessoas",
    label: "Colaboradores",
    sheetName: "Colaboradores",
    tableName: "colaboradores",
    dateField: null,
    orderBy: "nome_completo",
    description: "Quadro completo, áreas, admissão, desligamento e papéis (sem senhas)",
    omitColumns: ["senha_portal", "senha_microsoft", "senha_login_maquina", "senhas_sistemas", "filhos", "comunicados_historico", "historico_status", "permissoes_comunicados"],
    enrichRow: (r) => ({
      ...r,
      qtd_filhos: asArray(r.filhos).length,
      permissoes_comunicados_lista: asArray(r.permissoes_comunicados).join(", ") || null
    })
  },
  {
    id: "usuarios_sistema",
    grupoId: "pessoas",
    label: "Usuários do Sistema (Admins)",
    sheetName: "Usuarios_Sistema",
    tableName: "profiles",
    dateField: null,
    orderBy: "email",
    description: "Perfis com acesso administrativo ao painel TechControl"
  },
  {
    id: "ramais",
    grupoId: "pessoas",
    label: "Ramais Telefônicos",
    sheetName: "Ramais",
    tableName: "ramais",
    dateField: null,
    orderBy: "ramal",
    description: "Ramais cadastrados, áreas e colaboradores vinculados",
    omitColumns: ["usuarios_anteriores"],
    enrichRow: (r) => ({
      ...r,
      qtd_usuarios_anteriores: asArray(r.usuarios_anteriores).length
    })
  },

  // 4. Inventário & Conformidade
  {
    id: "patrimonio_consolidado",
    grupoId: "inventario",
    label: "Patrimônio Consolidado (Visão Geral)",
    sheetName: "Patrimonio_Consolidado",
    tableName: "visao_patrimonio_consolidado",
    dateField: null,
    orderBy: "tipo_equipamento",
    description: "União de todos os equipamentos físicos e valores de aquisição"
  },
  {
    id: "conformidade_ti",
    grupoId: "inventario",
    label: "Conformidade TI (Antivírus & Formatação)",
    sheetName: "Conformidade_TI",
    tableName: "vw_conformidade_equipamentos",
    dateField: null,
    orderBy: "etiqueta_interna",
    description: "Status de antivírus, ciclo de formatação, vida útil e AnyDesk"
  },
  {
    id: "pcs_internos",
    grupoId: "inventario",
    label: "PCs Internos (Desktops/Notes/Monitores)",
    sheetName: "PCs_Internos",
    tableName: "pcs_internos",
    dateField: null,
    orderBy: "etiqueta_interna",
    description: "Ativos internos de TI, licenças Office, SO e atribuição",
    omitColumns: ["usuarios_anteriores", "historico_formatacoes"],
    enrichRow: (r) => ({
      ...r,
      qtd_formatacoes: asArray(r.historico_formatacoes).length,
      qtd_usuarios_anteriores: asArray(r.usuarios_anteriores).length
    })
  },
  {
    id: "notebooks_externos",
    grupoId: "inventario",
    label: "Notebooks Externos",
    sheetName: "Notebooks_Externos",
    tableName: "notebooks_externos",
    dateField: null,
    orderBy: "etiqueta_interna",
    description: "Notebooks de colaboradores externos por UF e status",
    omitColumns: ["usuarios_anteriores", "historico_formatacoes"],
    enrichRow: (r) => ({
      ...r,
      qtd_formatacoes: asArray(r.historico_formatacoes).length,
      qtd_usuarios_anteriores: asArray(r.usuarios_anteriores).length
    })
  },
  {
    id: "tablets",
    grupoId: "inventario",
    label: "Tablets",
    sheetName: "Tablets",
    tableName: "tablets",
    dateField: null,
    orderBy: "etiqueta_interna",
    description: "Inventário completo de tablets corporativos",
    omitColumns: ["usuarios_anteriores", "historico_formatacoes"]
  },
  {
    id: "smartphones",
    grupoId: "inventario",
    label: "Smartphones",
    sheetName: "Smartphones",
    tableName: "smartphones",
    dateField: null,
    orderBy: "usuario_atual",
    description: "Aparelhos celulares, IMEIs, operadoras, linhas e valores",
    omitColumns: ["usuarios_anteriores"]
  },
  {
    id: "cameras",
    grupoId: "inventario",
    label: "Câmeras",
    sheetName: "Cameras",
    tableName: "cameras",
    dateField: null,
    orderBy: "numero_sequencial",
    description: "Câmeras e equipamentos audiovisuais/segurança",
    omitColumns: ["usuarios_anteriores"]
  },
  {
    id: "coletores",
    grupoId: "inventario",
    label: "Coletores",
    sheetName: "Coletores",
    tableName: "coletores",
    dateField: null,
    orderBy: "numero_sequencial",
    description: "Coletores de dados industriais e logística",
    omitColumns: ["usuarios_anteriores"]
  },
  {
    id: "canetas_vibracao",
    grupoId: "inventario",
    label: "Canetas de Vibração",
    sheetName: "Canetas_Vibracao",
    tableName: "canetas_vibracao",
    dateField: null,
    orderBy: "numero_sequencial",
    description: "Canetas coletoras de vibração",
    omitColumns: ["usuarios_anteriores"]
  },
  {
    id: "estacoes_trabalho",
    grupoId: "inventario",
    label: "Estações de Trabalho (Mapeamento)",
    sheetName: "Estacoes_Trabalho",
    tableName: "estacoes_trabalho",
    dateField: null,
    orderBy: "codigo",
    description: "Posições físicas por andar/sala vinculadas aos colaboradores"
  },

  // 5. Vistorias & Manutenção
  {
    id: "avaliacoes",
    grupoId: "vistorias",
    label: "Vistorias & Avaliações Técnicas",
    sheetName: "Vistorias_Avaliacoes",
    tableName: "avaliacoes",
    dateField: "data_avaliacao",
    orderBy: "data_avaliacao",
    description: "Checklists técnicos, pontuação, RAM/disco e classificação (Manter/Upgrade/Substituir)",
    omitColumns: ["problemas"],
    enrichRow: (r) => ({
      ...r,
      problemas_lista: asArray(r.problemas).join("; ") || (typeof r.problemas === "string" ? r.problemas : null),
      qtd_problemas: asArray(r.problemas).length
    })
  },
  {
    id: "tarefas_manutencao",
    grupoId: "vistorias",
    label: "Tarefas de Manutenção",
    sheetName: "Tarefas_Manutencao",
    tableName: "tarefas_manutencao_equipamento",
    dateField: "created_date",
    orderBy: "created_date",
    description: "Pendências geradas automaticamente ou por relato em vistorias"
  },

  // 6. Reservas & Agendamentos
  {
    id: "reservas",
    grupoId: "reservas",
    label: "Reservas de Equipamentos",
    sheetName: "Reservas_Equipamentos",
    tableName: "reservas",
    dateField: "data_inicio",
    orderBy: "data_inicio",
    description: "Empréstimos e reservas temporárias de notebooks e equipamentos"
  },
  {
    id: "reservas_sala",
    grupoId: "reservas",
    label: "Agendamentos de Salas",
    sheetName: "Agendamentos_Salas",
    tableName: "reservas_sala",
    dateField: "data",
    orderBy: "data",
    description: "Reservas de salas de reunião/treinamento, participantes e coffee break"
  },
  {
    id: "salas",
    grupoId: "reservas",
    label: "Cadastro de Salas",
    sheetName: "Salas",
    tableName: "salas",
    dateField: null,
    orderBy: "nome",
    description: "Salas disponíveis e capacidade máxima"
  },

  // 7. Projetos, Comunicados & Sistema
  {
    id: "projetos_internos",
    grupoId: "projetos_comunicacao",
    label: "Projetos Internos TI",
    sheetName: "Projetos_Internos",
    tableName: "projetos_internos",
    dateField: "created_at",
    orderBy: "created_at",
    description: "Projetos estratégicos, custos previstos x reais, prazos e conclusões",
    omitColumns: ["participantes_ids", "marcos", "aprovacao_diretoria", "aprovacoes_documentos", "documentos_projeto"],
    enrichRow: (r) => ({
      ...r,
      qtd_participantes: asArray(r.participantes_ids).length,
      qtd_marcos: asArray(r.marcos).length,
      qtd_documentos: asArray(r.documentos_projeto).length
    })
  },
  {
    id: "projetos_chat",
    grupoId: "projetos_comunicacao",
    label: "Chat de Projetos Internos",
    sheetName: "Projetos_Chat",
    tableName: "projetos_chat",
    dateField: "data_hora",
    orderBy: "data_hora",
    description: "Mensagens e anexos trocados dentro dos projetos internos"
  },
  {
    id: "comunicados_artes",
    grupoId: "projetos_comunicacao",
    label: "Comunicados (Demandas & Artes)",
    sheetName: "Comunicados_Artes",
    tableName: "comunicados_artes",
    dateField: "data_evento",
    orderBy: "data_evento",
    description: "Aniversários, tempo de empresa, despedidas e status das artes"
  },
  {
    id: "comunicados_log",
    grupoId: "projetos_comunicacao",
    label: "Logs de Disparo de Comunicados",
    sheetName: "Comunicados_Logs",
    tableName: "comunicados_log",
    dateField: "data_envio",
    orderBy: "data_envio",
    description: "Histórico de envios e falhas de comunicados internos",
    omitColumns: ["destinatarios"],
    enrichRow: (r) => ({
      ...r,
      qtd_destinatarios: asArray(r.destinatarios).length
    })
  },
  {
    id: "comunicados_config",
    grupoId: "projetos_comunicacao",
    label: "Regras de Comunicados",
    sheetName: "Comunicados_Config",
    tableName: "comunicados_config",
    dateField: null,
    orderBy: "tipo_comunicado",
    description: "Configurações de envio automático e templates",
    omitColumns: ["destinatarios_adicionais", "cc_emails"]
  },
  {
    id: "fila_emails",
    grupoId: "projetos_comunicacao",
    label: "Fila de E-mails",
    sheetName: "Fila_Emails",
    tableName: "fila_emails",
    dateField: "data_criacao",
    orderBy: "data_criacao",
    description: "Log de notificações por e-mail enviadas pelo sistema (sem corpo HTML)",
    omitColumns: ["corpo_html"]
  },
  {
    id: "configuracoes",
    grupoId: "projetos_comunicacao",
    label: "Configurações Gerais",
    sheetName: "Configuracoes",
    tableName: "configuracoes",
    dateField: null,
    orderBy: "chave",
    description: "Parâmetros chave/valor do sistema (sem segredos de API)",
    filterRows: (rows) => rows.filter((r) => !String(r?.chave || "").startsWith("bi_"))
  }
];

const BRAZIL_TZ = "America/Sao_Paulo";

/**
 * Converte string de data pura (YYYY-MM-DD) ou timestamp ISO para Date no relógio de Brasília,
 * evitando deslocamento de fuso ao gravar serial numérico no Excel/Power BI.
 */
function parseDateForExcel(value) {
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  if (typeof value !== "string") return null;

  const trimmed = value.trim();
  // Data pura YYYY-MM-DD
  const pureDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (pureDateMatch) {
    const [, y, m, d] = pureDateMatch;
    return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), 0, 0, 0));
  }

  // Timestamp ISO completo YYYY-MM-DDTHH:mm:ss...
  const isoMatch = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?/.test(trimmed);
  if (isoMatch) {
    const parsed = new Date(trimmed);
    if (isNaN(parsed.getTime())) return trimmed;
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: BRAZIL_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).formatToParts(parsed);

    const getPart = (type) => Number(parts.find((p) => p.type === type)?.value || 0);
    const hour = getPart("hour") === 24 ? 0 : getPart("hour");
    return new Date(
      Date.UTC(getPart("year"), getPart("month") - 1, getPart("day"), hour, getPart("minute"), getPart("second"))
    );
  }

  return null;
}

/**
 * Normaliza cada valor da linha preservando tipos nativos (Number, Boolean, Date) para Power BI
 * e protegendo contra o limite de 32.767 caracteres por célula do Excel.
 */
function normalizeExcelValue(key, val) {
  if (val === undefined || val === null || val === "") return null;
  if (typeof val === "boolean" || typeof val === "number") return val;

  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : val;
  }

  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return null;

    // Detecta datas apenas em campos com cara de data/timestamp ou formato ISO exato
    if (
      /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ||
      /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/.test(trimmed)
    ) {
      const dt = parseDateForExcel(trimmed);
      if (dt instanceof Date) return dt;
    }

    if (trimmed.length > MAX_EXCEL_CELL_LEN) {
      return `${trimmed.slice(0, MAX_EXCEL_CELL_LEN)}... [truncado]`;
    }
    return trimmed;
  }

  if (Array.isArray(val) || typeof val === "object") {
    try {
      const jsonStr = JSON.stringify(val);
      if (jsonStr.length > MAX_EXCEL_CELL_LEN) {
        return `${jsonStr.slice(0, MAX_EXCEL_CELL_LEN)}... [truncado]`;
      }
      return jsonStr;
    } catch {
      return String(val);
    }
  }

  return String(val);
}

/**
 * Limpa colunas omitidas, aplica enriquecimento e normaliza tipos para Power BI.
 */
function prepareRowsForExport(rows, modulo, formato) {
  const omitSet = new Set(modulo.omitColumns || []);
  return rows.map((rawRow) => {
    const enriched = modulo.enrichRow ? modulo.enrichRow(rawRow) : rawRow;
    const cleanRow = {};
    for (const [key, value] of Object.entries(enriched)) {
      if (omitSet.has(key)) continue;
      cleanRow[key] = formato === "xlsx" ? normalizeExcelValue(key, value) : value;
    }
    return cleanRow;
  });
}

/**
 * Busca todos os registros de uma tabela/view no Supabase paginando em lotes de 1000
 * para contornar o limite padrão do PostgREST.
 */
async function fetchAllRowsPaginated(tableName, { dateField, dataInicio, dataFim, orderBy } = {}) {
  const allRows = [];
  let from = 0;

  while (true) {
    let query = supabase.from(tableName).select("*");

    if (dateField && dataInicio) {
      query = query.gte(dateField, dataInicio);
    }
    if (dateField && dataFim) {
      // Se dateField é timestamp, inclui até o fim do dia escolhido
      const endBound = dataFim.length === 10 ? `${dataFim}T23:59:59` : dataFim;
      query = query.lte(dateField, endBound);
    }
    if (orderBy) {
      query = query.order(orderBy, { ascending: true });
    }

    query = query.range(from, from + PAGE_SIZE - 1);

    const { data, error } = await query;
    if (error) {
      throw error;
    }

    const batch = data || [];
    allRows.push(...batch);

    if (batch.length < PAGE_SIZE) {
      break;
    }
    from += PAGE_SIZE;
  }

  return allRows;
}

/**
 * Calcula largura automática segura para colunas do Excel.
 */
function applySafeColumnWidths(ws, rows) {
  if (!rows || rows.length === 0) return;
  const keys = Object.keys(rows[0]);
  const sample = rows.slice(0, 200);
  ws["!cols"] = keys.map((k) => {
    let maxLen = k.length + 3;
    for (const row of sample) {
      const v = row[k];
      if (v instanceof Date) {
        maxLen = Math.max(maxLen, 19);
      } else if (v != null) {
        const s = String(v);
        maxLen = Math.max(maxLen, Math.min(s.length + 2, 48));
      }
    }
    return { wch: Math.min(Math.max(maxLen, 12), 50) };
  });
}

/**
 * Cria planilha mesmo quando a tabela estiver vazia, preservando cabeçalho informativo.
 */
function buildSheetFromRows(rows) {
  if (!rows || rows.length === 0) {
    const ws = XLSX.utils.json_to_sheet([{ status_extracao: "Sem registros no período/tabela" }]);
    ws["!cols"] = [{ wch: 36 }];
    return ws;
  }
  const ws = XLSX.utils.json_to_sheet(rows, { cellDates: true, dateNF: "dd/mm/yyyy hh:mm" });
  applySafeColumnWidths(ws, rows);
  return ws;
}

/**
 * Executa a extração completa dos módulos selecionados e gera download (.xlsx ou .json).
 */
export async function executarExtracaoGeralBI({
  selectedModuleIds,
  dataInicio = "",
  dataFim = "",
  formato = "xlsx",
  usuarioEmail = "admin",
  onProgress
}) {
  const modulosSelecionados = MODULOS_BI.filter((m) => selectedModuleIds.includes(m.id));
  const totalSteps = modulosSelecionados.length;

  const rawByModule = {};
  const datasets = {};
  const resumoLinhas = [];
  const erros = [];
  let totalRegistros = 0;

  for (let i = 0; i < modulosSelecionados.length; i++) {
    const mod = modulosSelecionados[i];
    if (onProgress) {
      onProgress({
        current: i + 1,
        total: totalSteps,
        moduleLabel: mod.label,
        totalRegistros
      });
    }

    try {
      const fetched = await fetchAllRowsPaginated(mod.tableName, {
        dateField: mod.dateField,
        dataInicio,
        dataFim,
        orderBy: mod.orderBy
      });
      const rows = typeof mod.filterRows === "function" ? mod.filterRows(fetched) : fetched;

      rawByModule[mod.id] = rows;
      totalRegistros += rows.length;

      resumoLinhas.push({
        aba_excel: mod.sheetName,
        modulo: mod.label,
        grupo: GRUPOS_BI.find((g) => g.id === mod.grupoId)?.label || mod.grupoId,
        tabela_origem: mod.tableName,
        filtro_data_aplicado: mod.dateField && (dataInicio || dataFim) ? `Sim (${mod.dateField})` : "Cadastro completo",
        registros: rows.length,
        status: rows.length > 0 ? "OK" : "Vazia",
        detalhe: null
      });
    } catch (err) {
      const msg = err?.message || "Erro ao consultar tabela";
      rawByModule[mod.id] = [];
      erros.push({ modulo: mod.label, tabela: mod.tableName, erro: msg });
      resumoLinhas.push({
        aba_excel: mod.sheetName,
        modulo: mod.label,
        grupo: GRUPOS_BI.find((g) => g.id === mod.grupoId)?.label || mod.grupoId,
        tabela_origem: mod.tableName,
        filtro_data_aplicado: mod.dateField && (dataInicio || dataFim) ? `Sim (${mod.dateField})` : "Cadastro completo",
        registros: 0,
        status: "Erro",
        detalhe: msg
      });
    }
  }

  // Enriquecimento cruzado de salas em Agendamentos_Salas, caso ambos existam
  if (rawByModule.reservas_sala && rawByModule.salas?.length) {
    const salaMap = new Map(rawByModule.salas.map((s) => [s.id, s.nome]));
    rawByModule.reservas_sala = rawByModule.reservas_sala.map((r) => ({
      ...r,
      sala_nome: salaMap.get(r.sala_id) || "Sala não identificada"
    }));
  }

  // Prepara datasets finais + abas filhas normalizadas (históricos de chamados/facilities/compras)
  for (const mod of modulosSelecionados) {
    const rawRows = rawByModule[mod.id] || [];
    datasets[mod.sheetName] = prepareRowsForExport(rawRows, mod, formato);

    if (Array.isArray(mod.derivedChildren)) {
      for (const child of mod.derivedChildren) {
        const extracted = child.extract(rawRows);
        datasets[child.sheetName] =
          formato === "xlsx"
            ? extracted.map((row) => {
                const norm = {};
                for (const [k, v] of Object.entries(row)) {
                  norm[k] = normalizeExcelValue(k, v);
                }
                return norm;
              })
            : extracted;

        totalRegistros += extracted.length;
        resumoLinhas.push({
          aba_excel: child.sheetName,
          modulo: child.label,
          grupo: GRUPOS_BI.find((g) => g.id === mod.grupoId)?.label || mod.grupoId,
          tabela_origem: `${mod.tableName} (historico JSONB)`,
          filtro_data_aplicado: mod.dateField && (dataInicio || dataFim) ? `Via ${mod.sheetName}` : "Cadastro completo",
          registros: extracted.length,
          status: extracted.length > 0 ? "OK" : "Vazia",
          detalhe: null
        });
      }
    }
  }

  const hojeIso = new Date().toISOString().split("T")[0];
  const agoraBr = new Date().toLocaleString("pt-BR", { timeZone: BRAZIL_TZ });

  if (formato === "json") {
    const payload = {
      metadata: {
        sistema: "TechControl",
        gerado_em: agoraBr,
        exportado_por: usuarioEmail,
        filtro_inicio: dataInicio || "Início",
        filtro_fim: dataFim || "Atual",
        total_abas: Object.keys(datasets).length,
        total_registros: totalRegistros
      },
      resumo: resumoLinhas,
      dados: datasets
    };
    const fileName = `TechControl_Base_Completa_BI_${hojeIso}.json`;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    return {
      fileName,
      totalRegistros,
      totalAbas: Object.keys(datasets).length,
      resumo: resumoLinhas,
      erros
    };
  }

  // Monta Pasta de Trabalho Excel (.xlsx)
  const wb = XLSX.utils.book_new();

  const metaLinhas = [
    { campo: "Sistema", valor: "TechControl — Extração Geral para Power BI" },
    { campo: "Data/Hora da Extração", valor: agoraBr },
    { campo: "Exportado por", valor: usuarioEmail },
    { campo: "Período Aplicado", valor: dataInicio || dataFim ? `${dataInicio || "Início"} até ${dataFim || "Hoje"}` : "Todo o histórico" },
    { campo: "Total de Abas Geradas", valor: Object.keys(datasets).length },
    { campo: "Total de Registros Extraídos", valor: totalRegistros }
  ];

  // Aba 1: Resumo da Extração (metadados + tabela por aba)
  const wsResumo = XLSX.utils.json_to_sheet(metaLinhas, { origin: "A1" });
  XLSX.utils.sheet_add_json(wsResumo, resumoLinhas, { origin: "A9" });
  wsResumo["!cols"] = [
    { wch: 24 },
    { wch: 36 },
    { wch: 38 },
    { wch: 30 },
    { wch: 24 },
    { wch: 12 },
    { wch: 12 },
    { wch: 30 }
  ];
  XLSX.utils.book_append_sheet(wb, wsResumo, "Resumo_Extracao");

  // Demais abas (uma por entidade/tabela)
  for (const [sheetName, rows] of Object.entries(datasets)) {
    const ws = buildSheetFromRows(rows);
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  }

  const fileName = `TechControl_Base_Completa_BI_${hojeIso}.xlsx`;
  XLSX.writeFile(wb, fileName, { cellDates: true });

  return {
    fileName,
    totalRegistros,
    totalAbas: Object.keys(datasets).length + 1,
    resumo: resumoLinhas,
    erros
  };
}

const STAR_SCHEMA_SOURCES = [
  { key: "chamados", table: "chamados", orderBy: "created_date", label: "Chamados de TI" },
  { key: "chamados_facilities", table: "chamados_facilities", orderBy: "created_date", label: "Chamados Facilities" },
  { key: "requisicao_compras", table: "requisicao_compras", orderBy: "created_date", label: "Requisições de Compra" },
  { key: "centros_custo", table: "centros_custo", orderBy: "codigo", label: "Centros de Custo" },
  { key: "colaboradores", table: "colaboradores", orderBy: "nome_completo", label: "Colaboradores" },
  { key: "conformidade_ti", table: "conformidade_ti", orderBy: null, label: "Conformidade TI" },
  { key: "visao_patrimonio_consolidado", table: "visao_patrimonio_consolidado", orderBy: null, label: "Patrimônio Consolidado" },
  { key: "avaliacoes_equipamentos", table: "avaliacoes_equipamentos", orderBy: "data_avaliacao", label: "Vistorias de Equipamentos" },
  { key: "tarefas_manutencao", table: "tarefas_manutencao", orderBy: "created_date", label: "Tarefas de Manutenção" },
  { key: "reservas_equipamentos", table: "reservas_equipamentos", orderBy: "data_inicio", label: "Reservas de Equipamentos" },
  { key: "agendamentos_salas", table: "agendamentos_salas", orderBy: "data", label: "Agendamentos de Salas" },
  { key: "salas", table: "salas", orderBy: "nome", label: "Salas" },
  { key: "projetos_internos", table: "projetos_internos", orderBy: null, label: "Projetos Internos" },
  { key: "comunicados_artes", table: "comunicados_artes", orderBy: "data_evento", label: "Comunicados & Artes" }
];

/**
 * Gera Excel já limpo e modelado no padrão Star Schema (5 dimensões + 10 fatos) pronto para Power BI.
 */
export async function executarExtracaoStarSchemaBI({ onProgress } = {}) {
  const raw = {};
  const erros = [];
  let totalLidas = 0;

  for (let i = 0; i < STAR_SCHEMA_SOURCES.length; i++) {
    const src = STAR_SCHEMA_SOURCES[i];
    if (onProgress) {
      onProgress({
        current: i + 1,
        total: STAR_SCHEMA_SOURCES.length,
        moduleLabel: src.label,
        totalRegistros: totalLidas
      });
    }
    try {
      const rows = await fetchAllRowsPaginated(src.table, { orderBy: src.orderBy });
      raw[src.key] = rows;
      totalLidas += rows.length;
    } catch (err) {
      raw[src.key] = [];
      erros.push({ modulo: src.label, tabela: src.table, erro: err?.message || "Erro ao consultar" });
    }
  }

  const starSchema = buildStarSchemaFromRaw(raw);
  const wb = XLSX.utils.book_new();

  for (const [sheetName, rows] of Object.entries(starSchema.tabelas)) {
    const excelRows = rows.map((r) => {
      const out = {};
      for (const [k, v] of Object.entries(r)) {
        out[k] = normalizeExcelValue(k, v);
      }
      return out;
    });
    const ws = buildSheetFromRows(excelRows);
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  }

  const hojeIso = new Date().toISOString().split("T")[0];
  const fileName = `TechControl_PowerBI_Modelado_${hojeIso}.xlsx`;
  XLSX.writeFile(wb, fileName, { cellDates: true });

  return {
    fileName,
    totalRegistros: starSchema.metadata.total_registros,
    totalAbas: starSchema.metadata.total_tabelas,
    resumoLimpeza: starSchema.metadata.resumo_limpeza,
    erros
  };
}
