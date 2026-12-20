# VivaCondo — API Fastify

## Pré-requisitos
- Node.js 22 LTS (ou Node.js >= 20.9), npm, acesso à internet para instalar dependências.
- Não precisa instalar MySQL: o banco **SQLite** é criado localmente em `data/condominio.sqlite`.

## Terminal 1 — executar **dentro desta pasta `01-api`**

```powershell
npm install
npm run preparar
npm run criar-admin
npm run dev
```

Em `criar-admin`, digite nome, e-mail e senha. A senha deve ter pelo menos 8 caracteres e ficará visível ao digitar no terminal. Use uma senha forte, em um local privado. O comando `criar-admin` só precisa ser usado na primeira vez. O banco é persistente e não será apagado ao reiniciar.

**Teste:** abra `http://localhost:4000/status` (deve aparecer `status: ok`). Deixe o terminal aberto. Para parar: `Ctrl + C`.

### Tecnologia
Fastify + TypeScript + Drizzle ORM + SQLite (`better-sqlite3`) + Better Auth + bcrypt (hash seguro de senha e sessão HTTP por cookie). A criação das tabelas do protótipo é feita por `preparar`; as tabelas da aplicação são mapeadas no Drizzle em `src/schema.ts`. Evite `drizzle-kit push` sem um plano de migração: as tabelas de autenticação também compartilham este banco.

### Regras aplicadas
- Somente administrador cadastrado no terminal acessa CRUD e dados pessoais; auto-cadastro público bloqueado.
- Validação dos campos e referências, unicidade de unidade e cobrança por competência.
- Reserva exige espaço reservável, unidade do mesmo condomínio, horários válidos e não permite conflito.
- Campos monetários são armazenados como inteiros em centavos.
- Cadastros referenciados não podem ser apagados sem antes remover os dependentes.
- O relatório de ponto é um lançamento manual; não calcula férias, adicionais ou INSS.

### Endpoints
`GET /status` — sem autenticação.
`POST /api/auth/sign-in/email` — login (Better Auth).
`POST /api/auth/sign-out` — sair.
`GET /api/me` — sessão administrativa.
`GET /api/{recurso}` — listar.
`POST /api/{recurso}` — criar.
`GET /api/{recurso}/{id}` — consultar.
`PUT /api/{recurso}/{id}` — atualizar.
`PATCH /api/{recurso}/{id}` — atualizar somente os campos informados.
`DELETE /api/{recurso}/{id}` — excluir.

Recursos: `condominios`, `unidades`, `moradores`, `funcionarios`, `pontos`, `despesas`, `cobrancas`, `espacos`, `reservas`, `visitantes`, `comunicados`, `ocorrencias`.

## Atenção
É um Projeto acadêmico de Análise e Desenvolvimento de Sistemas (ADS) local, não pronto para uso de produção. Para uma implantação real seria necessário definir perfis de moradores/porteiros, LGPD, proteção de logs, backups, auditoria, recuperação de senha, HTTPS, autenticação reforçada e integração autorizada a equipamentos.notas distintas: **esta implementação usa SQLite**.
