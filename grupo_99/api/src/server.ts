import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import { randomUUID } from 'node:crypto';
import { fromNodeHeaders } from 'better-auth/node';
import { and, eq, gt, lt, ne } from 'drizzle-orm';
import { ZodError } from 'zod';
import { auth } from './auth.js';
import { db } from './db.js';
import { administradores, reservas, espacos, unidades } from './schema.js';
import { resources, nomeRecurso, type Recurso } from './resources.js';
import { registrarPortal } from './portal.js';

const api = Fastify({ logger: true });
api.register(cors, { origin: process.env.CLIENT_ORIGIN || 'http://localhost:3000', credentials: true,
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'], allowedHeaders: ['Content-Type','Authorization','X-Requested-With'] });
api.setErrorHandler((err,req,reply) => {
  if (err instanceof ZodError) return reply.status(400).send({ erro: 'Dados inválidos', detalhes: err.issues.map(i=>`${i.path.join('.')}: ${i.message}`) });
  const codigo = (err as Error & { code?: string }).code || '';
  if (codigo.startsWith('SQLITE_CONSTRAINT')) return reply.status(409).send({erro: 'Registro duplicado ou vinculado a outros dados. Verifique as referências.'});
  api.log.error(err);
  return reply.status(500).send({erro:'Erro interno. Verifique o terminal da API.'});
});
api.register(registrarPortal);
api.get('/status', async () => ({ status: 'ok', sistema:'Gestão Condominial', banco:'SQLite', autenticacao:'Better Auth' }));
// Endpoint público para criar contas não é disponibilizado no painel.
// O administrador é criado localmente pelo comando npm run criar-admin.
api.route({ method: ['GET','POST'], url:'/api/auth/*', handler: async (req, reply) => {
  const rota = req.url.split('?')[0];
  if (rota === '/api/auth/sign-up/email') return reply.code(403).send({erro:'Cadastro público desabilitado. Use npm run criar-admin.'});
  const url = new URL(req.url, process.env.BETTER_AUTH_URL || 'http://localhost:4000');
  const headers = fromNodeHeaders(req.headers);
  const requisicao = new Request(url.toString(), {method:req.method, headers,
    ...(req.method !== 'GET' && req.body !== undefined ? {body: JSON.stringify(req.body)} : {})});
  const resposta = await auth.handler(requisicao);
  reply.code(resposta.status);
  resposta.headers.forEach((valor,chave)=>{if(chave.toLowerCase()!=='set-cookie') reply.header(chave,valor);});
  const cookies = resposta.headers.getSetCookie();
  if (cookies.length) reply.header('set-cookie',cookies);
  const tipo = resposta.headers.get('content-type');if (tipo) reply.type(tipo);
  return reply.send(await resposta.text());
}});
async function validarAdmin(req: {headers: Record<string,unknown>}, reply: {code:(n:number)=>{send:(v:unknown)=>unknown}}) {
  const sessao = await auth.api.getSession({ headers: fromNodeHeaders(req.headers as Parameters<typeof fromNodeHeaders>[0]) });
  if (!sessao?.user?.id) { reply.code(401).send({erro:'Faça login para acessar.'}); return null; }
  const adms = await db.select().from(administradores).where(eq(administradores.userId,sessao.user.id));
  if (!adms.length) { reply.code(403).send({erro:'Usuário sem permissão de administrador.'}); return null; }
  return sessao.user;
}
api.get('/api/me', async (req,reply) => {
  const usuario = await validarAdmin(req,reply);if (!usuario) return reply;
  return { usuario: { id:usuario.id, nome:usuario.name, email:usuario.email, papel:'administrador' } };
});
async function validarReserva(dados: any, ignorarId?: string) {
  const [espaco] = await db.select().from(espacos).where(eq(espacos.id,dados.espacoId));
  const [unidade] = await db.select().from(unidades).where(eq(unidades.id,dados.unidadeId));
  if (!espaco || !unidade) return 'Espaço ou unidade não encontrado.';
  if (espaco.condominioId !== unidade.condominioId) return 'Espaço e unidade devem pertencer ao mesmo condomínio.';
  if (!espaco.reservavel) return 'Esse espaço não aceita reservas.';
  if (dados.status === 'confirmada') {
    const conflitos = await db.select().from(reservas).where(and(
      eq(reservas.espacoId,dados.espacoId),eq(reservas.data,dados.data),
      eq(reservas.status,'confirmada'),lt(reservas.inicio,dados.fim),gt(reservas.fim,dados.inicio),
      ...(ignorarId ? [ne(reservas.id,ignorarId)] : []),
    ));
    if (conflitos.length) return 'Esse espaço já está reservado no horário informado.';
  }
  return null;
}
async function consistencia(recurso: Recurso, dados: any, ignorarId?: string) {
  if (recurso==='reservas') return validarReserva(dados,ignorarId);
  if (recurso==='ocorrencias' && dados.unidadeId) {
    const [unidade] = await db.select().from(unidades).where(eq(unidades.id,dados.unidadeId));
    if (!unidade || unidade.condominioId!==dados.condominioId) return 'A unidade não pertence ao condomínio informado.';
  }
  return null;
}
api.get<{Params:{recurso:string}}>('/api/:recurso',async(req,reply)=>{
  const usuario=await validarAdmin(req,reply);if(!usuario)return reply;
  if(!nomeRecurso(req.params.recurso))return reply.code(404).send({erro:'Recurso não encontrado'});
  const tabela = resources[req.params.recurso].tabela;
  const itens = await db.select().from(tabela as any);
  return { itens: [...itens].sort((a:any,b:any)=>String(b.criadoEm||'').localeCompare(String(a.criadoEm||''))) };
});
api.get<{Params:{recurso:string,id:string}}>('/api/:recurso/:id',async(req,reply)=>{
  const usuario=await validarAdmin(req,reply);if(!usuario)return reply;
  if(!nomeRecurso(req.params.recurso))return reply.code(404).send({erro:'Recurso não encontrado'});
  const tabela=resources[req.params.recurso].tabela as any;
  const [item]=await db.select().from(tabela).where(eq(tabela.id,req.params.id));
  if(!item)return reply.code(404).send({erro:'Registro não encontrado'});
  return {item};
});
api.post<{Params:{recurso:string}}>('/api/:recurso',async(req,reply)=>{
  const usuario=await validarAdmin(req,reply);if(!usuario)return reply;
  if(!nomeRecurso(req.params.recurso))return reply.code(404).send({erro:'Recurso não encontrado'});
  const config=resources[req.params.recurso];
  const dados=(config.schema as any).parse(req.body);
  const problema=await consistencia(req.params.recurso,dados);if(problema)return reply.code(400).send({erro:problema});
  const novo={id:randomUUID(),...dados};
  await db.insert(config.tabela as any).values(novo);
  return reply.code(201).send({item:novo});
});
api.put<{Params:{recurso:string,id:string}}>('/api/:recurso/:id',async(req,reply)=>{
  const usuario=await validarAdmin(req,reply);if(!usuario)return reply;
  if(!nomeRecurso(req.params.recurso))return reply.code(404).send({erro:'Recurso não encontrado'});
  const config=resources[req.params.recurso], tabela=config.tabela as any;
  const dados=(config.schema as any).parse(req.body);
  const problema=await consistencia(req.params.recurso,dados,req.params.id);if(problema)return reply.code(400).send({erro:problema});
  const [item]=await db.select().from(tabela).where(eq(tabela.id,req.params.id));
  if(!item)return reply.code(404).send({erro:'Registro não encontrado'});
  await db.update(tabela).set(dados).where(eq(tabela.id,req.params.id));
  return {item:{...item,...dados}};
});
api.patch<{Params:{recurso:string,id:string}}>('/api/:recurso/:id',async(req,reply)=>{
  const usuario=await validarAdmin(req,reply);if(!usuario)return reply;
  if(!nomeRecurso(req.params.recurso))return reply.code(404).send({erro:'Recurso não encontrado'});
  const config=resources[req.params.recurso], tabela=config.tabela as any;
  const [item]=await db.select().from(tabela).where(eq(tabela.id,req.params.id));
  if(!item)return reply.code(404).send({erro:'Registro não encontrado'});
  if(!req.body || typeof req.body!=='object' || Array.isArray(req.body))return reply.code(400).send({erro:'Envie um objeto JSON com campos a alterar.'});
  const corpo = req.body as Record<string,unknown>;
  const campos=Object.keys((config.schema as any).shape || {});
  if(!Object.keys(corpo).length || Object.keys(corpo).some(k=>!campos.includes(k))) return reply.code(400).send({erro:'Informe apenas campos válidos para atualização.'});
  const dados=(config.schema as any).parse(Object.fromEntries(campos.map(k=>[k,k in corpo?corpo[k]:(item as any)[k]])));
  const problema=await consistencia(req.params.recurso,dados,req.params.id);if(problema)return reply.code(400).send({erro:problema});
  await db.update(tabela).set(dados).where(eq(tabela.id,req.params.id));
  return {item:{...item,...dados}};
});
api.delete<{Params:{recurso:string,id:string}}>('/api/:recurso/:id',async(req,reply)=>{
  const usuario=await validarAdmin(req,reply);if(!usuario)return reply;
  if(!nomeRecurso(req.params.recurso))return reply.code(404).send({erro:'Recurso não encontrado'});
  const tabela=resources[req.params.recurso].tabela as any;
  const [item]=await db.select().from(tabela).where(eq(tabela.id,req.params.id));
  if(!item)return reply.code(404).send({erro:'Registro não encontrado'});
  await db.delete(tabela).where(eq(tabela.id,req.params.id));
  return {excluido:true};
});
const porta=Number(process.env.PORT||4000);
api.listen({port:porta,host:process.env.API_HOST || '0.0.0.0'}).then(()=>console.log(`API em http://localhost:${porta}/status`)).catch(err=>{console.error(err);process.exit(1)});
