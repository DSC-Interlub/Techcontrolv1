/**
 * Gerador completo de Projeto Power BI (.pbip + SemanticModel TMDL + Report PBIR)
 * com visual CRM moderno (1440x810 widescreen, sidebar escura com navegação entre páginas,
 * tema corporativo customizado, cartões KPI com sombra e padding, rótulos de dados e cabeçalhos amigáveis).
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

const PAGE_W = 1440;
const PAGE_H = 810;
const SIDEBAR_W = 208;
const TOPBAR_H = 68;

const NAV_ITEMS = [
  { id: "p01exec", label: "Visão Executiva" },
  { id: "p02chamados", label: "Chamados TI & SLA" },
  { id: "p03facilities", label: "Facilities" },
  { id: "p04compras", label: "Compras & SAP" },
  { id: "p05parque", label: "Parque TI & Vistorias" },
  { id: "p06operacoes", label: "Salas & Projetos" },
  { id: "p07pessoas", label: "Pessoas & Comunicados" }
];

// ── Tema Corporativo CRM ────────────────────────────────────────────────────

function buildCrmThemeJson() {
  return {
    name: "TechControl_CRM",
    dataColors: [
      "#4F46E5",
      "#10B981",
      "#0EA5E9",
      "#F59E0B",
      "#F43F5E",
      "#8B5CF6",
      "#14B8A6",
      "#64748B"
    ],
    foreground: "#0F172A",
    background: "#FFFFFF",
    tableAccent: "#4F46E5",
    good: "#10B981",
    neutral: "#F59E0B",
    bad: "#EF4444",
    textClasses: {
      callout: { fontSize: 22, fontFace: "Segoe UI Semibold", color: "#0F172A" },
      title: { fontSize: 11, fontFace: "Segoe UI Semibold", color: "#0F172A" },
      header: { fontSize: 10, fontFace: "Segoe UI Semibold", color: "#334155" },
      label: { fontSize: 9, fontFace: "Segoe UI", color: "#475569" }
    },
    visualStyles: {
      "*": {
        "*": {
          background: [{ show: true, color: { solid: { color: "#FFFFFF" } }, transparency: 0 }],
          border: [{ show: true, color: { solid: { color: "#E2E8F0" } }, radius: 10, width: 1 }],
          dropShadow: [
            {
              show: true,
              color: { solid: { color: "#0F172A" } },
              transparency: 93,
              shadowBlur: 8,
              shadowDistance: 2
            }
          ],
          visualHeader: [
            {
              background: { solid: { color: "#FFFFFF" } },
              foreground: { solid: { color: "#64748B" } },
              transparency: 0
            }
          ]
        }
      },
      card: {
        "*": {
          labels: [{ fontSize: 22, fontFamily: "Segoe UI Semibold", color: { solid: { color: "#0F172A" } }, labelDisplayUnits: 1 }],
          categoryLabels: [{ show: false }]
        }
      },
      clusteredBarChart: {
        "*": {
          labels: [{ show: true, fontSize: 9, color: { solid: { color: "#334155" } } }],
          categoryAxis: [{ show: true, showAxisTitle: false, fontSize: 9, labelColor: { solid: { color: "#334155" } } }],
          valueAxis: [{ show: false, showAxisTitle: false }]
        }
      },
      stackedBarChart: {
        "*": {
          labels: [{ show: true, fontSize: 9 }],
          categoryAxis: [{ show: true, showAxisTitle: false, fontSize: 9, labelColor: { solid: { color: "#334155" } } }],
          valueAxis: [{ show: false, showAxisTitle: false }],
          legend: [{ show: true, position: "Top", showTitle: false, fontSize: 9 }]
        }
      },
      clusteredColumnChart: {
        "*": {
          labels: [{ show: true, fontSize: 9, color: { solid: { color: "#334155" } } }],
          categoryAxis: [{ show: true, showAxisTitle: false, fontSize: 9, labelColor: { solid: { color: "#334155" } } }],
          valueAxis: [{ show: false, showAxisTitle: false }],
          legend: [{ show: true, position: "Top", showTitle: false, fontSize: 9 }]
        }
      },
      lineClusteredColumnComboChart: {
        "*": {
          labels: [{ show: true, fontSize: 9 }],
          categoryAxis: [{ show: true, showAxisTitle: false, fontSize: 9, labelColor: { solid: { color: "#334155" } } }],
          valueAxis: [{ show: true, showAxisTitle: false, fontSize: 8, gridlineColor: { solid: { color: "#F1F5F9" } } }],
          legend: [{ show: true, position: "Top", showTitle: false, fontSize: 9 }]
        }
      },
      donutChart: {
        "*": {
          labels: [{ show: true, labelStyle: "Data value, percent of total", fontSize: 9 }],
          legend: [{ show: true, position: "RightCenter", showTitle: false, fontSize: 9 }]
        }
      },
      funnel: {
        "*": {
          labels: [{ show: true, fontSize: 10 }],
          categoryLabels: [{ show: true, fontSize: 10, color: { solid: { color: "#1E293B" } } }]
        }
      },
      tableEx: {
        "*": {
          grid: [
            {
              gridVertical: false,
              gridHorizontal: true,
              gridHorizontalColor: { solid: { color: "#F1F5F9" } },
              outlineColor: { solid: { color: "#E2E8F0" } },
              rowPadding: 5
            }
          ],
          columnHeaders: [
            {
              backColor: { solid: { color: "#F8FAFC" } },
              fontColor: { solid: { color: "#334155" } },
              fontSize: 9,
              fontFamily: "Segoe UI Semibold"
            }
          ],
          values: [
            {
              fontColorPrimary: { solid: { color: "#0F172A" } },
              backColorPrimary: { solid: { color: "#FFFFFF" } },
              backColorSecondary: { solid: { color: "#F8FAFC" } },
              fontSize: 9,
              fontFamily: "Segoe UI"
            }
          ]
        }
      }
    }
  };
}

// ── Helpers PBIR ────────────────────────────────────────────────────────────

function lit(v) {
  return { expr: { Literal: { Value: v } } };
}

function solidColor(hex) {
  return { solid: { color: lit(`'${hex}'`) } };
}

function escapeDaxLiteral(str) {
  return String(str || "").replace(/'/g, "''");
}

function mField(entity, property, displayName = null) {
  const out = {
    field: {
      Measure: {
        Expression: { SourceRef: { Entity: entity } },
        Property: property
      }
    },
    queryRef: `${entity}.${property}`,
    nativeQueryRef: property
  };
  if (displayName) out.displayName = displayName;
  return out;
}

function cField(entity, property, { active = false, displayName = null } = {}) {
  const out = {
    field: {
      Column: {
        Expression: { SourceRef: { Entity: entity } },
        Property: property
      }
    },
    queryRef: `${entity}.${property}`,
    nativeQueryRef: property
  };
  if (active) out.active = true;
  if (displayName) out.displayName = displayName;
  return out;
}

function makeCardContainer(titleText, { isCard = false, isSlicer = false } = {}) {
  return {
    title: [
      {
        properties: {
          show: lit("true"),
          text: lit(`'${escapeDaxLiteral(titleText)}'`),
          fontSize: lit(isCard ? "9D" : isSlicer ? "8D" : "11D"),
          bold: lit("true"),
          fontColor: solidColor(isCard || isSlicer ? "#64748B" : "#0F172A")
        }
      }
    ],
    border: [
      {
        properties: {
          show: lit("true"),
          radius: lit(isSlicer ? "8D" : "10D"),
          color: solidColor(isSlicer ? "#CBD5E1" : "#E2E8F0"),
          width: lit("1D")
        }
      }
    ],
    background: [
      {
        properties: {
          show: lit("true"),
          color: solidColor(isSlicer ? "#F8FAFC" : "#FFFFFF")
        }
      }
    ],
    dropShadow: [
      {
        properties: {
          show: lit(isSlicer ? "false" : "true"),
          color: solidColor("#0F172A"),
          transparency: lit("93D"),
          shadowBlur: lit("8D"),
          shadowDistance: lit("2D")
        }
      }
    ],
    padding: [
      {
        properties: {
          top: lit(isSlicer ? "2D" : "8D"),
          bottom: lit(isSlicer ? "2D" : "8D"),
          left: lit(isSlicer ? "8D" : "12D"),
          right: lit(isSlicer ? "8D" : "12D")
        }
      }
    ]
  };
}

function noContainerChrome() {
  return {
    background: [{ properties: { show: lit("false") } }],
    border: [{ properties: { show: lit("false") } }],
    dropShadow: [{ properties: { show: lit("false") } }]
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

function makeShapeRect(name, pos, fillHex, borderBottomHex = null) {
  return wrapVisual(name, pos, {
    visualType: "shape",
    objects: {
      shape: [{ properties: { tileShape: lit("'rectangle'") } }],
      fill: [{ properties: { show: lit("true"), fillColor: solidColor(fillHex), transparency: lit("0D") } }],
      outline: [
        {
          properties: {
            show: lit(borderBottomHex ? "true" : "false"),
            ...(borderBottomHex ? { lineColor: solidColor(borderBottomHex), weight: lit("1D") } : {})
          }
        }
      ]
    },
    visualContainerObjects: noContainerChrome()
  });
}

function makeTextbox(name, pos, title, subtitle, { dark = false } = {}) {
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
                    textStyle: {
                      fontWeight: "bold",
                      fontSize: dark ? "14pt" : "15pt",
                      color: dark ? "#FFFFFF" : "#0F172A"
                    }
                  }
                ]
              },
              {
                textRuns: [
                  {
                    value: subtitle,
                    textStyle: {
                      fontSize: "9pt",
                      color: dark ? "#94A3B8" : "#64748B"
                    }
                  }
                ]
              }
            ]
          }
        }
      ]
    },
    visualContainerObjects: noContainerChrome()
  });
}

function makeNavButton(name, pos, targetPageId, label, isActive) {
  return wrapVisual(name, pos, {
    visualType: "actionButton",
    objects: {
      shape: [{ properties: { tileShape: lit("'roundedRectangle'"), roundEdge: lit("8D") } }],
      text: [
        {
          properties: {
            show: lit("true"),
            text: lit(`'${escapeDaxLiteral(label)}'`),
            fontColor: solidColor(isActive ? "#FFFFFF" : "#CBD5E1"),
            fontSize: lit("10D"),
            bold: lit(isActive ? "true" : "false"),
            horizontalAlignment: lit("'left'"),
            leftMargin: lit("12D")
          }
        }
      ],
      fill: [
        {
          properties: {
            show: lit("true"),
            fillColor: solidColor(isActive ? "#4F46E5" : "#1E293B"),
            transparency: lit(isActive ? "0D" : "35D")
          }
        }
      ],
      outline: [{ properties: { show: lit("false") } }]
    },
    visualContainerObjects: {
      ...noContainerChrome(),
      visualLink: [
        {
          properties: {
            show: lit("true"),
            type: lit("'PageNavigation'"),
            navigationSection: lit(`'${targetPageId}'`)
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
          projections: [cField(entity, prop, { active: true })]
        }
      }
    },
    objects: {
      data: [{ properties: { mode: lit("'Dropdown'") } }],
      header: [{ properties: { show: lit("false") } }]
    },
    visualContainerObjects: makeCardContainer(title, { isSlicer: true })
  });
}

function makeCard(name, pos, entity, measureProp, title, valueColor = "#0F172A") {
  return wrapVisual(name, pos, {
    visualType: "card",
    query: {
      queryState: {
        Values: {
          projections: [mField(entity, measureProp)]
        }
      }
    },
    objects: {
      labels: [
        {
          properties: {
            color: solidColor(valueColor),
            fontSize: lit("22D"),
            fontFamily: lit("'Segoe UI Semibold'"),
            labelDisplayUnits: lit("1D")
          }
        }
      ],
      categoryLabels: [{ properties: { show: lit("false") } }]
    },
    visualContainerObjects: makeCardContainer(title, { isCard: true })
  });
}

function makeCategoryChart(
  visualType,
  name,
  pos,
  title,
  catEntity,
  catProp,
  yEntity,
  yMeasure,
  { seriesCol = null, sortDesc = true, yLabel = null } = {}
) {
  const queryState = {
    Category: { projections: [cField(catEntity, catProp, { active: true })] },
    Y: { projections: [mField(yEntity, yMeasure, yLabel)] }
  };
  if (seriesCol) {
    queryState.Series = { projections: [cField(seriesCol[0], seriesCol[1])] };
  }

  const query = { queryState };
  if (sortDesc) {
    query.sortDefinition = {
      sort: [
        {
          field: {
            Measure: {
              Expression: { SourceRef: { Entity: yEntity } },
              Property: yMeasure
            }
          },
          direction: "Descending"
        }
      ]
    };
  }

  return wrapVisual(name, pos, {
    visualType,
    query,
    objects: {
      labels: [{ properties: { show: lit("true") } }],
      categoryAxis: [{ properties: { show: lit("true"), showAxisTitle: lit("false") } }],
      valueAxis: [{ properties: { show: lit("false"), showAxisTitle: lit("false") } }]
    },
    visualContainerObjects: makeCardContainer(title)
  });
}

function makeComboChart(name, pos, title, catEntity, catProp, colMeasure, lineMeasure) {
  return wrapVisual(name, pos, {
    visualType: "lineClusteredColumnComboChart",
    query: {
      queryState: {
        Category: { projections: [cField(catEntity, catProp, { active: true })] },
        ColumnY: { projections: [mField(colMeasure[0], colMeasure[1], colMeasure[2])] },
        LineY: { projections: [mField(lineMeasure[0], lineMeasure[1], lineMeasure[2])] }
      }
    },
    objects: {
      labels: [{ properties: { show: lit("true") } }],
      categoryAxis: [{ properties: { show: lit("true"), showAxisTitle: lit("false") } }],
      valueAxis: [{ properties: { show: lit("true"), showAxisTitle: lit("false") } }]
    },
    visualContainerObjects: makeCardContainer(title)
  });
}

function makeTable(name, pos, title, fields) {
  return wrapVisual(name, pos, {
    visualType: "tableEx",
    query: {
      queryState: {
        Values: {
          projections: fields.map(([e, p, displayName, isMeasure = false]) =>
            isMeasure ? mField(e, p, displayName) : cField(e, p, { displayName })
          )
        }
      }
    },
    visualContainerObjects: makeCardContainer(title)
  });
}

// ── Shell CRM (Sidebar + Topbar + KPIs) ─────────────────────────────────────

function buildCrmPageShell(activePageId, pageTitle, subtitle, cards) {
  const visuals = [
    // Sidebar escura esquerda + Header branco superior
    makeShapeRect("bg_sidebar", { x: 0, y: 0, width: SIDEBAR_W, height: PAGE_H, z: 1 }, "#0F172A"),
    makeShapeRect("bg_topbar", { x: SIDEBAR_W, y: 0, width: PAGE_W - SIDEBAR_W, height: TOPBAR_H, z: 2 }, "#FFFFFF", "#E2E8F0"),

    // Marca na sidebar
    makeTextbox("brand_title", { x: 14, y: 16, width: 180, height: 50, z: 20 }, "TechControl", "BI & Analytics", { dark: true }),

    // Rodapé discreto da sidebar
    makeTextbox("brand_footer", { x: 14, y: 760, width: 180, height: 38, z: 20 }, "Star Schema", "Cache anti-sobrecarga ativo", { dark: true }),

    // Título da página + 3 filtros globais no topbar
    makeTextbox("hdr_title", { x: 228, y: 11, width: 490, height: 48, z: 20 }, pageTitle, subtitle),
    makeSlicer("flt_ano", { x: 740, y: 10, width: 130, height: 48, z: 30 }, "dCalendario", "ano", "Ano"),
    makeSlicer("flt_mes", { x: 882, y: 10, width: 220, height: 48, z: 31 }, "dCalendario", "mes_ano", "Mês / Ano"),
    makeSlicer("flt_area", { x: 1114, y: 10, width: 306, height: 48, z: 32 }, "dColaboradores", "area", "Área")
  ];

  // Botões de navegação na sidebar
  NAV_ITEMS.forEach((nav, idx) => {
    visuals.push(
      makeNavButton(
        `nav_${idx + 1}`,
        { x: 12, y: 82 + idx * 46, width: 184, height: 38, z: 40 + idx },
        nav.id,
        nav.label,
        nav.id === activePageId
      )
    );
  });

  // Linha de cartões KPI (x: 228..1420 -> largura 1192px)
  const count = cards.length;
  const totalW = 1192;
  const gap = 14;
  const cardW = Math.floor((totalW - gap * (count - 1)) / count);

  cards.forEach(([entity, measure, label, color], idx) => {
    visuals.push(
      makeCard(
        `kpi_${idx + 1}`,
        { x: 228 + idx * (cardW + gap), y: 84, width: cardW, height: 92, z: 100 + idx * 10 },
        entity,
        measure,
        label,
        color || "#0F172A"
      )
    );
  });

  return visuals;
}

function buildReportPages() {
  // Grade útil: x=228..1420 (w=1192), y=190..794 (h=604)
  const ROW1 = { y: 190, height: 292 };
  const ROW2 = { y: 496, height: 298 };
  const LEFT = { x: 228, width: 589 };
  const RIGHT = { x: 831, width: 589 };

  return [
    {
      id: "p01exec",
      displayName: "Visão Executiva",
      visuals: [
        ...buildCrmPageShell(
          "p01exec",
          "Visão Executiva",
          "Panorama geral de atendimentos, compras, parque tecnológico e projetos",
          [
            ["fChamadosTI", "Total Chamados TI", "CHAMADOS TI", "#4F46E5"],
            ["fChamadosTI", "% Resolução Chamados TI", "% RESOLUÇÃO TI", "#10B981"],
            ["fChamadosFacilities", "Total Chamados Facilities", "FACILITIES", "#0EA5E9"],
            ["fRequisicoesCompra", "Valor Total Compras", "COMPRAS APROVADAS", "#0F172A"],
            ["dAtivosTI", "Total Ativos TI", "ATIVOS DE TI", "#0F172A"],
            ["fProjetosTI", "Total Projetos TI", "PROJETOS TI", "#8B5CF6"]
          ]
        ),
        makeComboChart(
          "v_evolucao_mensal",
          { ...LEFT, ...ROW1, z: 200 },
          "Evolução Mensal: Chamados TI (Colunas) × Compras (Linha)",
          "dCalendario",
          "mes_ano",
          ["fChamadosTI", "Total Chamados TI", "Chamados TI"],
          ["fRequisicoesCompra", "Total Requisições Compra", "Requisições"]
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_demanda_area",
          { ...RIGHT, ...ROW1, z: 210 },
          "Ranking de Chamados TI por Área Solicitante",
          "dColaboradores",
          "area",
          "fChamadosTI",
          "Total Chamados TI",
          { yLabel: "Chamados" }
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_compras_cc",
          { ...LEFT, ...ROW2, z: 220 },
          "Valor Aprovado em Compras por Centro de Custo",
          "dCentrosCusto",
          "codigo_nome",
          "fRequisicoesCompra",
          "Valor Total Compras",
          { yLabel: "Valor Aprovado" }
        ),
        makeCategoryChart(
          "donutChart",
          "v_vistorias_resumo",
          { ...RIGHT, ...ROW2, z: 230 },
          "Saúde do Parque nas Vistorias Técnicas",
          "fVistoriasTI",
          "classificacao",
          "fVistoriasTI",
          "Total Vistorias TI",
          { sortDesc: false, yLabel: "Vistorias" }
        )
      ]
    },
    {
      id: "p02chamados",
      displayName: "Chamados TI & SLA",
      visuals: [
        ...buildCrmPageShell(
          "p02chamados",
          "Chamados de TI, SLA & Terceiros",
          "Desempenho do atendimento, tempos médios, avaliações e fornecedores",
          [
            ["fChamadosTI", "Total Chamados TI", "TOTAL CHAMADOS", "#4F46E5"],
            ["fChamadosTI", "Chamados TI Em Aberto", "EM ABERTO", "#D97706"],
            ["fChamadosTI", "Tempo Médio Útil TI (h)", "TEMPO MÉDIO ÚTIL (h)", "#0F172A"],
            ["fChamadosTI", "Nota Média TI", "NOTA MÉDIA (0-5)", "#10B981"],
            ["fChamadosTI", "Chamados com Terceiros", "COM TERCEIROS", "#0EA5E9"]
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
          { seriesCol: ["fChamadosTI", "status"] }
        ),
        makeCategoryChart(
          "clusteredColumnChart",
          "v_ti_urgencia",
          { ...LEFT, ...ROW2, z: 220 },
          "Volume por Nível de Urgência",
          "fChamadosTI",
          "urgencia",
          "fChamadosTI",
          "Total Chamados TI"
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_ti_terceiros",
          { ...RIGHT, ...ROW2, z: 230 },
          "Chamados com Envolvimento de Terceiros",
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
        ...buildCrmPageShell(
          "p03facilities",
          "Facilities & Manutenção Predial",
          "Solicitações prediais, prestadores, orçamentos e satisfação interna",
          [
            ["fChamadosFacilities", "Total Chamados Facilities", "SOLICITAÇÕES", "#4F46E5"],
            ["fChamadosFacilities", "% Conclusão Facilities", "% CONCLUSÃO", "#10B981"],
            ["fChamadosFacilities", "Valor Orçado Facilities", "TOTAL ORÇADO", "#0F172A"],
            ["fChamadosFacilities", "Nota Média Facilities", "NOTA MÉDIA", "#0EA5E9"]
          ]
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_fac_tipo",
          { ...LEFT, ...ROW1, z: 200 },
          "Solicitações por Tipo de Serviço",
          "fChamadosFacilities",
          "tipo_servico",
          "fChamadosFacilities",
          "Total Chamados Facilities"
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_fac_area",
          { ...RIGHT, ...ROW1, z: 210 },
          "Demandas por Área / Departamento",
          "fChamadosFacilities",
          "area_departamento",
          "fChamadosFacilities",
          "Total Chamados Facilities"
        ),
        makeTable(
          "v_fac_tabela",
          { x: 228, width: 1192, ...ROW2, z: 220 },
          "Registro de Solicitações Prediais",
          [
            ["fChamadosFacilities", "numero_solicitacao", "Solicitação"],
            ["fChamadosFacilities", "data_abertura_date", "Abertura"],
            ["fChamadosFacilities", "tipo_servico", "Tipo de Serviço"],
            ["fChamadosFacilities", "local_ocorrencia", "Local"],
            ["fChamadosFacilities", "prioridade", "Prioridade"],
            ["fChamadosFacilities", "status", "Status"],
            ["fChamadosFacilities", "fornecedor_nome", "Fornecedor"],
            ["fChamadosFacilities", "orcamento_valor", "Orçamento"]
          ]
        )
      ]
    },
    {
      id: "p04compras",
      displayName: "Compras & SAP",
      visuals: [
        ...buildCrmPageShell(
          "p04compras",
          "Compras, Diretoria & Controle SAP",
          "Aprovações da Diretoria, lançamento de pedidos no SAP e prazos de entrega",
          [
            ["fRequisicoesCompra", "Total Requisições Compra", "REQUISIÇÕES", "#4F46E5"],
            ["fRequisicoesCompra", "Compras Aprovadas", "APROVADAS", "#10B981"],
            ["fRequisicoesCompra", "Valor Total Compras", "VALOR APROVADO", "#0F172A"],
            ["fRequisicoesCompra", "Pendentes Lançar SAP", "LANÇAR NO SAP", "#D97706"],
            ["fRequisicoesCompra", "Lead Time Médio Aprovação (d)", "APROVAÇÃO (DIAS)", "#0EA5E9"],
            ["fRequisicoesCompra", "Lead Time Médio Entrega (d)", "ENTREGA (DIAS)", "#8B5CF6"]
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
          { x: 228, width: 1192, ...ROW2, z: 220 },
          "Acompanhamento de Pedidos SAP e Entregas",
          [
            ["fRequisicoesCompra", "numero_requisicao", "Requisição"],
            ["fRequisicoesCompra", "item", "Item / Produto"],
            ["fRequisicoesCompra", "colaborador_area", "Área"],
            ["fRequisicoesCompra", "etapa_compra", "Etapa Compra"],
            ["fRequisicoesCompra", "sap_pedido_numero", "Pedido SAP"],
            ["fRequisicoesCompra", "cotacao_fornecedor", "Fornecedor"],
            ["fRequisicoesCompra", "cotacao_valor", "Valor Cotado"],
            ["fRequisicoesCompra", "previsao_entrega_date", "Previsão"]
          ]
        )
      ]
    },
    {
      id: "p05parque",
      displayName: "Parque TI & Vistorias",
      visuals: [
        ...buildCrmPageShell(
          "p05parque",
          "Parque Tecnológico, Vistorias & Conformidade",
          "Saúde dos equipamentos, vida útil, antivírus e backlog de manutenção",
          [
            ["dAtivosTI", "Total Ativos TI", "TOTAL ATIVOS", "#4F46E5"],
            ["dAtivosTI", "Ativos Fora Vida Útil", "FORA VIDA ÚTIL", "#DC2626"],
            ["dAtivosTI", "% Sem Antivírus", "% SEM ANTIVÍRUS", "#D97706"],
            ["dAtivosTI", "Valor Total Patrimônio TI", "PATRIMÔNIO TI", "#0F172A"],
            ["fVistoriasTI", "Equipamentos para Upgrade/Troca", "UPGRADE / TROCA", "#8B5CF6"],
            ["fTarefasManutencao", "Tarefas Manutenção Pendentes", "TAREFAS PENDENTES", "#D97706"]
          ]
        ),
        makeCategoryChart(
          "donutChart",
          "v_parque_class",
          { x: 228, width: 388, ...ROW1, z: 200 },
          "Resultado das Vistorias",
          "fVistoriasTI",
          "classificacao",
          "fVistoriasTI",
          "Total Vistorias TI",
          { sortDesc: false }
        ),
        makeCategoryChart(
          "stackedBarChart",
          "v_parque_vida",
          { x: 630, width: 388, ...ROW1, z: 210 },
          "Vida Útil por Status do Ativo",
          "dAtivosTI",
          "status",
          "dAtivosTI",
          "Total Ativos TI",
          { seriesCol: ["dAtivosTI", "status_vida_util"] }
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_parque_tarefas",
          { x: 1032, width: 388, ...ROW1, z: 220 },
          "Tarefas Pendentes por Origem",
          "fTarefasManutencao",
          "origem",
          "fTarefasManutencao",
          "Tarefas Manutenção Pendentes"
        ),
        makeTable(
          "v_parque_tabela",
          { x: 228, width: 1192, ...ROW2, z: 230 },
          "Inventário e Conformidade dos Equipamentos",
          [
            ["dAtivosTI", "etiqueta_interna", "Etiqueta"],
            ["dAtivosTI", "maquina", "Máquina"],
            ["dAtivosTI", "tipo", "Tipo"],
            ["dAtivosTI", "status", "Status"],
            ["dAtivosTI", "colaborador_nome", "Usuário"],
            ["dAtivosTI", "colaborador_area", "Área"],
            ["dAtivosTI", "antivirus", "Antivírus"],
            ["dAtivosTI", "status_vida_util", "Vida Útil"]
          ]
        )
      ]
    },
    {
      id: "p06operacoes",
      displayName: "Salas & Projetos",
      visuals: [
        ...buildCrmPageShell(
          "p06operacoes",
          "Reservas de Notebooks, Salas & Projetos TI",
          "Ocupação de espaços, empréstimos de equipamentos e portfólio estratégico",
          [
            ["fReservasNotebooks", "Total Reservas Notebooks", "RESERVAS NOTEBOOKS", "#4F46E5"],
            ["fReservasNotebooks", "Horas Reservadas Notebooks", "HORAS NOTEBOOKS", "#0F172A"],
            ["fAgendamentosSalas", "Total Agendamentos Salas", "AGENDAMENTOS SALAS", "#0EA5E9"],
            ["fAgendamentosSalas", "Horas Ocupação Salas", "HORAS SALAS", "#0F172A"],
            ["fProjetosTI", "Total Projetos TI", "PROJETOS TI", "#8B5CF6"],
            ["fProjetosTI", "Custo Real Projetos", "CUSTO REAL", "#10B981"]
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
          { seriesCol: ["dSalas", "nome"], sortDesc: false }
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_projetos_status",
          { ...RIGHT, ...ROW1, z: 210 },
          "Projetos Internos por Status",
          "fProjetosTI",
          "status",
          "fProjetosTI",
          "Total Projetos TI"
        ),
        makeTable(
          "v_projetos_tabela",
          { x: 228, width: 1192, ...ROW2, z: 220 },
          "Portfólio de Projetos Estratégicos de TI",
          [
            ["fProjetosTI", "codigo_projeto", "Código"],
            ["fProjetosTI", "titulo", "Projeto"],
            ["fProjetosTI", "status", "Status"],
            ["fProjetosTI", "prioridade", "Prioridade"],
            ["fProjetosTI", "responsavel_nome", "Responsável"],
            ["fProjetosTI", "custo_estimado", "Orçamento Estimado"],
            ["fProjetosTI", "custo_real", "Custo Real"],
            ["fProjetosTI", "data_fim_prevista", "Fim Previsto"]
          ]
        )
      ]
    },
    {
      id: "p07pessoas",
      displayName: "Pessoas & Comunicados",
      visuals: [
        ...buildCrmPageShell(
          "p07pessoas",
          "Colaboradores & Comunicados Internos",
          "Quadro ativo por departamento e acompanhamento de endomarketing",
          [
            ["dColaboradores", "Colaboradores Ativos", "COLABORADORES ATIVOS", "#10B981"],
            ["dColaboradores", "Colaboradores Desligados", "DESLIGADOS", "#64748B"],
            ["fComunicados", "Total Comunicados", "COMUNICADOS GERADOS", "#4F46E5"]
          ]
        ),
        makeCategoryChart(
          "clusteredBarChart",
          "v_pessoas_area",
          { ...LEFT, ...ROW1, z: 200 },
          "Colaboradores Ativos por Área",
          "dColaboradores",
          "area",
          "dColaboradores",
          "Colaboradores Ativos"
        ),
        makeCategoryChart(
          "clusteredColumnChart",
          "v_comunicados_tipo",
          { ...RIGHT, ...ROW1, z: 210 },
          "Comunicados por Tipo de Evento",
          "fComunicados",
          "tipo_comunicado",
          "fComunicados",
          "Total Comunicados"
        ),
        makeTable(
          "v_pessoas_tabela",
          { x: 228, width: 1192, ...ROW2, z: 220 },
          "Diretório de Colaboradores (Sem registros de teste)",
          [
            ["dColaboradores", "nome_completo", "Nome Completo"],
            ["dColaboradores", "area", "Área"],
            ["dColaboradores", "cargo", "Cargo"],
            ["dColaboradores", "tipo_funcionario", "Vínculo"],
            ["dColaboradores", "local_trabalho", "Unidade"],
            ["dColaboradores", "status", "Status"],
            ["dColaboradores", "data_admissao", "Admissão"]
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

    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lfh.set(nameBytes, 30);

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
  const bodyLines = fullTmdl.split("\n").slice(1);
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

  // 3. Report (PBIR + Tema CRM customizado)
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

  putJson("TechControl_BI.Report/StaticResources/RegisteredResources/TechControl_CRM.json", buildCrmThemeJson());

  putJson("TechControl_BI.Report/definition/report.json", {
    $schema: SCHEMA_REPORT,
    themeCollection: {
      customTheme: {
        name: "TechControl_CRM",
        reportVersionAtImport: {
          visual: "2.5.0",
          report: "3.1.0",
          page: "2.0.0"
        },
        type: "RegisteredResources"
      }
    },
    resourcePackages: [
      {
        name: "RegisteredResources",
        type: "RegisteredResources",
        items: [
          {
            name: "TechControl_CRM",
            path: "TechControl_CRM.json",
            type: "CustomTheme"
          }
        ]
      }
    ],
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
      height: PAGE_H,
      width: PAGE_W,
      objects: {
        background: [
          {
            properties: {
              color: solidColor("#F1F5F9"),
              transparency: lit("0D")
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
    "TechControl BI — Projeto Power BI Pronto (.pbip · Layout CRM)",
    "=============================================================",
    "",
    "Como abrir com todas as 7 abas, sidebar de navegacao, tema CRM e 38 medidas:",
    "1. Extraia TODO o conteudo deste arquivo .zip para uma pasta no seu computador.",
    "2. De dois cliques no arquivo: TechControl_BI.pbip",
    "3. No Power BI Desktop, clique em 'Atualizar' (aba Pagina Inicial).",
    "   Se pedir metodo de autenticacao para Web.Contents, escolha 'Anonimo' (o token ja vai na URL).",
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
