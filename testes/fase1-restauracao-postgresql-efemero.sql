-- APENAS LABORATORIO: PostgreSQL efemero de GitHub Actions.
-- O pipeline bloqueia ambientes que nao sejam 127.0.0.1.
-- Esta simulação utiliza exclusivamente os dados ficticios gerados pelo teste E2E.
CREATE TEMP TABLE fase1_snapshot AS
SELECT user_id, payload, revision FROM public.user_workspaces;
DO $$
BEGIN
 IF (SELECT count(*) FROM fase1_snapshot)<2
 THEN RAISE EXCEPTION 'Laboratorio precisa de dois workspaces ficticios antes do ensaio'; END IF;
END $$;
BEGIN;
UPDATE public.user_workspaces
SET payload=jsonb_set(payload,'{__fase1_prova__}','"TEMPORARIO"'), revision=revision+1
WHERE user_id=(SELECT user_id FROM fase1_snapshot ORDER BY user_id LIMIT 1);
DO $$
BEGIN
 IF NOT EXISTS (
   SELECT 1 FROM public.user_workspaces w JOIN fase1_snapshot b USING (user_id)
   WHERE w.revision=b.revision+1 AND w.payload ? '__fase1_prova__'
 ) THEN RAISE EXCEPTION 'Não foi simulada a alteração transacional'; END IF;
END $$;
ROLLBACK;
DO $$
BEGIN
 IF EXISTS (
   SELECT 1 FROM public.user_workspaces w FULL JOIN fase1_snapshot b USING (user_id)
   WHERE w.user_id IS NULL OR b.user_id IS NULL
     OR w.payload IS DISTINCT FROM b.payload OR w.revision IS DISTINCT FROM b.revision
 ) THEN RAISE EXCEPTION 'Rollback não restaurou exatamente os workspaces fictícios'; END IF;
END $$;
DROP TABLE fase1_snapshot;
SELECT 'PASS: restauração transacional PostgreSQL local com ROLLBACK e igualdade de payload/revisão' AS resultado;
