-- VIVACONDO - MODELO FISICO DE REFERENCIA, RECONSTITUIDO DE src/schema.ts + src/prepare.ts
-- Documental e editavel. NAO executar no banco de dados em uso.
-- Para recriar banco vazio, consulte os scripts originais do projeto; esta copia nao substitui prepare.ts.
-- A tabela administradores nao declara foreign key para user, embora portal.ts ligue os IDs na logica.
-- Os vinculos CHECK de papel nao impoem sozinhos a obrigatoriedade condominio_id/unidade_id por perfil.
PRAGMA foreign_keys = ON;

-- Tabelas nativas do Better Auth (prepare.ts)
CREATE TABLE IF NOT EXISTS "user" (
  "id" TEXT PRIMARY KEY NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL UNIQUE,
  "emailVerified" INTEGER NOT NULL,
  "image" TEXT,
  "createdAt" INTEGER NOT NULL,
  "updatedAt" INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS "session" (
  "id" TEXT PRIMARY KEY NOT NULL,
  "expiresAt" INTEGER NOT NULL,
  "token" TEXT NOT NULL UNIQUE,
  "createdAt" INTEGER NOT NULL,
  "updatedAt" INTEGER NOT NULL,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS "account" (
  "id" TEXT PRIMARY KEY NOT NULL,
  "accountId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "accessToken" TEXT,
  "refreshToken" TEXT,
  "idToken" TEXT,
  "accessTokenExpiresAt" INTEGER,
  "refreshTokenExpiresAt" INTEGER,
  "scope" TEXT,
  "password" TEXT,
  "createdAt" INTEGER NOT NULL,
  "updatedAt" INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS "verification" (
  "id" TEXT PRIMARY KEY NOT NULL,
  "identifier" TEXT NOT NULL,
  "value" TEXT NOT NULL,
  "expiresAt" INTEGER NOT NULL,
  "createdAt" INTEGER,
  "updatedAt" INTEGER
);
CREATE INDEX IF NOT EXISTS "idx_session_user" ON "session" ("userId");
CREATE INDEX IF NOT EXISTS "idx_account_user" ON "account" ("userId");

-- Tabelas de dominio (schema.ts/prepare.ts)
CREATE TABLE IF NOT EXISTS "condominios" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "nome" TEXT NOT NULL,
    "cnpj" TEXT,
    "endereco" TEXT NOT NULL,
    "criado_em" TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "unidades" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "condominio_id" TEXT NOT NULL REFERENCES "condominios"("id") ON DELETE RESTRICT,
    "bloco" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "situacao" TEXT NOT NULL,
    "criado_em" TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "moradores" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "unidade_id" TEXT NOT NULL REFERENCES "unidades"("id") ON DELETE RESTRICT,
    "nome" TEXT NOT NULL,
    "telefone" TEXT,
    "email" TEXT,
    "vinculo" TEXT NOT NULL,
    "ativo" INTEGER NOT NULL DEFAULT 1,
    "criado_em" TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "funcionarios" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "condominio_id" TEXT NOT NULL REFERENCES "condominios"("id") ON DELETE RESTRICT,
    "nome" TEXT NOT NULL,
    "cargo" TEXT NOT NULL,
    "salario_centavos" INTEGER NOT NULL,
    "ativo" INTEGER NOT NULL DEFAULT 1,
    "criado_em" TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "pontos" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "funcionario_id" TEXT NOT NULL REFERENCES "funcionarios"("id") ON DELETE RESTRICT,
    "data" TEXT NOT NULL,
    "entrada" TEXT NOT NULL,
    "saida" TEXT,
    "observacao" TEXT,
    "criado_em" TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "despesas" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "condominio_id" TEXT NOT NULL REFERENCES "condominios"("id") ON DELETE RESTRICT,
    "categoria" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "competencia" TEXT NOT NULL,
    "valor_centavos" INTEGER NOT NULL,
    "vencimento" TEXT NOT NULL,
    "quitada" INTEGER NOT NULL DEFAULT 0,
    "criado_em" TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "cobrancas" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "unidade_id" TEXT NOT NULL REFERENCES "unidades"("id") ON DELETE RESTRICT,
    "competencia" TEXT NOT NULL,
    "valor_centavos" INTEGER NOT NULL,
    "vencimento" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pendente',
    "criado_em" TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "espacos" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "condominio_id" TEXT NOT NULL REFERENCES "condominios"("id") ON DELETE RESTRICT,
    "nome" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "reservavel" INTEGER NOT NULL,
    "descricao" TEXT,
    "criado_em" TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "reservas" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "espaco_id" TEXT NOT NULL REFERENCES "espacos"("id") ON DELETE RESTRICT,
    "unidade_id" TEXT NOT NULL REFERENCES "unidades"("id") ON DELETE RESTRICT,
    "data" TEXT NOT NULL,
    "inicio" TEXT NOT NULL,
    "fim" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'confirmada',
    "criado_em" TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "visitantes" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "unidade_id" TEXT NOT NULL REFERENCES "unidades"("id") ON DELETE RESTRICT,
    "nome" TEXT NOT NULL,
    "data" TEXT NOT NULL,
    "observacao" TEXT,
    "status" TEXT NOT NULL DEFAULT 'autorizado',
    "criado_em" TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "comunicados" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "condominio_id" TEXT NOT NULL REFERENCES "condominios"("id") ON DELETE RESTRICT,
    "titulo" TEXT NOT NULL,
    "mensagem" TEXT NOT NULL,
    "criado_em" TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "ocorrencias" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "condominio_id" TEXT NOT NULL REFERENCES "condominios"("id") ON DELETE RESTRICT,
    "unidade_id" TEXT REFERENCES "unidades"("id") ON DELETE SET NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'aberta',
    "criado_em" TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS "administradores" (
    "user_id" TEXT PRIMARY KEY NOT NULL,
    "criado_em" TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS "unidade_unica" ON "unidades" ("condominio_id", "bloco", "numero");
CREATE UNIQUE INDEX IF NOT EXISTS "ponto_funcionario_data" ON "pontos" ("funcionario_id", "data");
CREATE UNIQUE INDEX IF NOT EXISTS "cobranca_unidade_competencia" ON "cobrancas" ("unidade_id", "competencia");



-- Tabela complementar de perfis (prepare.ts)
CREATE TABLE IF NOT EXISTS "acessos" (
  "user_id" TEXT PRIMARY KEY NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "papel" TEXT NOT NULL CHECK (papel IN ('sindico','morador')),
  "condominio_id" TEXT REFERENCES "condominios"("id") ON DELETE RESTRICT,
  "unidade_id" TEXT REFERENCES "unidades"("id") ON DELETE RESTRICT,
  "criado_em" TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS "idx_acessos_condominio" ON "acessos" ("condominio_id");
