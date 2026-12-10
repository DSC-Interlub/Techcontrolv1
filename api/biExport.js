import crypto from 'node:crypto';
import { createSupabaseAdmin } from './_supabase.js';
import { buildStarSchemaFromRaw } from '../shared/biStarSchema.js';

const CONFIG_KEY = 'bi_api_config';
const SNAPSHOT_ID = 'default';
const DEFAULT_TTL_MINUTOS = 60;
const MIN_TTL_MINUTOS = 15;
const MAX_TTL_MINUTOS = 1440;
const COOLDOWN_FORCE_SEGUNDOS = 60;
const PAGE_SIZE = 1000;

// Lista exata das 14 fontes usadas pelo modelo Star Schema (ignora tabelas vazias e logs técnicos)
const SOURCE_TABLES = [
  { key: 'chamados', table: 'chamados', orderBy: 'created_date' },
  { key: 'chamados_facilities', table: 'chamados_facilities', orderBy: 'created_date' },
  { key: 'requisicao_compras', table: 'requisicao_compras', orderBy: 'created_date' },
  { key: 'centros_custo', table: 'centros_custo', orderBy: 'codigo' },
  { key: 'colaboradores', table: 'colaboradores', orderBy: 'nome_completo' },
  { key: 'conformidade_ti', table: 'conformidade_ti', orderBy: null },
  { key: 'visao_patrimonio_consolidado', table: 'visao_patrimonio_consolidado', orderBy: null },
  { key: 'avaliacoes_equipamentos', table: 'avaliacoes_equipamentos', orderBy: 'data_avaliacao' },
  { key: 'tarefas_manutencao', table: 'tarefas_manutencao', orderBy: 'created_date' },
  { key: 'reservas_equipamentos', table: 'reservas_equipamentos', orderBy: 'data_inicio' },
  { key: 'agendamentos_salas', table: 'agendamentos_salas', orderBy: 'data' },
  { key: 'salas', table: 'salas', orderBy: 'nome' },
  { key: 'projetos_internos', table: 'projetos_internos', orderBy: null },
  { key: 'comunicados_artes', table: 'comunicados_artes', orderBy: 'data_evento' }
];

function getGlobalState() {
  if (!globalThis.__techcontrolBiState) {
    globalThis.__techcontrolBiState = {
      snapshot: null, // { payload, meta, geradoEmMs }
      inFlight: null,
      cacheHits: 0,
      queriesEconomizadas: 0
    };
  }
  return globalThis.__techcontrolBiState;
}

function getQueryParams(req) {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    return url.searchParams;
  } catch {
    return new URLSearchParams();
  }
}

function safeCompareTokens(a, b) {
  if (!a || !b) return false;
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function clampTtl(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return DEFAULT_TTL_MINUTOS;
  return Math.min(MAX_TTL_MINUTOS, Math.max(MIN_TTL_MINUTOS, Math.round(n)));
}

async function readBiConfig(supabase) {
  try {
    const { data, error } = await supabase
      .from('configuracoes')
      .select('valor, updated_date')
      .eq('chave', CONFIG_KEY)
      .maybeSingle();

    if (error || !data?.valor) {
      return { token: null, ttl_minutos: DEFAULT_TTL_MINUTOS, atualizado_em: null };
    }
    const parsed = typeof data.valor === 'string' ? JSON.parse(data.valor) : data.valor;
    return {
      token: parsed?.token || null,
      ttl_minutos: clampTtl(parsed?.ttl_minutos),
      atualizado_em: parsed?.atualizado_em || data.updated_date || null,
      atualizado_por: parsed?.atualizado_por || null
    };
  } catch {
    return { token: null, ttl_minutos: DEFAULT_TTL_MINUTOS, atualizado_em: null };
  }
}

async function writeBiConfig(supabase, cfg) {
  const payload = {
    chave: CONFIG_KEY,
    valor: JSON.stringify(cfg),
    descricao: 'Configuração de conexão automática e cache do Power BI (/api/biExport)'
  };

  const { data: existing } = await supabase
    .from('configuracoes')
    .select('id')
    .eq('chave', CONFIG_KEY)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase
      .from('configuracoes')
      .update({ valor: payload.valor, updated_date: new Date().toISOString() })
      .eq('id', existing.id);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('configuracoes').insert(payload);
    if (error) throw error;
  }
}

