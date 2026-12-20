'use client';
/** Portal multiusuário: nova rota isolada; página de administrador original preservada. */
import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {Building2,LogOut,Plus,RefreshCw,ShieldCheck,Trash2,X,Pencil,Users,ArrowLeft} from 'lucide-react';
import {api,authClient,apiError} from '@/lib/api';
import {configs,resources,labelFor,money,type Resource,type RowData,type Field} from '@/lib/config';
import styles from './portal.module.css';
type Papel='administrador'|'sindico'|'morador';
type Acao='ler'|'criar'|'editar'|'excluir';
type Usuario={id:string;nome:string;email:string;papel:Papel;condominioId:string|null;unidadeId:string|null};
type Perfil={usuario:Usuario;permissoes:Partial<Record<Resource,Acao[]>>};
type Cadastro={nome:string;email:string;senha:string;papel:'sindico'|'morador';condominioId:string;unidadeId:string};
const cadastroVazio:Cadastro={nome:'',email:'',senha:'',papel:'sindico',condominioId:'',unidadeId:''};
const dinheiro=new Set(['valorCentavos','salarioCentavos']);
function nomeDaPessoa(p:Papel){return {administrador:'Administrador',sindico:'Síndico',morador:'Morador'}[p]}
export default function Portal(){
 const [perfil,setPerfil]=useState<Perfil|null>(null);
 const [verificando,setVerificando]=useState(true);
 const [login,setLogin]=useState({email:'',senha:''});
 const [erro,setErro]=useState('');const [mensagem,setMensagem]=useState('');const [ocupado,setOcupado]=useState(false);
 const [pagina,setPagina]=useState<Resource|'inicio'|'usuarios'>('inicio');
 const [itens,setItens]=useState<Partial<Record<Resource,RowData[]>>>({});
 const [usuarios,setUsuarios]=useState<Usuario[]>([]);
 const [editando,setEditando]=useState<RowData|null>(null);
 const [form,setForm]=useState<Record<string,string>>({});
 const [formAberto,setFormAberto]=useState(false);
 const [cadastro,setCadastro]=useState<Cadastro>(cadastroVazio);
 const permitido=(r:Resource,a:Acao)=>perfil?.permissoes[r]?.includes(a)??false;
 const carregar=useCallback(async(p:Perfil)=>{
  const lista=(resources.filter(r=>p.permissoes[r]?.includes('ler')));
  const pares=await Promise.all(lista.map(async r=>[r,(await api.get(`/api/portal/${r}`)).data.itens] as const));
  setItens(Object.fromEntries(pares));
  if(p.usuario.papel==='administrador')setUsuarios((await api.get('/api/portal/usuarios')).data.itens);
 },[]);
 useEffect(()=>{
  let vivo=true;
  api.get('/api/portal/me').then(async({data})=>{if(vivo){setPerfil(data);await carregar(data);}})
   .catch(()=>{}).finally(()=>{if(vivo)setVerificando(false)});
  return()=>{vivo=false};
 },[carregar]);
 const atualizar=async()=>{if(!perfil)return;setOcupado(true);setErro('');try{await carregar(perfil)}catch(e){setErro(apiError(e))}finally{setOcupado(false)}};
 const entrar=async(e:FormEvent)=>{
  e.preventDefault();setErro('');setOcupado(true);
  try{
   const resposta=await authClient.signIn.email({email:login.email.trim(),password:login.senha});
   if(resposta.error)throw new Error(resposta.error.message||'Credenciais inválidas.');
   const data=(await api.get('/api/portal/me')).data as Perfil;
   setPerfil(data);await carregar(data);setLogin({...login,senha:''});
  }catch(e){setErro(apiError(e))}finally{setOcupado(false);setVerificando(false)}
 };
 const sair=async()=>{await authClient.signOut();setPerfil(null);setItens({});setPagina('inicio');setUsuarios([])};
 const abrir=(r:Resource,row?:RowData)=>{
  if(!perfil)return;
  setErro('');setEditando(row||null);setFormAberto(true);
  setForm(Object.fromEntries(configs[r].fields.map(c=>{
   const val=row?.[c.key]??(c.key==='condominioId'?perfil.usuario.condominioId:c.key==='unidadeId'?perfil.usuario.unidadeId:null);
   return [c.key,val===null||val===undefined?(c.type==='boolean'?'false':''):dinheiro.has(c.key)?String(Number(val)/100):String(val)];
  })));
 };
 const salvar=async(e:FormEvent)=>{
  e.preventDefault();if(!perfil||pagina==='inicio'||pagina==='usuarios')return;
  setOcupado(true);setErro('');
  try{
   const corpo:RowData={};
   for(const campo of configs[pagina].fields){
    let valor=form[campo.key]??'';
    if(campo.key==='condominioId'&&perfil.usuario.papel!=='administrador')valor=perfil.usuario.condominioId||'';
    if(campo.key==='unidadeId'&&perfil.usuario.papel==='morador')valor=perfil.usuario.unidadeId||'';
    if(campo.required&&!valor.trim()&&campo.type!=='boolean')throw new Error(`Preencha ${campo.label}.`);
    corpo[campo.key]=campo.type==='boolean'?valor==='true':dinheiro.has(campo.key)?Math.round(Number(valor.replace(',','.'))*100):valor.trim()||null;
    if(dinheiro.has(campo.key)&&!Number.isFinite(corpo[campo.key]))throw new Error(`Valor inválido: ${campo.label}.`);
   }
   if(editando)await api.put(`/api/portal/${pagina}/${editando.id}`,corpo);
   else await api.post(`/api/portal/${pagina}`,corpo);
   setFormAberto(false);setMensagem('Registro salvo com sucesso.');await carregar(perfil);
  }catch(e){setErro(apiError(e))}finally{setOcupado(false)}
 };
 const excluir=async(r:Resource,row:RowData)=>{
  if(!confirm('Excluir este registro? A operação não pode ser desfeita.'))return;
  setOcupado(true);setErro('');try{await api.delete(`/api/portal/${r}/${row.id}`);setMensagem('Registro excluído.');await atualizar()}catch(e){setErro(apiError(e))}finally{setOcupado(false)}
 };
 const cancelar=async(r:'reservas'|'visitantes',row:RowData)=>{
  if(!confirm('Confirma o cancelamento?'))return;
  try{await api.patch(`/api/portal/${r}/${row.id}`,{status:r==='reservas'?'cancelada':'cancelado'});setMensagem('Cancelamento registrado.');await atualizar()}catch(e){setErro(apiError(e))}
 };
 const criarUsuario=async(e:FormEvent)=>{
  e.preventDefault();setErro('');setOcupado(true);
  try{
   await api.post('/api/portal/usuarios',{
    nome:cadastro.nome,email:cadastro.email,senha:cadastro.senha,papel:cadastro.papel,
    ...(cadastro.papel==='sindico'?{condominioId:cadastro.condominioId}:{unidadeId:cadastro.unidadeId}),
   });
   setCadastro(cadastroVazio);setMensagem('Novo acesso criado com sucesso.');if(perfil)await carregar(perfil);
  }catch(e){setErro(apiError(e))}finally{setOcupado(false)}
 };
 const nomeRelacao=(r:Resource,id:string)=>{
  const row=(itens[r]||[]).find(x=>x.id===id);return row?labelFor(r,row):id.slice(0,8);
 };
 const formatar=(r:Resource,campo:string,val:any)=>{
  if(val===null||val===undefined||val==='')return '—';
  if(dinheiro.has(campo))return money(Number(val));
  if(typeof val==='boolean')return val?'Sim':'Não';
  const field=configs[r].fields.find(f=>f.key===campo);
  if(field?.type==='relation'&&field.ref)return nomeRelacao(field.ref,String(val));
  return field?.options?.find(o=>o.value===val)?.label||String(val);
 };
 const campoForm=(f:Field)=>{
  const valor=form[f.key]??'';
  const restrito=(f.key==='condominioId'&&perfil?.usuario.papel!=='administrador')||(f.key==='unidadeId'&&perfil?.usuario.papel==='morador');
  if(restrito)return null;
  let escolhas=f.type==='relation'&&f.ref?(itens[f.ref]||[]).map(x=>({value:x.id,label:labelFor(f.ref!,x)})):
    f.key==='condominioId'?(itens.condominios||[]).map(x=>({value:x.id,label:x.nome})):(f.options||[]);
  return <label key={f.key} className={styles.campo}><span>{f.label}{f.required?' *':''}</span>
   {f.type==='textarea'?<textarea rows={3} value={valor} onChange={e=>setForm({...form,[f.key]:e.target.value})} required={f.required}/>:
    ['relation','select','boolean'].includes(f.type||'')||f.key==='condominioId'?
     <select required={f.required} value={valor} onChange={e=>setForm({...form,[f.key]:e.target.value})}><option value="">Selecione</option>{(f.type==='boolean'?[{value:'true',label:'Sim'},{value:'false',label:'Não'}]:escolhas).map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select>:
     <input required={f.required} type={f.type==='money'?'number':f.type||'text'} step={f.type==='money'?'0.01':undefined} min={f.type==='money'?0:undefined} value={valor} onChange={e=>setForm({...form,[f.key]:e.target.value})}/>}
  </label>;
 };
 if(verificando)return <main className={styles.center}>Carregando portal...</main>;
 if(!perfil)return <main className={styles.login}><section className={styles.loginBox}>
  <div className={styles.logo}><Building2/> VivaCondo <span>Portal de acesso</span></div>
  <h1>Bem-vinda ao condomínio</h1><p>Entre com a conta fornecida pelo administrador.</p>
  <form onSubmit={entrar} className={styles.stack}><label>E-mail<input type="email" required value={login.email} onChange={e=>setLogin({...login,email:e.target.value})}/></label>
  <label>Senha<input type="password" required value={login.senha} onChange={e=>setLogin({...login,senha:e.target.value})}/></label>
  {erro&&<p className={styles.error}>{erro}</p>}<button disabled={ocupado}>Entrar no portal</button></form>
  <a href="/">Acessar o painel administrativo original</a>
 </section></main>;
 return <div className={styles.shell}>
  <aside className={styles.sidebar}><div className={styles.logo}><Building2/> VivaCondo <span>Portal</span></div>
   <div className={styles.identity}><strong>{perfil.usuario.nome}</strong><small>{nomeDaPessoa(perfil.usuario.papel)}</small></div>
   <nav><button className={pagina==='inicio'?styles.selected:''} onClick={()=>setPagina('inicio')}>Visão geral</button>
   {perfil.usuario.papel==='administrador'&&<button className={pagina==='usuarios'?styles.selected:''} onClick={()=>setPagina('usuarios')}><Users size={16}/> Gerenciar acessos</button>}
   {resources.filter(r=>permitido(r,'ler')).map(r=><button className={pagina===r?styles.selected:''} onClick={()=>{setPagina(r);setFormAberto(false)}} key={r}>{configs[r].title}</button>)}
   </nav><button className={styles.exit} onClick={sair}><LogOut size={16}/> Sair</button>
  </aside>
  <main className={styles.main}><header className={styles.header}><div><span>VivaCondo / {nomeDaPessoa(perfil.usuario.papel)}</span><h1>{pagina==='inicio'?'Meu painel':pagina==='usuarios'?'Gerenciar acessos':configs[pagina].title}</h1></div><button className={styles.outline} onClick={atualizar} disabled={ocupado}><RefreshCw size={16}/> Atualizar</button></header>
   {erro&&<div className={styles.error} role="alert">{erro}<button onClick={()=>setErro('')} aria-label="Fechar erro"><X size={16}/></button></div>}
   {mensagem&&<div className={styles.ok}>{mensagem}<button onClick={()=>setMensagem('')} aria-label="Fechar mensagem"><X size={16}/></button></div>}
   {pagina==='inicio'&&<><div className={styles.hero}><ShieldCheck size={27}/><div><h2>Olá, {perfil.usuario.nome.split(' ')[0]}!</h2><p>Seu perfil tem acesso apenas aos dados permitidos para seu condomínio ou unidade.</p></div></div><div className={styles.cards}>{resources.filter(r=>permitido(r,'ler')).map(r=><button onClick={()=>setPagina(r)} key={r} className={styles.card}><strong>{(itens[r]||[]).length}</strong><span>{configs[r].title}</span></button>)}</div></>}
   {pagina==='usuarios'&&perfil.usuario.papel==='administrador'&&<><section className={styles.surface}><h2>Criar acesso para síndico ou morador</h2><form className={styles.gridform} onSubmit={criarUsuario}>
     <label>Nome completo<input required minLength={2} value={cadastro.nome} onChange={e=>setCadastro({...cadastro,nome:e.target.value})}/></label>
     <label>E-mail<input required type="email" value={cadastro.email} onChange={e=>setCadastro({...cadastro,email:e.target.value})}/></label>
     <label>Senha inicial (mínimo 8 caracteres)<input required type="password" minLength={8} value={cadastro.senha} onChange={e=>setCadastro({...cadastro,senha:e.target.value})}/></label>
     <label>Perfil<select value={cadastro.papel} onChange={e=>setCadastro({...cadastro,papel:e.target.value as Cadastro['papel']})}><option value="sindico">Síndico</option><option value="morador">Morador</option></select></label>
     {cadastro.papel==='sindico'?<label>Condomínio<select required value={cadastro.condominioId} onChange={e=>setCadastro({...cadastro,condominioId:e.target.value})}><option value="">Selecione</option>{(itens.condominios||[]).map(x=><option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
     :<label>Unidade<select required value={cadastro.unidadeId} onChange={e=>setCadastro({...cadastro,unidadeId:e.target.value})}><option value="">Selecione</option>{(itens.unidades||[]).map(x=><option key={x.id} value={x.id}>{labelFor('unidades',x)}</option>)}</select></label>}
     <div className={styles.formActions}><button disabled={ocupado} type="submit"><Plus size={16}/> Criar conta</button></div>
    </form></section><section className={styles.surface}><h2>Contas cadastradas ({usuarios.length})</h2><div className={styles.tableWrap}><table><thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Vínculo</th></tr></thead><tbody>{usuarios.map(u=><tr key={u.id}><td>{u.nome}</td><td>{u.email}</td><td>{nomeDaPessoa(u.papel)}</td><td>{u.unidadeId?nomeRelacao('unidades',u.unidadeId):u.condominioId?nomeRelacao('condominios',u.condominioId):'Geral'}</td></tr>)}</tbody></table></div></section></>}
   {pagina!=='inicio'&&pagina!=='usuarios'&&<section className={styles.surface}>
    <div className={styles.sectionHead}><p>{configs[pagina].subtitle} · {(itens[pagina]||[]).length} registro(s)</p>{permitido(pagina,'criar')&&<button onClick={()=>abrir(pagina)}><Plus size={16}/> Novo registro</button>}</div>
    <div className={styles.tableWrap}><table><thead><tr>{configs[pagina].columns.map(c=><th key={c}>{configs[pagina].fields.find(f=>f.key===c)?.label||c}</th>)}<th>Ações</th></tr></thead><tbody>
    {(itens[pagina]||[]).map(row=><tr key={row.id}>{configs[pagina].columns.map(c=><td key={c}>{formatar(pagina,c,row[c])}</td>)}<td><div className={styles.actions}>
      {permitido(pagina,'editar')&&perfil.usuario.papel!=='morador'&&<button title="Editar" onClick={()=>abrir(pagina,row)}><Pencil size={16}/></button>}
      {perfil.usuario.papel==='morador'&&(pagina==='reservas'||pagina==='visitantes')&&row.status!=='cancelada'&&row.status!=='cancelado'&&<button title="Cancelar" onClick={()=>cancelar(pagina,row)}>Cancelar</button>}
      {permitido(pagina,'excluir')&&<button title="Excluir" onClick={()=>excluir(pagina,row)}><Trash2 size={16}/></button>}
    </div></td></tr>)}
    </tbody></table>{!(itens[pagina]||[]).length&&<p className={styles.empty}>Não há registros disponíveis.</p>}</div>
   </section>}
   <footer><ShieldCheck size={15}/> Acesso controlado pela API do VivaCondo. Os dados são filtrados pelo perfil.</footer>
  </main>
  {formAberto&&pagina!=='inicio'&&pagina!=='usuarios'&&<div className={styles.backdrop} onMouseDown={e=>{if(e.currentTarget===e.target)setFormAberto(false)}}><section className={styles.modal} role="dialog" aria-modal="true"><div className={styles.modalTitle}><div><span>REGISTRO</span><h2>{editando?'Editar':'Cadastrar'} {configs[pagina].singular}</h2></div><button onClick={()=>setFormAberto(false)} aria-label="Fechar"><X/></button></div><form onSubmit={salvar}><div className={styles.gridform}>{configs[pagina].fields.map(campoForm)}</div><div className={styles.formActions}><button type="button" className={styles.outline} onClick={()=>setFormAberto(false)}>Cancelar</button><button type="submit" disabled={ocupado}>Salvar</button></div></form></section></div>}
 </div>;
}
