/** Extensão isolada: perfis e operações multiusuário. Os CRUDs originais permanecem intactos. */
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { fromNodeHeaders } from 'better-auth/node';
import { randomUUID } from 'node:crypto';
import { and, eq, gt, lt, ne } from 'drizzle-orm';
import { z } from 'zod';
import { auth } from './auth.js';
import { db, sqlite } from './db.js';
import { resources, nomeRecurso, type Recurso } from './resources.js';
import { reservas, espacos, unidades } from './schema.js';

type Papel = 'administrador' | 'sindico' | 'morador';
type Acao = 'ler' | 'criar' | 'editar' | 'excluir';
type Perfil = { id: string; nome: string; email: string; papel: Papel; condominioId: string | null; unidadeId: string | null };
type Registro = Record<string, any>;
const todas = Object.keys(resources) as Recurso[];
const operacoes: Record<Papel, Partial<Record<Recurso, Acao[]>>> = {
  administrador: Object.fromEntries(todas.map(r=>[r,['ler','criar','editar','excluir']])) as Record<Recurso,Acao[]>,
  sindico: Object.fromEntries(todas.filter(r=>r!=='condominios').map(r=>[r,['ler','criar','editar','excluir']])) as Partial<Record<Recurso,Acao[]>>,
  morador: {
    unidades:['ler'], moradores:['ler'], cobrancas:['ler'], espacos:['ler'], comunicados:['ler'],
    reservas:['ler','criar','editar'], visitantes:['ler','criar','editar'], ocorrencias:['ler','criar'],
  },
};
const nomes = z.object({
  nome: z.string().trim().min(2).max(150),
  email: z.email(),
  senha: z.string().min(8).max(128),
  papel: z.enum(['sindico','morador']),
  condominioId: z.uuid().optional().nullable(),
  unidadeId: z.uuid().optional().nullable(),
}).strict();
function erro(reply: FastifyReply, status: number, mensagem: string) { return reply.code(status).send({erro:mensagem}); }
async function perfil(req: FastifyRequest, reply: FastifyReply): Promise<Perfil | null> {
  const sessao = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (!sessao?.user?.id) { erro(reply,401,'Faça login para acessar.'); return null; }
  const u = sessao.user;
  const administrador = sqlite.prepare('SELECT user_id FROM administradores WHERE user_id = ?').get(u.id);
  if (administrador) return {id:u.id,nome:u.name,email:u.email,papel:'administrador',condominioId:null,unidadeId:null};
  const acesso = sqlite.prepare('SELECT papel, condominio_id, unidade_id FROM acessos WHERE user_id = ?').get(u.id) as
    {papel:'sindico'|'morador';condominio_id:string|null;unidade_id:string|null}|undefined;
  if (!acesso) {erro(reply,403,'Conta sem perfil de acesso.');return null;}
  return {id:u.id,nome:u.name,email:u.email,papel:acesso.papel,condominioId:acesso.condominio_id,unidadeId:acesso.unidade_id};
}
function permitido(u: Perfil,r:Recurso,acao:Acao) {return operacoes[u.papel][r]?.includes(acao) === true;}
function condominioUnidade(id: string | null | undefined): string | null {
  if (!id) return null;
  const un = sqlite.prepare('SELECT condominio_id FROM unidades WHERE id=?').get(id) as {condominio_id:string}|undefined;
  return un?.condominio_id || null;
}
function condominioEspaco(id: string | null | undefined): string | null {
  if (!id) return null;
  const esp = sqlite.prepare('SELECT condominio_id FROM espacos WHERE id=?').get(id) as {condominio_id:string}|undefined;
  return esp?.condominio_id || null;
}
function condominioFuncionario(id: string | null | undefined): string | null {
  if (!id) return null;
  const func = sqlite.prepare('SELECT condominio_id FROM funcionarios WHERE id=?').get(id) as {condominio_id:string}|undefined;
  return func?.condominio_id || null;
}
function escopo(r:Recurso,item:Registro,u:Perfil):boolean {
  if(u.papel==='administrador')return true;
  const cid = u.condominioId;
  if(!cid)return false;
  if(r==='condominios') return item.id === cid;
  if(r==='unidades')return item.condominioId===cid && (u.papel!=='morador'||item.id===u.unidadeId);
  if(['moradores','cobrancas','visitantes'].includes(r))
    return condominioUnidade(item.unidadeId)===cid && (u.papel!=='morador'||item.unidadeId===u.unidadeId);
  if(r==='reservas')
    return condominioUnidade(item.unidadeId)===cid && condominioEspaco(item.espacoId)===cid &&
      (u.papel!=='morador'||item.unidadeId===u.unidadeId);
  if(r==='pontos')return u.papel==='sindico' && condominioFuncionario(item.funcionarioId)===cid;
  if(['despesas','funcionarios','espacos','comunicados'].includes(r))return item.condominioId===cid;
  if(r==='ocorrencias')return item.condominioId===cid && (u.papel!=='morador'||item.unidadeId===u.unidadeId);
  return false;
}
async function validarDados(r:Recurso,item:Registro,ignorarId?:string):Promise<string|null> {
  if(r==='ocorrencias'&&item.unidadeId&&condominioUnidade(item.unidadeId)!==item.condominioId)
    return 'A unidade não pertence ao condomínio informado.';
  if(r==='reservas') {
    const [espaco]=await db.select().from(espacos).where(eq(espacos.id,item.espacoId));
    const [unidade]=await db.select().from(unidades).where(eq(unidades.id,item.unidadeId));
    if(!espaco||!unidade)return 'Espaço ou unidade não encontrado.';
    if(espaco.condominioId!==unidade.condominioId)return 'Espaço e unidade são de condomínios diferentes.';
    if(!espaco.reservavel)return 'Este espaço não permite reservas.';
    if(item.status==='confirmada') {
      const conflitos=await db.select().from(reservas).where(and(
        eq(reservas.espacoId,item.espacoId),eq(reservas.data,item.data),eq(reservas.status,'confirmada'),
        lt(reservas.inicio,item.fim),gt(reservas.fim,item.inicio),
        ...(ignorarId?[ne(reservas.id,ignorarId)]:[]),
      ));
      if(conflitos.length)return 'O espaço já está reservado neste horário.';
    }
  }
  return null;
}
async function obter(r:Recurso,id:string):Promise<Registro|null>{
  const tabela=resources[r].tabela as any;
  const [item]=await db.select().from(tabela).where(eq(tabela.id,id));
  return (item as Registro) || null;
}
function conferirMoradorEdicao(u:Perfil,r:Recurso,atual:Registro,novo:Registro):boolean {
  if(u.papel!=='morador')return true;
  if(r==='reservas')return atual.status==='confirmada' && novo.status==='cancelada' &&
    Object.keys(novo).every(k=>k==='status'||novo[k]===atual[k]);
  if(r==='visitantes')return atual.status==='autorizado' && novo.status==='cancelado' &&
    Object.keys(novo).every(k=>k==='status'||novo[k]===atual[k]);
  return false;
}
export async function registrarPortal(api:FastifyInstance) {
  api.get('/api/portal/me',async(req,reply)=>{
    const u=await perfil(req,reply);if(!u)return reply;
    return {usuario:u,permissoes:operacoes[u.papel]};
  });
  api.get('/api/portal/usuarios',async(req,reply)=>{
    const u=await perfil(req,reply);if(!u)return reply;
    if(u.papel!=='administrador')return erro(reply,403,'Apenas o administrador gerencia contas.');
    const itens=sqlite.prepare(`SELECT u.id,u.name as nome,u.email,
      CASE WHEN a.user_id IS NOT NULL THEN 'administrador' ELSE p.papel END as papel,
      p.condominio_id as condominioId,p.unidade_id as unidadeId
      FROM "user" u LEFT JOIN administradores a ON a.user_id=u.id LEFT JOIN acessos p ON p.user_id=u.id
      WHERE a.user_id IS NOT NULL OR p.user_id IS NOT NULL ORDER BY u.name`).all();
    return {itens};
  });
  api.post('/api/portal/usuarios',async(req,reply)=>{
    const u=await perfil(req,reply);if(!u)return reply;
    if(u.papel!=='administrador')return erro(reply,403,'Apenas o administrador cria usuários.');
    const valid=nomes.safeParse(req.body);
    if(!valid.success)return erro(reply,400,valid.error.issues.map(i=>`${i.path.join('.')}: ${i.message}`).join('; '));
    const dados=valid.data;
    let condominioId:string|null=null,unidadeId:string|null=null;
    if(dados.papel==='sindico'){
      condominioId=dados.condominioId||null;
      if(!condominioId||!sqlite.prepare('SELECT id FROM condominios WHERE id=?').get(condominioId))
        return erro(reply,400,'Escolha um condomínio existente para o síndico.');
    } else {
      unidadeId=dados.unidadeId||null;
      condominioId=condominioUnidade(unidadeId);
      if(!unidadeId||!condominioId)return erro(reply,400,'Escolha uma unidade existente para o morador.');
    }
    if(sqlite.prepare('SELECT id FROM "user" WHERE lower(email)=lower(?)').get(dados.email))
      return erro(reply,409,'Este e-mail já está cadastrado.');
    const criado=await auth.api.signUpEmail({body:{name:dados.nome,email:dados.email.toLowerCase(),password:dados.senha}});
    if(!criado?.user?.id)return erro(reply,500,'Não foi possível criar a conta.');
    sqlite.prepare('INSERT INTO acessos(user_id,papel,condominio_id,unidade_id) VALUES (?,?,?,?)')
      .run(criado.user.id,dados.papel,condominioId,unidadeId);
    return reply.code(201).send({usuario:{id:criado.user.id,nome:dados.nome,email:dados.email.toLowerCase(),papel:dados.papel,condominioId,unidadeId}});
  });
  api.get<{Params:{recurso:string}}>('/api/portal/:recurso',async(req,reply)=>{
    const u=await perfil(req,reply);if(!u)return reply;
    const r=req.params.recurso;
    if(!nomeRecurso(r))return erro(reply,404,'Recurso não encontrado.');
    if(!permitido(u,r,'ler'))return erro(reply,403,'Sem permissão para consultar este recurso.');
    const itens=(await db.select().from(resources[r].tabela as any)) as Registro[];
    return {itens:itens.filter(item=>escopo(r,item,u)).sort((a,b)=>String(b.criadoEm||'').localeCompare(String(a.criadoEm||'')))};
  });
  api.get<{Params:{recurso:string,id:string}}>('/api/portal/:recurso/:id',async(req,reply)=>{
    const u=await perfil(req,reply);if(!u)return reply;
    const r=req.params.recurso;
    if(!nomeRecurso(r))return erro(reply,404,'Recurso não encontrado.');
    if(!permitido(u,r,'ler'))return erro(reply,403,'Sem permissão para consultar este recurso.');
    const item=await obter(r,req.params.id);
    if(!item||!escopo(r,item,u))return erro(reply,404,'Registro não encontrado.');
    return {item};
  });
  api.post<{Params:{recurso:string}}>('/api/portal/:recurso',async(req,reply)=>{
    const u=await perfil(req,reply);if(!u)return reply;
    const r=req.params.recurso;
    if(!nomeRecurso(r))return erro(reply,404,'Recurso não encontrado.');
    if(!permitido(u,r,'criar'))return erro(reply,403,'Sem permissão para criar este recurso.');
    const parsed=(resources[r].schema as any).safeParse(req.body);
    if(!parsed.success)return erro(reply,400,parsed.error.issues.map((i:any)=>`${i.path.join('.')}: ${i.message}`).join('; '));
    const dados=parsed.data as Registro;
    if(!escopo(r,dados,u))return erro(reply,403,'O registro não pertence ao seu condomínio ou unidade.');
    const problema=await validarDados(r,dados);if(problema)return erro(reply,400,problema);
    const item={id:randomUUID(),...dados};
    await db.insert(resources[r].tabela as any).values(item);
    return reply.code(201).send({item});
  });
  async function editar(req:FastifyRequest<{Params:{recurso:string,id:string}}>,reply:FastifyReply,parcial:boolean) {
    const u=await perfil(req,reply);if(!u)return reply;
    const r=req.params.recurso;
    if(!nomeRecurso(r))return erro(reply,404,'Recurso não encontrado.');
    if(!permitido(u,r,'editar'))return erro(reply,403,'Sem permissão para editar este recurso.');
    const antigo=await obter(r,req.params.id);
    if(!antigo||!escopo(r,antigo,u))return erro(reply,404,'Registro não encontrado.');
    const config=resources[r];
    const corpo=req.body;
    if(!corpo||typeof corpo!=='object'||Array.isArray(corpo))return erro(reply,400,'Informe um objeto JSON.');
    const chaves=Object.keys((config.schema as any).shape || {});
    if(parcial&&(!Object.keys(corpo).length||Object.keys(corpo).some(k=>!chaves.includes(k))))
      return erro(reply,400,'Informe apenas campos válidos para atualização.');
    const entrada=parcial?Object.fromEntries(chaves.map(k=>[k,k in (corpo as object)?(corpo as any)[k]:antigo[k]])):corpo;
    const parsed=(config.schema as any).safeParse(entrada);
    if(!parsed.success)return erro(reply,400,parsed.error.issues.map((i:any)=>`${i.path.join('.')}: ${i.message}`).join('; '));
    const dados=parsed.data as Registro;
    if(!escopo(r,dados,u))return erro(reply,403,'Alteração fora do seu condomínio ou unidade.');
    if(!conferirMoradorEdicao(u,r,antigo,dados))return erro(reply,403,'Moradores apenas podem cancelar suas reservas ou autorizações.');
    const problema=await validarDados(r,dados,req.params.id);if(problema)return erro(reply,400,problema);
    const tabela=config.tabela as any;
    await db.update(tabela).set(dados).where(eq(tabela.id,req.params.id));
    return {item:{...antigo,...dados}};
  }
  api.put<{Params:{recurso:string,id:string}}>('/api/portal/:recurso/:id',(req,reply)=>editar(req,reply,false));
  api.patch<{Params:{recurso:string,id:string}}>('/api/portal/:recurso/:id',(req,reply)=>editar(req,reply,true));
  api.delete<{Params:{recurso:string,id:string}}>('/api/portal/:recurso/:id',async(req,reply)=>{
    const u=await perfil(req,reply);if(!u)return reply;
    const r=req.params.recurso;
    if(!nomeRecurso(r))return erro(reply,404,'Recurso não encontrado.');
    if(!permitido(u,r,'excluir'))return erro(reply,403,'Sem permissão para excluir este recurso.');
    const item=await obter(r,req.params.id);
    if(!item||!escopo(r,item,u))return erro(reply,404,'Registro não encontrado.');
    const tabela=resources[r].tabela as any;
    await db.delete(tabela).where(eq(tabela.id,req.params.id));
    return {excluido:true};
  });
}
