/**
 * Gerador completo de Projeto Power BI (.pbip + SemanticModel TMDL + Report PBIR)
 * com todas as 7 abas, cartões KPI, gráficos, tabelas e segmentadores já configurados,
 * empacotado em arquivo .zip pronto para extrair e abrir no Power BI Desktop.
 *
 * Módulo ESM puro (sem dependências externas).
 */

import { gerarScriptTMDL } from "./biStarSchema.js";

const SCHEMA_PBIP = "https://developer.microsoft.com/json-schemas/fabric/pbip/pbipProperties/1.0.0/schema.json";
const SCHEMA_PBISM = "https://developer.microsoft.com/json-schemas/fabric/item/semanticModel/definitionProperties/1.0.0/schema.json";
const SCHEMA_PBIR = "https://developer.microsoft.com/json-schemas/fabric/item/report/definitionProperties/2.0.0/schema.json";
const SCHEMA_VERSION = "https://developer.microsoft.com/json-schemas/fabric/item/report/definition/versionMetadata/1.0.0/schema.json";
const SCHEMA_REPORT = "https://developer.microsoft.com/json-schemas/fabric/item/report/definition/report/3.1.0/schema.json";
const SCHEMA_PAGES_META = "https://developer.microsoft.com/json-schemas/fabric/item/report/definition/pagesMetadata/1.0.0/schema.json";
const SCHEMA_PAGE = "https://developer.microsoft.com/json-schemas/fabric/item/report/definition/page/2.0.0/schema.json";
const SCHEMA_VISUAL = "https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/2.5.0/schema.json";

// ── Builders de Projeção e Visuais PBIR ──────────────────────────────────────

function mField(entity, property) {
  return {
    field: {
      Measure: {
        Expression: { SourceRef: { Entity: entity } },
        Property: property
      }
    },
    queryRef: `${entity}.${property}`,
    nativeQueryRef: property
  };
}

function cField(entity, property, active = false) {
  const obj = {
    field: {
      Column: {
        Expression: { SourceRef: { Entity: entity } },
        Property: property
      }
    },
    queryRef: `${entity}.${property}`,
    nativeQueryRef: property
  };
  if (active) obj.active = true;
  return obj;
}

