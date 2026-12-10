-- Cache persistente de snapshot para exportação automática do Power BI
-- Protege o banco contra excesso de requisições repetidas durante atualizações do BI.
-- Acesso restrito apenas ao backend (service_role / RLS sem policies públicas).

CREATE TABLE IF NOT EXISTS public.bi_snapshot_cache (
  id text PRIMARY KEY,
  payload jsonb NOT NULL,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  gerado_em timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.bi_snapshot_cache ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.bi_snapshot_cache IS 'Snapshot JSON cacheado em formato Star Schema para consumo do Power BI via /api/biExport.';

NOTIFY pgrst, 'reload schema';
