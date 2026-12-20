import { z } from 'zod';
import * as tabelas from './schema.js';
const texto = z.string().trim().min(1).max(250);
const opc = z.string().trim().max(500).optional().nullable();
const email = z.union([z.email(), z.literal('')]).optional().nullable();
const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use AAAA-MM-DD');
const mes = z.string().regex(/^\d{4}-\d{2}$/, 'Use AAAA-MM');
const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM');
const moeda = z.number().int().min(0).max(100_000_000_00);
const b = z.boolean();
const chave = z.string().uuid();
export const resources = {
  condominios: {
    tabela: tabelas.condominios,
    schema: z.object({ nome: texto, cnpj: opc, endereco: texto }).strict(),
  },
  unidades: {
    tabela: tabelas.unidades,
    schema: z.object({ condominioId: chave, bloco: texto, numero: texto, tipo: z.enum(['apartamento','casa','loja','outro']), situacao: z.enum(['ocupada','vaga']) }).strict(),
  },
  moradores: {
    tabela: tabelas.moradores,
    schema: z.object({ unidadeId: chave, nome: texto, telefone: opc, email, vinculo: z.enum(['proprietario','inquilino','outro']), ativo: b }).strict(),
  },
  funcionarios: {
    tabela: tabelas.funcionarios,
    schema: z.object({ condominioId: chave, nome: texto, cargo: texto, salarioCentavos: moeda, ativo: b }).strict(),
  },
  pontos: {
    tabela: tabelas.pontos,
    schema: z.object({ funcionarioId: chave, data, entrada: hora, saida: hora.optional().nullable(), observacao: opc }).strict().refine(x=>!x.saida || x.saida>x.entrada, 'Saída deve ser posterior à entrada'),
  },
  despesas: {
    tabela: tabelas.despesas,
    schema: z.object({ condominioId: chave, categoria: z.enum(['agua','energia','salarios','limpeza','manutencao','seguranca','outros']), descricao: texto, competencia: mes, valorCentavos: moeda, vencimento: data, quitada: b }).strict(),
  },
  cobrancas: {
    tabela: tabelas.cobrancas,
    schema: z.object({ unidadeId: chave, competencia: mes, valorCentavos: moeda, vencimento: data, status: z.enum(['pendente','paga']) }).strict(),
  },
  espacos: {
    tabela: tabelas.espacos,
    schema: z.object({ condominioId: chave, nome: texto, tipo: z.enum(['lazer','infraestrutura','servico']), reservavel: b, descricao: opc }).strict(),
  },
  reservas: {
    tabela: tabelas.reservas,
    schema: z.object({ espacoId: chave, unidadeId: chave, data, inicio: hora, fim: hora, status: z.enum(['confirmada','cancelada']) }).strict().refine(x=>x.fim>x.inicio,'Término deve ser depois do início'),
  },
  visitantes: {
    tabela: tabelas.visitantes,
    schema: z.object({ unidadeId: chave, nome: texto, data, observacao: opc, status: z.enum(['autorizado','cancelado']) }).strict(),
  },
  comunicados: {
    tabela: tabelas.comunicados,
    schema: z.object({ condominioId: chave, titulo: texto, mensagem: z.string().trim().min(1).max(3000) }).strict(),
  },
  ocorrencias: {
    tabela: tabelas.ocorrencias,
    schema: z.object({ condominioId: chave, unidadeId: chave.optional().nullable(), titulo: texto, descricao: z.string().trim().min(1).max(3000), status: z.enum(['aberta','em_andamento','resolvida']) }).strict(),
  },
} as const;
export type Recurso = keyof typeof resources;
export function nomeRecurso(valor: string): valor is Recurso { return Object.prototype.hasOwnProperty.call(resources,valor); }