function escapeDaxLiteral(str) {
  return String(str || "").replace(/'/g, "''");
}

function makeContainerObjects(titleText, isCard = false) {
  return {
    title: [
      {
        properties: {
          show: { expr: { Literal: { Value: "true" } } },
          text: { expr: { Literal: { Value: `'${escapeDaxLiteral(titleText)}'` } } },
          fontSize: { expr: { Literal: { Value: isCard ? "10D" : "11D" } } },
          bold: { expr: { Literal: { Value: isCard ? "false" : "true" } } },
          fontColor: { solid: { color: { expr: { Literal: { Value: isCard ? "'#64748B'" : "'#0F172A'" } } } } }
        }
      }
    ],
    border: [
      {
        properties: {
          show: { expr: { Literal: { Value: "true" } } },
          radius: { expr: { Literal: { Value: "8D" } } },
          color: { solid: { color: { expr: { Literal: { Value: "'#E2E8F0'" } } } } },
          width: { expr: { Literal: { Value: "1D" } } }
        }
      }
    ],
    background: [
      {
        properties: {
          show: { expr: { Literal: { Value: "true" } } },
          color: { solid: { color: { expr: { Literal: { Value: "'#FFFFFF'" } } } } }
        }
      }
    ]
  };
}

function wrapVisual(name, pos, visual) {
  return {
    $schema: SCHEMA_VISUAL,
    name,
    position: {
      x: pos.x,
      y: pos.y,
      z: pos.z ?? 100,
      width: pos.width,
      height: pos.height,
      tabOrder: pos.z ?? 100
    },
    visual
  };
}

function makeTextbox(name, pos, title, subtitle) {
  return wrapVisual(name, pos, {
    visualType: "textbox",
    objects: {
      general: [
        {
          properties: {
            paragraphs: [
              {
                textRuns: [
                  {
                    value: title,
                    textStyle: { fontWeight: "bold", fontSize: "16pt", color: "#0F172A" }
                  }
                ]
              },
              {
                textRuns: [
                  {
                    value: subtitle,
                    textStyle: { fontSize: "9pt", color: "#64748B" }
                  }
                ]
              }
            ]
          }
        }
      ]
    }
  });
}

function makeSlicer(name, pos, entity, prop, title) {
  return wrapVisual(name, pos, {
    visualType: "slicer",
    query: {
      queryState: {
        Values: {
          projections: [cField(entity, prop, true)]
        }
      }
    },
    objects: {
      data: [
        {
          properties: {
            mode: { expr: { Literal: { Value: "'Dropdown'" } } }
          }
        }
      ]
    },
    visualContainerObjects: makeContainerObjects(title, true)
  });
}

function makeCard(name, pos, entity, measureProp, title) {
  return wrapVisual(name, pos, {
    visualType: "card",
    query: {
      queryState: {
        Values: {
          projections: [mField(entity, measureProp)]
        }
      }
    },
    visualContainerObjects: makeContainerObjects(title || measureProp, true)
  });
}

function makeCategoryChart(visualType, name, pos, title, catEntity, catProp, yEntity, yMeasure, seriesCol = null) {
  const queryState = {
    Category: { projections: [cField(catEntity, catProp, true)] },
    Y: { projections: [mField(yEntity, yMeasure)] }
  };
  if (seriesCol) {
    queryState.Series = { projections: [cField(seriesCol[0], seriesCol[1], false)] };
  }
  return wrapVisual(name, pos, {
    visualType,
    query: { queryState },
    visualContainerObjects: makeContainerObjects(title)
  });
}

function makeComboChart(name, pos, title, catEntity, catProp, colMeasure, lineMeasure) {
  return wrapVisual(name, pos, {
    visualType: "lineClusteredColumnComboChart",
    query: {
      queryState: {
        Category: { projections: [cField(catEntity, catProp, true)] },
        ColumnY: { projections: [mField(colMeasure[0], colMeasure[1])] },
        LineY: { projections: [mField(lineMeasure[0], lineMeasure[1])] }
      }
    },
    visualContainerObjects: makeContainerObjects(title)
  });
}

function makeTable(name, pos, title, fields) {
  return wrapVisual(name, pos, {
    visualType: "tableEx",
    query: {
      queryState: {
        Values: {
          projections: fields.map(([e, p, isMeasure]) => (isMeasure ? mField(e, p) : cField(e, p)))
        }
      }
    },
    visualContainerObjects: makeContainerObjects(title)
  });
}

/**
 * Monta faixa de cabeçalho + 3 filtros globais + linha de cartões KPI em grade 1280x720.
 */
function buildPageShell(pageTitle, subtitle, cards) {
  const visuals = [
    makeTextbox("hdr_title", { x: 16, y: 12, width: 620, height: 52, z: 10 }, pageTitle, subtitle),
    makeSlicer("flt_ano", { x: 652, y: 12, width: 140, height: 52, z: 20 }, "dCalendario", "ano", "Ano"),
    makeSlicer("flt_mes", { x: 804, y: 12, width: 210, height: 52, z: 30 }, "dCalendario", "mes_ano", "Mês / Ano"),
    makeSlicer("flt_area", { x: 1026, y: 12, width: 238, height: 52, z: 40 }, "dColaboradores", "area", "Área")
  ];

  const count = cards.length;
  const totalW = 1248;
  const gap = 12;
  const cardW = Math.floor((totalW - gap * (count - 1)) / count);

  cards.forEach(([entity, measure, label], idx) => {
    visuals.push(
      makeCard(
        `kpi_${idx + 1}`,
        { x: 16 + idx * (cardW + gap), y: 74, width: cardW, height: 90, z: 100 + idx * 10 },
        entity,
        measure,
        label
      )
    );
  });

  return visuals;
}

function buildReportPages() {
  // Grade útil dos gráficos: y=176..704 (altura total 528), x=16..1264 (largura 1248)
  const ROW1 = { y: 176, height: 258 };
  const ROW2 = { y: 446, height: 258 };
  const FULL_H = { y: 176, height: 528 };
  const LEFT = { x: 16, width: 618 };
  const RIGHT = { x: 646, width: 618 };

  return [
    {
      id: "p01exec",
      displayName: "Visão Executiva",
      visuals: [
        ...buildPageShell(
          "TechControl BI · Visão Executiva",
          "Resumo geral de atendimentos, compras, parque tecnológico e projetos",
          [
            ["fChamadosTI", "Total Chamados TI", "Chamados TI"],
            ["fChamadosTI", "% Resolução Chamados TI", "% Resolução TI"],
            ["fChamadosFacilities", "Total Chamados Facilities", "Facilities"],
            ["fRequisicoesCompra", "Valor Total Compras", "Compras Aprovadas"],
            ["dAtivosTI", "Total Ativos TI", "Ativos de TI"],
            ["fProjetosTI", "Total Projetos TI", "Projetos TI"]
          ]
        ),
        makeComboChart(
          "v_evolucao_mensal",
          { ...LEFT, ...ROW1, z: 200 },
          "Evolução Mensal: Chamados TI (Coluna) x Requisições Compra (Linha)",
          "dCalendario",
          "mes_ano",
          ["fChamadosTI", "Total Chamados TI"],
          ["fRequisicoesCompra", "Total Requisições Compra"]
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_demanda_area",
          { ...RIGHT, ...ROW1, z: 210 },
          "Demandas de TI por Área Solicitante",
          "dColaboradores",
          "area",
          "fChamadosTI",
          "Total Chamados TI"
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_compras_cc",
          { ...LEFT, ...ROW2, z: 220 },
          "Valor Aprovado em Compras por Centro de Custo",
          "dCentrosCusto",
          "codigo_nome",
          "fRequisicoesCompra",
          "Valor Total Compras"
        ),
        makeCategoryChart(
          "donutChart",
          "v_vistorias_resumo",
          { ...RIGHT, ...ROW2, z: 230 },
          "Classificação Geral das Vistorias de TI",
          "fVistoriasTI",
          "classificacao",
          "fVistoriasTI",
          "Total Vistorias TI"
        )
      ]
    },
    {
      id: "p02chamados",
      displayName: "Chamados TI & SLA",
      visuals: [
        ...buildPageShell(
          "Chamados de TI, SLA & Terceiros",
          "Desempenho do suporte técnico, tempos de resolução, avaliações e parceiros",
          [
            ["fChamadosTI", "Total Chamados TI", "Total Chamados"],
            ["fChamadosTI", "Chamados TI Em Aberto", "Em Aberto"],
            ["fChamadosTI", "Tempo Médio Útil TI (h)", "Tempo Médio Útil (h)"],
            ["fChamadosTI", "Nota Média TI", "Nota Média (0-5)"],
            ["fChamadosTI", "Chamados com Terceiros", "Com Terceiros"]
          ]
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_ti_tipo",
          { ...LEFT, ...ROW1, z: 200 },
          "Chamados por Tipo de Solicitação",
          "fChamadosTI",
          "tipo_solicitacao",
          "fChamadosTI",
          "Total Chamados TI"
        ),
        makeCategoryChart(
          "stackedBarChart",
          "v_ti_responsavel",
          { ...RIGHT, ...ROW1, z: 210 },
          "Chamados por Responsável e Status",
          "fChamadosTI",
          "responsavel",
          "fChamadosTI",
          "Total Chamados TI",
          ["fChamadosTI", "status"]
        ),
        makeCategoryChart(
          "clusteredColumnChart",
          "v_ti_urgencia",
          { ...LEFT, ...ROW2, z: 220 },
          "Distribuição por Urgência",
          "fChamadosTI",
          "urgencia",
          "fChamadosTI",
          "Total Chamados TI"
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_ti_terceiros",
          { ...RIGHT, ...ROW2, z: 230 },
          "Atuação de Empresas Terceiras",
          "fChamadosTI",
          "terceiro_empresa",
          "fChamadosTI",
          "Total Chamados TI"
        )
      ]
    },
    {
      id: "p03facilities",
      displayName: "Facilities",
      visuals: [
        ...buildPageShell(
          "Facilities & Manutenção Predial",
          "Solicitações prediais, prestadores, orçamentos e satisfação interna",
          [
            ["fChamadosFacilities", "Total Chamados Facilities", "Solicitações"],
            ["fChamadosFacilities", "% Conclusão Facilities", "% Conclusão"],
            ["fChamadosFacilities", "Valor Orçado Facilities", "Total Orçado"],
            ["fChamadosFacilities", "Nota Média Facilities", "Nota Média"]
          ]
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_fac_tipo",
          { ...LEFT, ...ROW1, z: 200 },
          "Chamados por Tipo de Serviço",
          "fChamadosFacilities",
          "tipo_servico",
          "fChamadosFacilities",
          "Total Chamados Facilities"
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_fac_area",
          { ...RIGHT, ...ROW1, z: 210 },
          "Solicitações por Área / Departamento",
          "fChamadosFacilities",
          "area_departamento",
          "fChamadosFacilities",
          "Total Chamados Facilities"
        ),
        makeTable(
          "v_fac_tabela",
          { x: 16, width: 1248, ...ROW2, z: 220 },
          "Detalhamento das Solicitações Prediais",
          [
            ["fChamadosFacilities", "numero_solicitacao", false],
            ["fChamadosFacilities", "data_abertura_date", false],
            ["fChamadosFacilities", "tipo_servico", false],
            ["fChamadosFacilities", "local_ocorrencia", false],
            ["fChamadosFacilities", "prioridade", false],
            ["fChamadosFacilities", "status", false],
            ["fChamadosFacilities", "fornecedor_nome", false],
            ["fChamadosFacilities", "orcamento_valor", false]
          ]
        )
      ]
    },
    {
      id: "p04compras",
      displayName: "Compras & SAP",
      visuals: [
        ...buildPageShell(
          "Compras, Diretoria & Controle SAP",
          "Aprovações da Diretoria, lançamento no SAP, prazos de entrega e custos",
          [
            ["fRequisicoesCompra", "Total Requisições Compra", "Requisições"],
            ["fRequisicoesCompra", "Compras Aprovadas", "Aprovadas"],
            ["fRequisicoesCompra", "Valor Total Compras", "Valor Aprovado"],
            ["fRequisicoesCompra", "Pendentes Lançar SAP", "Lançar no SAP"],
            ["fRequisicoesCompra", "Lead Time Médio Aprovação (d)", "Média Aprovação (d)"],
            ["fRequisicoesCompra", "Lead Time Médio Entrega (d)", "Média Entrega (d)"]
          ]
        ),
        makeCategoryChart(
          "funnel",
          "v_compras_funil",
          { ...LEFT, ...ROW1, z: 200 },
          "Funil de Etapas Pós-Aprovação",
          "fRequisicoesCompra",
          "etapa_compra",
          "fRequisicoesCompra",
          "Total Requisições Compra"
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_compras_fornecedor",
          { ...RIGHT, ...ROW1, z: 210 },
          "Gasto Aprovado por Fornecedor",
          "fRequisicoesCompra",
          "cotacao_fornecedor",
          "fRequisicoesCompra",
          "Valor Total Compras"
        ),
        makeTable(
          "v_compras_tabela",
          { x: 16, width: 1248, ...ROW2, z: 220 },
          "Acompanhamento de Pedidos SAP e Entregas",
          [
            ["fRequisicoesCompra", "numero_requisicao", false],
            ["fRequisicoesCompra", "item", false],
            ["fRequisicoesCompra", "colaborador_area", false],
            ["fRequisicoesCompra", "status", false],
            ["fRequisicoesCompra", "etapa_compra", false],
            ["fRequisicoesCompra", "sap_pedido_numero", false],
            ["fRequisicoesCompra", "cotacao_fornecedor", false],
            ["fRequisicoesCompra", "cotacao_valor", false],
            ["fRequisicoesCompra", "previsao_entrega_date", false],
            ["fRequisicoesCompra", "entrega_data_date", false]
          ]
        )
      ]
    },
    {
      id: "p05parque",
      displayName: "Parque TI & Vistorias",
      visuals: [
        ...buildPageShell(
          "Parque Tecnológico, Vistorias & Conformidade",
          "Saúde dos equipamentos, vida útil, antivírus e backlog de manutenção",
          [
            ["dAtivosTI", "Total Ativos TI", "Total Ativos"],
            ["dAtivosTI", "Ativos Fora Vida Útil", "Fora Vida Útil"],
            ["dAtivosTI", "% Sem Antivírus", "% Sem Antivírus"],
            ["dAtivosTI", "Valor Total Patrimônio TI", "Patrimônio TI"],
            ["fVistoriasTI", "Equipamentos para Upgrade/Troca", "Upgrade/Substituir"],
            ["fTarefasManutencao", "Tarefas Manutenção Pendentes", "Tarefas Pendentes"]
          ]
        ),
        makeCategoryChart(
          "donutChart",
          "v_parque_class",
          { x: 16, width: 400, ...ROW1, z: 200 },
          "Resultado das Vistorias",
          "fVistoriasTI",
          "classificacao",
          "fVistoriasTI",
          "Total Vistorias TI"
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_parque_vida",
          { x: 428, width: 410, ...ROW1, z: 210 },
          "Conformidade de Vida Útil por Status do Ativo",
          "dAtivosTI",
          "status",
          "dAtivosTI",
          "Total Ativos TI",
          ["dAtivosTI", "status_vida_util"]
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_parque_tarefas",
          { x: 850, width: 414, ...ROW1, z: 220 },
          "Tarefas de Manutenção por Origem",
          "fTarefasManutencao",
          "origem",
          "fTarefasManutencao",
          "Tarefas Manutenção Pendentes"
        ),
        makeTable(
          "v_parque_tabela",
          { x: 16, width: 1248, ...ROW2, z: 230 },
          "Inventário de Ativos e Conformidade",
          [
            ["dAtivosTI", "etiqueta_interna", false],
            ["dAtivosTI", "maquina", false],
            ["dAtivosTI", "tipo", false],
            ["dAtivosTI", "status", false],
            ["dAtivosTI", "colaborador_nome", false],
            ["dAtivosTI", "colaborador_area", false],
            ["dAtivosTI", "antivirus", false],
            ["dAtivosTI", "status_formatacao", false],
            ["dAtivosTI", "status_vida_util", false]
          ]
        )
      ]
    },
    {
      id: "p06operacoes",
      displayName: "Salas, Reservas & Projetos",
      visuals: [
        ...buildPageShell(
          "Reservas de Notebooks, Salas & Projetos TI",
          "Ocupação de espaços, empréstimos de equipamentos e portfólio de projetos",
          [
            ["fReservasNotebooks", "Total Reservas Notebooks", "Reservas Notebooks"],
            ["fReservasNotebooks", "Horas Reservadas Notebooks", "Horas Notebooks"],
            ["fAgendamentosSalas", "Total Agendamentos Salas", "Agendamentos Salas"],
            ["fAgendamentosSalas", "Horas Ocupação Salas", "Horas Salas"],
            ["fProjetosTI", "Total Projetos TI", "Projetos TI"],
            ["fProjetosTI", "Custo Real Projetos", "Custo Real Projetos"]
          ]
        ),
        makeCategoryChart(
          "clusteredColumnChart",
          "v_salas_mes",
          { ...LEFT, ...ROW1, z: 200 },
          "Agendamentos de Salas por Mês",
          "dCalendario",
          "mes_ano",
          "fAgendamentosSalas",
          "Total Agendamentos Salas",
          ["dSalas", "nome"]
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_projetos_status",
          { ...RIGHT, ...ROW1, z: 210 },
          "Portfólio de Projetos Internos por Status",
          "fProjetosTI",
          "status",
          "fProjetosTI",
          "Total Projetos TI"
        ),
        makeTable(
          "v_projetos_tabela",
          { x: 16, width: 1248, ...ROW2, z: 220 },
          "Projetos Estratégicos de TI (Prazos e Custos)",
          [
            ["fProjetosTI", "codigo_projeto", false],
            ["fProjetosTI", "titulo", false],
            ["fProjetosTI", "status", false],
            ["fProjetosTI", "prioridade", false],
            ["fProjetosTI", "responsavel_nome", false],
            ["fProjetosTI", "custo_estimado", false],
            ["fProjetosTI", "custo_real", false],
            ["fProjetosTI", "data_fim_prevista", false]
          ]
        )
      ]
    },
    {
      id: "p07pessoas",
      displayName: "Pessoas & Comunicados",
      visuals: [
        ...buildPageShell(
          "Colaboradores & Comunicados Internos",
          "Quadro de pessoas ativas por área e agenda de endomarketing",
          [
            ["dColaboradores", "Colaboradores Ativos", "Colaboradores Ativos"],
            ["dColaboradores", "Colaboradores Desligados", "Desligados"],
            ["fComunicados", "Total Comunicados", "Comunicados Gerados"]
          ]
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_pessoas_area",
          { ...LEFT, ...ROW1, z: 200 },
          "Colaboradores por Área",
          "dColaboradores",
          "area",
          "dColaboradores",
          "Colaboradores Ativos"
        ),
        makeCategoryChart(
          "clusteredColumnChart",
          "v_comunicados_tipo",
          { ...RIGHT, ...ROW1, z: 210 },
          "Comunicados por Tipo",
          "fComunicados",
          "tipo_comunicado",
          "fComunicados",
          "Total Comunicados"
        ),
        makeTable(
          "v_pessoas_tabela",
          { x: 16, width: 1248, ...ROW2, z: 220 },
          "Quadro de Colaboradores (Sem registros de teste)",
          [
            ["dColaboradores", "nome_completo", false],
            ["dColaboradores", "area", false],
            ["dColaboradores", "cargo", false],
            ["dColaboradores", "tipo_funcionario", false],
            ["dColaboradores", "local_trabalho", false],
            ["dColaboradores", "status", false],
            ["dColaboradores", "data_admissao", false]
          ]
        )
      ]
    }
  ];
}

// ── Empacotador ZIP puro (STORE / sem compressão, compatível com Windows Explorer) ─

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function createZipUint8Array(fileMap) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const [rawPath, rawContent] of Object.entries(fileMap)) {
    const nameBytes = encoder.encode(rawPath.replace(/\\/g, "/"));
    const dataBytes = rawContent instanceof Uint8Array ? rawContent : encoder.encode(String(rawContent));
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    // Local File Header (30 bytes + name)
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // STORE (uncompressed)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lfh.set(nameBytes, 30);

    // Central Directory Header (46 bytes + name)
    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cdh.set(nameBytes, 46);

    localParts.push(lfh, dataBytes);
    centralParts.push(cdh);
    offset += lfh.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  const entryCount = Object.keys(fileMap).length;
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entryCount, true);
  ev.setUint16(10, entryCount, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const part of localParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  out.set(eocd, cursor);
  return out;
}