async function verifyAdminJwt(supabase, req) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization;
  const jwt = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!jwt) return null;

  const { data: { user }, error } = await supabase.auth.getUser(jwt);
  if (error || !user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, email')
    .eq('id', user.id)
    .maybeSingle();

  if (profile?.role !== 'admin') return null;
  return { id: user.id, email: profile.email || user.email };
}

async function fetchAllRows(supabase, tableName, orderBy) {
  const all = [];
  let offset = 0;

  while (true) {
    let query = supabase.from(tableName).select('*');
    if (orderBy) query = query.order(orderBy, { ascending: true });
    query = query.range(offset, offset + PAGE_SIZE - 1);

    const { data, error } = await query;
    if (error) {
      // Fallback sem ordenação caso alguma coluna varie entre ambientes
      if (orderBy) {
        return fetchAllRows(supabase, tableName, null);
      }
      throw new Error(`Falha ao ler ${tableName}: ${error.message}`);
    }
    const batch = data || [];
    all.push(...batch);
    if (batch.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  return all;
}

async function readPersistentSnapshot(supabase) {
  try {
    const { data, error } = await supabase
      .from('bi_snapshot_cache')
      .select('payload, meta, gerado_em')
      .eq('id', SNAPSHOT_ID)
      .maybeSingle();

    if (error || !data?.payload) return null;
    const geradoEmMs = data.gerado_em ? new Date(data.gerado_em).getTime() : 0;
    if (!geradoEmMs) return null;

    return {
      payload: data.payload,
      meta: data.meta || {},
      geradoEmMs
    };
  } catch {
    return null;
  }
}

async function savePersistentSnapshot(supabase, snapshotObj) {
  try {
    const row = {
      id: SNAPSHOT_ID,
      payload: snapshotObj.payload,
      meta: snapshotObj.meta,
      gerado_em: new Date(snapshotObj.geradoEmMs).toISOString()
    };
    const { error } = await supabase
      .from('bi_snapshot_cache')
      .upsert(row, { onConflict: 'id' });
    if (error) {
      console.warn('[biExport] Aviso ao gravar bi_snapshot_cache (migration pendente?):', error.message);
    }
  } catch (err) {
    console.warn('[biExport] Aviso ao gravar bi_snapshot_cache:', err.message);
  }
}

async function buildFreshSnapshot(supabase) {
  const raw = {};
  let queriesExecutadas = 0;

  for (const src of SOURCE_TABLES) {
    raw[src.key] = await fetchAllRows(supabase, src.table, src.orderBy);
    queriesExecutadas += Math.max(1, Math.ceil(raw[src.key].length / PAGE_SIZE));
  }

  const starSchema = buildStarSchemaFromRaw(raw);
  const geradoEmMs = Date.now();
  const payloadJson = JSON.stringify(starSchema);
  const tamanhoKb = Number((Buffer.byteLength(payloadJson, 'utf8') / 1024).toFixed(1));

  const snapshotObj = {
    payload: starSchema,
    meta: {
      gerado_em: new Date(geradoEmMs).toISOString(),
      queries_supabase_executadas: queriesExecutadas,
      tamanho_kb: tamanhoKb,
      total_registros: starSchema.metadata.total_registros,
      total_tabelas: starSchema.metadata.total_tabelas,
      resumo_limpeza: starSchema.metadata.resumo_limpeza
    },
    geradoEmMs
  };

  await savePersistentSnapshot(supabase, snapshotObj);
  return snapshotObj;
}

async function getSnapshotWithCache(supabase, ttlMinutos, { force = false } = {}) {
  const state = getGlobalState();
  const ttlMs = clampTtl(ttlMinutos) * 60 * 1000;
  const now = Date.now();

  if (!force && state.snapshot && (now - state.snapshot.geradoEmMs) < ttlMs) {
    state.cacheHits += 1;
    state.queriesEconomizadas += SOURCE_TABLES.length;
    return {
      snapshot: state.snapshot,
      origem_cache: 'memoria',
      cache_hits: state.cacheHits,
      queries_economizadas: state.queriesEconomizadas
    };
  }

  if (!force) {
    const dbSnap = await readPersistentSnapshot(supabase);
    if (dbSnap && (now - dbSnap.geradoEmMs) < ttlMs) {
      state.snapshot = dbSnap;
      state.cacheHits += 1;
      state.queriesEconomizadas += Math.max(0, SOURCE_TABLES.length - 1);
      return {
        snapshot: dbSnap,
        origem_cache: 'banco_cache',
        cache_hits: state.cacheHits,
        queries_economizadas: state.queriesEconomizadas
      };
    }
  }

  if (force && state.snapshot && (now - state.snapshot.geradoEmMs) < COOLDOWN_FORCE_SEGUNDOS * 1000) {
    const faltam = Math.ceil((COOLDOWN_FORCE_SEGUNDOS * 1000 - (now - state.snapshot.geradoEmMs)) / 1000);
    const err = new Error(`Aguarde ${faltam}s antes de forçar nova atualização para proteger a cota do Supabase.`);
    err.statusCode = 429;
    throw err;
  }

  // Deduplicação single-flight: chamadas paralelas do Power BI aguardam a mesma coleta
  if (!state.inFlight) {
    state.inFlight = buildFreshSnapshot(supabase)
      .then((snap) => {
        state.snapshot = snap;
        return snap;
      })
      .finally(() => {
        state.inFlight = null;
      });
  } else {
    state.cacheHits += 1;
    state.queriesEconomizadas += SOURCE_TABLES.length;
  }

  const fresh = await state.inFlight;
  return {
    snapshot: fresh,
    origem_cache: 'recalculado',
    cache_hits: state.cacheHits,
    queries_economizadas: state.queriesEconomizadas
  };
}

function buildStatusSummary(cfg, envToken) {
  const state = getGlobalState();
  const snap = state.snapshot;
  const activeToken = envToken || cfg.token;

  return {
    configurado: Boolean(activeToken),
    token: activeToken || null,
    usando_env_token: Boolean(envToken && !cfg.token),
    ttl_minutos: cfg.ttl_minutos,
    atualizado_em: cfg.atualizado_em || null,
    cache: snap
      ? {
          disponivel: true,
          gerado_em: snap.meta?.gerado_em,
          idade_segundos: Math.round((Date.now() - snap.geradoEmMs) / 1000),
          total_registros: snap.meta?.total_registros || 0,
          tamanho_kb: snap.meta?.tamanho_kb || 0,
          queries_supabase_executadas: snap.meta?.queries_supabase_executadas || SOURCE_TABLES.length,
          resumo_limpeza: snap.meta?.resumo_limpeza || {},
          cache_hits: state.cacheHits,
          queries_economizadas: state.queriesEconomizadas
        }
      : {
          disponivel: false,
          cache_hits: state.cacheHits,
          queries_economizadas: state.queriesEconomizadas
        }
  };
}

export default async function handler(req, res) {
  const supabase = createSupabaseAdmin();
  const params = getQueryParams(req);

  try {
    const envToken = process.env.BI_EXPORT_TOKEN || null;

    // ── AÇÕES ADMINISTRATIVAS (JWT Admin) ──────────────────────────────────
    if (req.method === 'POST') {
      const admin = await verifyAdminJwt(supabase, req);
      if (!admin) return res.status(403).json({ error: 'Acesso restrito a administradores autenticados.' });

      const body = typeof req.body === 'object' && req.body ? req.body : {};
      const action = body.action;
      const cfg = await readBiConfig(supabase);

      if (action === 'gerar_token') {
        const novoToken = crypto.randomBytes(24).toString('hex');
        const nextCfg = {
          token: novoToken,
          ttl_minutos: clampTtl(body.ttl_minutos ?? cfg.ttl_minutos),
          atualizado_em: new Date().toISOString(),
          atualizado_por: admin.email
        };
        await writeBiConfig(supabase, nextCfg);
        return res.status(200).json({ ok: true, ...buildStatusSummary(nextCfg, envToken) });
      }

      if (action === 'configurar') {
        const nextCfg = {
          token: cfg.token,
          ttl_minutos: clampTtl(body.ttl_minutos),
          atualizado_em: new Date().toISOString(),
          atualizado_por: admin.email
        };
        await writeBiConfig(supabase, nextCfg);
        return res.status(200).json({ ok: true, ...buildStatusSummary(nextCfg, envToken) });
      }

      if (action === 'revogar_token') {
        const nextCfg = {
          token: null,
          ttl_minutos: cfg.ttl_minutos,
          atualizado_em: new Date().toISOString(),
          atualizado_por: admin.email
        };
        await writeBiConfig(supabase, nextCfg);
        return res.status(200).json({ ok: true, ...buildStatusSummary(nextCfg, envToken) });
      }

      if (action === 'atualizar_cache') {
        const result = await getSnapshotWithCache(supabase, cfg.ttl_minutos, { force: true });
        return res.status(200).json({
          ok: true,
          origem_cache: result.origem_cache,
          ...buildStatusSummary(cfg, envToken)
        });
      }

      return res.status(400).json({ error: 'Ação inválida.' });
    }

    if (req.method !== 'GET') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const action = params.get('action');
    if (action === 'status') {
      const admin = await verifyAdminJwt(supabase, req);
      if (!admin) return res.status(403).json({ error: 'Acesso restrito a administradores autenticados.' });

      const cfg = await readBiConfig(supabase);
      const state = getGlobalState();
      if (!state.snapshot) {
        const dbSnap = await readPersistentSnapshot(supabase);
        if (dbSnap) state.snapshot = dbSnap;
      }
      return res.status(200).json(buildStatusSummary(cfg, envToken));
    }

    // ── CONSUMO PELO POWER BI (Token secreto) ──────────────────────────────
    const providedToken = params.get('token') || req.headers?.['x-bi-token'] || null;
    const cfg = await readBiConfig(supabase);

    const tokenValido =
      (cfg.token && safeCompareTokens(providedToken, cfg.token)) ||
      (envToken && safeCompareTokens(providedToken, envToken));

    if (!tokenValido) {
      return res.status(401).json({
        error: 'Token BI inválido ou não configurado. Gere um link em Relatórios & BI > Power BI Automático.'
      });
    }

    const formato = params.get('formato') || 'bundle';
    if (formato === 'health') {
      return res.status(200).json({ ok: true, ...buildStatusSummary(cfg, envToken) });
    }

    const { snapshot, origem_cache, cache_hits, queries_economizadas } = await getSnapshotWithCache(
      supabase,
      cfg.ttl_minutos,
      { force: false }
    );

    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('X-TechControl-BI-Cache', origem_cache);

    const tabelaPedida = params.get('tabela');
    if (tabelaPedida) {
      const rows = snapshot.payload?.tabelas?.[tabelaPedida];
      if (!rows) {
        return res.status(404).json({
          error: `Tabela "${tabelaPedida}" não encontrada no modelo BI.`,
          tabelas_disponiveis: Object.keys(snapshot.payload?.tabelas || {})
        });
      }
      return res.status(200).json(rows);
    }

    return res.status(200).json({
      metadata: {
        ...snapshot.payload.metadata,
        gerado_em: snapshot.meta?.gerado_em,
        origem_cache,
        ttl_minutos: cfg.ttl_minutos,
        cache_hits,
        queries_economizadas
      },
      tabelas: snapshot.payload.tabelas
    });
  } catch (err) {
    const code = err.statusCode || 500;
    console.error('[biExport] Erro:', err.message);
    return res.status(code).json({ error: err.message });
  }
}
