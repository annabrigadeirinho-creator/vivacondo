# VivaCondo

Sistema de gestão condominial multiplataforma com **API REST**, **modelagem relacional** e **controle de acesso por perfil (RBAC)** para **Administrador**, **Síndico** e **Morador**. Projeto acadêmico desenvolvido com foco em regras de negócio, integridade de dados e validação de endpoints.

## Principais módulos e funcionalidades
- **Gestão e cadastros:** moradores, funcionários, unidades e reservas de espaços.
- **Financeiro:** controle de despesas, cotas condominiais e folha de pagamento.
- **Operacional:** registro de visitantes, comunicados e ocorrências.
- **Segurança:** autenticação e autorização por perfil de usuário (RBAC).
- **Qualidade de API:** testes das operações CRUD e rotas validados no Postman.

## Estrutura do repositório
Os arquivos estão organizados dentro da pasta `grupo_99/`:

- `grupo_99/api/` — API REST (TypeScript, Node.js, Fastify, SQLite, Drizzle ORM e Better Auth).
- `grupo_99/web/` — Interface web (Next.js e Axios).
- `grupo_99/mobile/` e `grupo_99/app/` — Aplicativo mobile (Expo / React Native).
- `grupo_99/desktop/` — Aplicação desktop (Electron).
- `grupo_99/docs/` — Diagramas DER/MER e documentação de apoio do banco de dados.
- `grupo_99/postman/` — Coleção e ambiente local para testes de endpoints no Postman.

## Tecnologias utilizadas
- **Back-end:** Node.js, TypeScript, Fastify, Better Auth
- **Banco de dados:** SQLite, Drizzle ORM
- **Front-end e Multiplataforma:** Next.js, Axios, React Native, Expo, Electron
- **Qualidade e Modelagem:** Postman, Figma, DER/MER

## Como executar localmente
1. Clone o repositório:
   ```bash
  git clone https://github.com/annabrigadeirinho-creator/vivacondo.git
