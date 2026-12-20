import { sqliteTable, text, integer, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

const dataCriacao = () => text('criado_em').notNull().default(sql`(datetime('now'))`);
export const condominios = sqliteTable('condominios', {
  id: text('id').primaryKey(), nome: text('nome').notNull(), cnpj: text('cnpj'),
  endereco: text('endereco').notNull(), criadoEm: dataCriacao(),
});
export const unidades = sqliteTable('unidades', {
  id: text('id').primaryKey(), condominioId: text('condominio_id').notNull().references(() => condominios.id, {onDelete:'restrict'}),
  bloco: text('bloco').notNull(), numero: text('numero').notNull(), tipo: text('tipo').notNull(),
  situacao: text('situacao').notNull(), criadoEm: dataCriacao(),
}, t => [uniqueIndex('unidade_unica').on(t.condominioId,t.bloco,t.numero)]);
export const moradores = sqliteTable('moradores', {
  id: text('id').primaryKey(), unidadeId: text('unidade_id').notNull().references(() => unidades.id,{onDelete:'restrict'}),
  nome: text('nome').notNull(), telefone: text('telefone'), email: text('email'), vinculo: text('vinculo').notNull(),
  ativo: integer('ativo',{mode:'boolean'}).notNull().default(true), criadoEm: dataCriacao(),
});
export const funcionarios = sqliteTable('funcionarios', {
  id: text('id').primaryKey(), condominioId: text('condominio_id').notNull().references(() => condominios.id,{onDelete:'restrict'}),
  nome: text('nome').notNull(), cargo: text('cargo').notNull(), salarioCentavos: integer('salario_centavos').notNull(),
  ativo: integer('ativo',{mode:'boolean'}).notNull().default(true), criadoEm: dataCriacao(),
});
export const pontos = sqliteTable('pontos', {
  id: text('id').primaryKey(), funcionarioId: text('funcionario_id').notNull().references(() => funcionarios.id,{onDelete:'restrict'}),
  data: text('data').notNull(), entrada: text('entrada').notNull(), saida: text('saida'), observacao: text('observacao'), criadoEm: dataCriacao(),
}, t => [uniqueIndex('ponto_funcionario_data').on(t.funcionarioId,t.data)]);
export const despesas = sqliteTable('despesas', {
  id: text('id').primaryKey(), condominioId: text('condominio_id').notNull().references(() => condominios.id,{onDelete:'restrict'}),
  categoria: text('categoria').notNull(), descricao: text('descricao').notNull(), competencia: text('competencia').notNull(),
  valorCentavos: integer('valor_centavos').notNull(), vencimento: text('vencimento').notNull(),
  quitada: integer('quitada',{mode:'boolean'}).notNull().default(false), criadoEm: dataCriacao(),
});
export const cobrancas = sqliteTable('cobrancas', {
  id: text('id').primaryKey(), unidadeId: text('unidade_id').notNull().references(() => unidades.id,{onDelete:'restrict'}),
  competencia: text('competencia').notNull(), valorCentavos: integer('valor_centavos').notNull(),
  vencimento: text('vencimento').notNull(), status: text('status').notNull().default('pendente'), criadoEm: dataCriacao(),
}, t => [uniqueIndex('cobranca_unidade_competencia').on(t.unidadeId,t.competencia)]);
export const espacos = sqliteTable('espacos', {
  id: text('id').primaryKey(), condominioId: text('condominio_id').notNull().references(() => condominios.id,{onDelete:'restrict'}),
  nome: text('nome').notNull(), tipo: text('tipo').notNull(), reservavel: integer('reservavel',{mode:'boolean'}).notNull(),
  descricao: text('descricao'), criadoEm: dataCriacao(),
});
export const reservas = sqliteTable('reservas', {
  id: text('id').primaryKey(), espacoId: text('espaco_id').notNull().references(() => espacos.id,{onDelete:'restrict'}),
  unidadeId: text('unidade_id').notNull().references(() => unidades.id,{onDelete:'restrict'}),
  data: text('data').notNull(), inicio: text('inicio').notNull(), fim: text('fim').notNull(),
  status: text('status').notNull().default('confirmada'), criadoEm: dataCriacao(),
});
export const visitantes = sqliteTable('visitantes', {
  id: text('id').primaryKey(), unidadeId: text('unidade_id').notNull().references(() => unidades.id,{onDelete:'restrict'}),
  nome: text('nome').notNull(), data: text('data').notNull(), observacao: text('observacao'),
  status: text('status').notNull().default('autorizado'), criadoEm: dataCriacao(),
});
export const comunicados = sqliteTable('comunicados', {
  id: text('id').primaryKey(), condominioId: text('condominio_id').notNull().references(() => condominios.id,{onDelete:'restrict'}),
  titulo: text('titulo').notNull(), mensagem: text('mensagem').notNull(), criadoEm: dataCriacao(),
});
export const ocorrencias = sqliteTable('ocorrencias', {
  id: text('id').primaryKey(), condominioId: text('condominio_id').notNull().references(() => condominios.id,{onDelete:'restrict'}),
  unidadeId: text('unidade_id').references(() => unidades.id,{onDelete:'set null'}),
  titulo: text('titulo').notNull(), descricao: text('descricao').notNull(),
  status: text('status').notNull().default('aberta'), criadoEm: dataCriacao(),
});
export const administradores = sqliteTable('administradores', {
  userId: text('user_id').primaryKey(), criadoEm: dataCriacao(),
});
