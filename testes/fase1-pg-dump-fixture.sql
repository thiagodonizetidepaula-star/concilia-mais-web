-- Exclusivamente fixtures de laboratorio; nunca aplicar em Supabase de producao.
CREATE SCHEMA auth;
CREATE SCHEMA app_private;
CREATE TABLE public.user_workspaces(
 user_id uuid PRIMARY KEY,
 revision bigint NOT NULL,
 payload jsonb NOT NULL
);
CREATE TABLE auth.users(
 id uuid PRIMARY KEY,
 email text NOT NULL UNIQUE,
 encrypted_password text NOT NULL
);
CREATE TABLE app_private.conciliar_workspace_backups(
 backup_id uuid PRIMARY KEY,
 user_id uuid NOT NULL,
 workspace_revision bigint NOT NULL,
 payload jsonb NOT NULL
);
CREATE INDEX user_workspaces_revision_idx ON public.user_workspaces(revision);
INSERT INTO auth.users(id,email,encrypted_password) VALUES
('10000000-0000-4000-8000-000000000001','alice@example.invalid','ficticio_sem_hash'),
('10000000-0000-4000-8000-000000000002','bob@example.invalid','ficticio_sem_hash');
INSERT INTO public.user_workspaces(user_id,revision,payload) VALUES
('10000000-0000-4000-8000-000000000001',696,'{"companies":[{"name":"FICTICIA ALFA","cnpj":"00.000.000/0000-00"}],"audit":[{"action":"synthetic"}]}'),
('10000000-0000-4000-8000-000000000002',7,'{"companies":[{"name":"FICTICIA BETA"}],"audit":[]}');
INSERT INTO app_private.conciliar_workspace_backups VALUES
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',696,'{"backup":"ficticio"}');
ALTER TABLE public.user_workspaces ENABLE ROW LEVEL SECURITY;
CREATE POLICY read_own_workspace ON public.user_workspaces FOR SELECT TO lab_reader
 USING(user_id::text = current_setting('app.lab_user_id',true));
GRANT USAGE ON SCHEMA public TO lab_reader;
GRANT SELECT ON public.user_workspaces TO lab_reader;
