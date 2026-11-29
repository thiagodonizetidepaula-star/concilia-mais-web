-- Apenas PostgreSQL Docker descartável. Dados exclusivamente sintéticos.
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE anon NOLOGIN;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
 AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
GRANT USAGE ON SCHEMA auth TO authenticated,anon;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated,anon;

CREATE TABLE public.companies(id uuid PRIMARY KEY,owner_id uuid NOT NULL);
CREATE TABLE public.company_members(company_id uuid,user_id uuid,role text,PRIMARY KEY(company_id,user_id));
CREATE TABLE public.concilia_admins(user_id uuid PRIMARY KEY,active boolean NOT NULL);
INSERT INTO public.companies VALUES
('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001'),
('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002');
INSERT INTO public.company_members VALUES
('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000003','viewer'),
('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000004','accountant');
INSERT INTO public.concilia_admins VALUES
('20000000-0000-4000-8000-000000000001',true),
('20000000-0000-4000-8000-000000000002',false);

-- Fórmulas lidas da produção; laboratório verifica autorização, sem alterá-las.
CREATE FUNCTION public.company_can_read(p_company uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$
 SELECT EXISTS(SELECT 1 FROM public.companies c
 WHERE c.id=p_company AND c.owner_id=(SELECT auth.uid()))
 OR EXISTS(SELECT 1 FROM public.company_members m
 WHERE m.company_id=p_company AND m.user_id=(SELECT auth.uid()));
$fn$;
CREATE FUNCTION public.company_can_write(p_company uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$
 SELECT EXISTS(SELECT 1 FROM public.companies c
 WHERE c.id=p_company AND c.owner_id=(SELECT auth.uid()))
 OR EXISTS(SELECT 1 FROM public.company_members m
 WHERE m.company_id=p_company AND m.user_id=(SELECT auth.uid())
 AND m.role IN ('admin','accountant'));
$fn$;
CREATE FUNCTION public.company_is_owner(p_company uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$
 SELECT EXISTS(SELECT 1 FROM public.companies c
 WHERE c.id=p_company AND c.owner_id=(SELECT auth.uid()));
$fn$;
CREATE FUNCTION public.concilia_is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$
 SELECT EXISTS(SELECT 1 FROM public.concilia_admins
 WHERE user_id=(SELECT auth.uid()) AND active=true);
$fn$;

REVOKE ALL ON FUNCTION public.company_can_read(uuid),public.company_can_write(uuid),
public.company_is_owner(uuid),public.concilia_is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.company_can_read(uuid),public.company_can_write(uuid),
public.company_is_owner(uuid),public.concilia_is_admin() TO authenticated;

-- Asserções sobre identidade real do papel autenticado simulado.
SET ROLE authenticated;
SET request.jwt.claim.sub = '20000000-0000-4000-8000-000000000001';
DO $$ BEGIN
 IF NOT public.company_can_read('10000000-0000-4000-8000-000000000001') THEN RAISE EXCEPTION 'Dono não lê'; END IF;
 IF NOT public.company_can_write('10000000-0000-4000-8000-000000000001') THEN RAISE EXCEPTION 'Dono não escreve'; END IF;
 IF NOT public.company_is_owner('10000000-0000-4000-8000-000000000001') THEN RAISE EXCEPTION 'Dono não é dono'; END IF;
 IF NOT public.concilia_is_admin() THEN RAISE EXCEPTION 'Admin ativo não reconhecido'; END IF;
 IF public.company_can_read('10000000-0000-4000-8000-000000000002') THEN RAISE EXCEPTION 'Dono A acessou empresa B'; END IF;
END $$;
SET request.jwt.claim.sub = '20000000-0000-4000-8000-000000000003';
DO $$ BEGIN
 IF NOT public.company_can_read('10000000-0000-4000-8000-000000000001') THEN RAISE EXCEPTION 'Visualizador sem leitura'; END IF;
 IF public.company_can_write('10000000-0000-4000-8000-000000000001') THEN RAISE EXCEPTION 'Visualizador escreveu'; END IF;
 IF public.company_is_owner('10000000-0000-4000-8000-000000000001') THEN RAISE EXCEPTION 'Visualizador virou dono'; END IF;
 IF public.concilia_is_admin() THEN RAISE EXCEPTION 'Visualizador virou admin'; END IF;
END $$;
SET request.jwt.claim.sub = '20000000-0000-4000-8000-000000000004';
DO $$ BEGIN
 IF NOT public.company_can_read('10000000-0000-4000-8000-000000000001') THEN RAISE EXCEPTION 'Contador sem leitura'; END IF;
 IF NOT public.company_can_write('10000000-0000-4000-8000-000000000001') THEN RAISE EXCEPTION 'Contador sem gravação'; END IF;
 IF public.company_is_owner('10000000-0000-4000-8000-000000000001') THEN RAISE EXCEPTION 'Contador virou dono'; END IF;
END $$;
SET request.jwt.claim.sub = '20000000-0000-4000-8000-000000000002';
DO $$ BEGIN
 IF public.concilia_is_admin() THEN RAISE EXCEPTION 'Admin inativo reconhecido'; END IF;
 IF NOT public.company_can_read('10000000-0000-4000-8000-000000000002') THEN RAISE EXCEPTION 'Dono B sem acesso'; END IF;
END $$;
RESET request.jwt.claim.sub;
DO $$ BEGIN
 IF public.concilia_is_admin() OR public.company_can_read('10000000-0000-4000-8000-000000000001') THEN RAISE EXCEPTION 'Sem JWT acessou recursos'; END IF;
END $$;
RESET ROLE;

-- A assinatura publica não pode ser executada por papel anon.
DO $$ BEGIN
 IF has_function_privilege('anon','public.company_can_read(uuid)','EXECUTE')
 OR has_function_privilege('anon','public.company_can_write(uuid)','EXECUTE')
 OR has_function_privilege('anon','public.company_is_owner(uuid)','EXECUTE')
 OR has_function_privilege('anon','public.concilia_is_admin()','EXECUTE')
 THEN RAISE EXCEPTION 'Execução anônima indevida'; END IF;
END $$;
SELECT 'APROVADO: 4 funções, dono, contador, visualizador, admin inativo, conta estrangeira, ausência de JWT e papel anônimo' AS security_result;
