# VivaCondo - regras de perfis e integridade (fonte: portal.ts e prepare.ts)

## Autenticacao e tabelas (confirmado no DDL)

- Better Auth: `user`, `session`, `account` e `verification`.
- `session.userId` e `account.userId` referenciam `user.id` com ON DELETE CASCADE.
- `acessos.user_id` e chave primaria E chave estrangeira para `user.id` com ON DELETE CASCADE.
- `acessos.condominio_id` e `acessos.unidade_id` sao FKs **opcionais**, com ON DELETE RESTRICT.
- `acessos.papel` exige `sindico` ou `morador` via CHECK.
- `administradores.user_id` e chave primaria, mas **nao declara FK**. A correspondencia com `user.id` ocorre na aplicacao (`portal.ts`).
- `verification` nao declara FK.
- O codigo de `portal.ts` exige condominio para sindico e unidade para morador; o CHECK do SQLite sozinho nao faz essa validacao.

## Perfis e permissoes (portal.ts)
| Perfil          |         Regras 
|-----------------|------------------------------------------------------------------------------------------------|
| Administrador   | `ler`, `criar`, `editar` e `excluir` todos os recursos registrados em `resources.ts`. |
| Sindico         | `ler`, `criar`, `editar` e `excluir` todos os recursos exceto `condominios`, filtrados pelo condominio. |
| Morador         | `ler`: unidades, moradores, cobrancas, espacos, comunicados. |
| Morador         | Reservas e visitantes: `ler`, `criar`, `editar`; `editar` apenas para cancelar registro confirmado/autorizado.
| Morador         | Ocorrencias: `ler` e `criar`; conforme escopo de unidade. |

## Regras da API
- Apenas administrador cria novos perfis sindico/morador.
- A listagem e os dados sao filtrados pelo condominio e, para morador, pela unidade, conforme o recurso.
- Reservas nao podem se sobrepor para o mesmo espaco/data/horario quando confirmadas.
- O registro do sindico exige um condominio existente; o do morador, unidade existente.
- A tabela `administradores` nao tem foreign key para `user`, portanto nao descrever isso como integridade referencial aplicada no SQLite.

## Cuidados, Observacao
- O DDL acompanha a documentacao e nao deve ser executado no banco em uso.
- O modelo representa o **DDL fornecido** em `prepare.ts` e `schema.ts`, nao uma inspecao direta do arquivo `condominio.sqlite`; com CREATE TABLE IF NOT EXISTS, um banco preexistente pode ter estrutura divergente.
- Nao ha necessidade de usar MySQL Workbench: O arquivos editaveis Mermaid.