// ── Montagem completa dos arquivos PBIP ─────────────────────────────────────

export function buildPbipFiles({ apiBaseUrl, token }) {
  const files = {};
  const putJson = (p, obj) => {
    files[p] = `${JSON.stringify(obj, null, 2)}\n`;
  };

  // 1. Raiz .pbip
  putJson("TechControl_BI.pbip", {
    $schema: SCHEMA_PBIP,
    version: "1.0",
    artifacts: [{ report: { path: "TechControl_BI.Report" } }],
    settings: { enableAutoRecovery: true }
  });

  // 2. SemanticModel (TMDL quebrado em arquivos modulares)
  putJson("TechControl_BI.SemanticModel/definition.pbism", {
    $schema: SCHEMA_PBISM,
    version: "4.2",
    settings: {}
  });

  files["TechControl_BI.SemanticModel/definition/database.tmdl"] =
    "database TechControl_BI\n\tcompatibilityLevel: 1600\n";

  const fullTmdl = gerarScriptTMDL(apiBaseUrl, token);
  const bodyLines = fullTmdl.split("\n").slice(1); // remove "createOrReplace"
  const tableSections = [];
  const relLines = [];
  let curTable = null;
  let sectionMode = null;

  for (const line of bodyLines) {
    if (line.startsWith("\ttable ")) {
      sectionMode = "table";
      curTable = { name: line.slice(7).trim(), lines: [line.slice(1)] };
      tableSections.push(curTable);
    } else if (line.startsWith("\trelationship ")) {
      sectionMode = "rel";
      curTable = null;
      relLines.push(line.slice(1));
    } else if (sectionMode === "table" && curTable) {
      curTable.lines.push(line.startsWith("\t") ? line.slice(1) : line);
    } else if (sectionMode === "rel") {
      relLines.push(line.startsWith("\t") ? line.slice(1) : line);
    }
  }

  files["TechControl_BI.SemanticModel/definition/model.tmdl"] = [
    "model Model",
    "\tculture: pt-BR",
    "\tdefaultPowerBIDataSourceVersion: powerBI_V3",
    "\tdiscourageImplicitMeasures",
    "",
    ...tableSections.map((t) => `ref table ${t.name}`),
    ""
  ].join("\n");

  for (const t of tableSections) {
    files[`TechControl_BI.SemanticModel/definition/tables/${t.name}.tmdl`] = `${t.lines.join("\n").trim()}\n`;
  }
  files["TechControl_BI.SemanticModel/definition/relationships.tmdl"] = `${relLines.join("\n").trim()}\n`;

  // 3. Report (PBIR)
  putJson("TechControl_BI.Report/definition.pbir", {
    $schema: SCHEMA_PBIR,
    version: "4.0",
    datasetReference: {
      byPath: { path: "../TechControl_BI.SemanticModel" }
    }
  });

  putJson("TechControl_BI.Report/definition/version.json", {
    $schema: SCHEMA_VERSION,
    version: "2.0.0"
  });

  putJson("TechControl_BI.Report/definition/report.json", {
    $schema: SCHEMA_REPORT,
    themeCollection: {},
    settings: {
      useStylableVisualContainerHeader: true,
      exportDataMode: "AllowSummarized",
      defaultDrillFilterOtherVisuals: true,
      allowChangeFilterTypes: true,
      useEnhancedTooltips: true,
      useDefaultAggregateDisplayName: true
    }
  });

  const pages = buildReportPages();
  putJson("TechControl_BI.Report/definition/pages/pages.json", {
    $schema: SCHEMA_PAGES_META,
    pageOrder: pages.map((p) => p.id),
    activePageName: pages[0].id
  });

  for (const p of pages) {
    putJson(`TechControl_BI.Report/definition/pages/${p.id}/page.json`, {
      $schema: SCHEMA_PAGE,
      name: p.id,
      displayName: p.displayName,
      displayOption: "FitToPage",
      height: 720,
      width: 1280,
      objects: {
        background: [
          {
            properties: {
              color: { solid: { color: { expr: { Literal: { Value: "'#F8FAFC'" } } } } },
              transparency: { expr: { Literal: { Value: "0D" } } }
            }
          }
        ]
      }
    });

    for (const v of p.visuals) {
      putJson(`TechControl_BI.Report/definition/pages/${p.id}/visuals/${v.name}/visual.json`, v);
    }
  }

  files["LEIA-ME.txt"] = [
    "TechControl BI — Projeto Power BI Pronto (.pbip)",
    "================================================",
    "",
    "Como abrir com todas as 7 abas, graficos, relacionamentos e 38 medidas prontas:",
    "1. Extraia TODO o conteudo deste arquivo .zip para uma pasta no seu computador.",
    "2. De dois cliques no arquivo: TechControl_BI.pbip",
    "3. No Power BI Desktop, clique em 'Atualizar' (aba Pagina Inicial).",
    "   Se pedir metodo de autenticacao para Web.Contents, escolha 'Anonimo' (o token ja vai na URL).",
    "",
    "Observacao sobre versao:",
    "Se o seu Power BI Desktop pedir para ativar o formato PBIR, acesse:",
    "Arquivo -> Opcoes e configuracoes -> Opcoes -> Recursos de visualizacao ->",
    "marque 'Armazenar relatorios usando formato de relatorio aprimorado do Power BI (PBIR)' e reabra.",
    ""
  ].join("\r\n");

  return files;
}

export function gerarZipProjetoPowerBI({ apiBaseUrl, token }) {
  const rawFiles = buildPbipFiles({ apiBaseUrl, token });
  const wrappedFiles = {};
  for (const [k, v] of Object.entries(rawFiles)) {
    wrappedFiles[`TechControl_BI/${k}`] = v;
  }
  return createZipUint8Array(wrappedFiles);
}
