"use client";
import {useCallback,useEffect,useMemo,useState,type FormEvent} from 'react';
import {
  Building2, LayoutDashboard, House, Users, BriefcaseBusiness, Clock3, ReceiptText,
  WalletCards, Trees, CalendarDays, Contact, Megaphone, ClipboardList, Plus,
  Search, Bell, LogOut, ChevronRight, Pencil, Trash2, X, Check, Menu,
  ShieldCheck, ArrowUpRight, TrendingUp, CalendarCheck, RefreshCw, Landmark,
  AlertCircle, CheckCircle2, Eye, LockKeyhole, Activity, FileText
} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';
import { api,authClient,apiError } from '@/lib/api';
import {configs,resources,sections,labelFor,money,type Resource,type RowData,type View,type Field} from '@/lib/config';

const icons:Record<string,LucideIcon>={building:Building2,house:House,users:Users,briefcase:BriefcaseBusiness,
  clock:Clock3,receipt:ReceiptText,wallet:WalletCards,trees:Trees,calendar:CalendarDays,
  id:Contact,megaphone:Megaphone,clipboard:ClipboardList};
type Dataset=Record<Resource,RowData[]>;
const blank = (): Dataset => {
  const data = {} as Dataset;

  for (const resource of resources) {
    data[resource] = [];
  }

  return data;
};
type Modal={resource:Resource;record?:RowData};
const moneyKeys=['valorCentavos','salarioCentavos'];
function displayValue(resource:Resource,key:string,value:any,all:Dataset){
 if(value===null || value===undefined || value==='')return '—';
 if(moneyKeys.includes(key)) return money(Number(value));
 if(typeof value==='boolean')return value?'Sim':'Não';
 const field=configs[resource].fields.find(f=>f.key===key);
 if(field?.type==='relation' && field.ref){const target=all[field.ref].find(row=>row.id===value);return target?labelFor(field.ref,target):'Referência não encontrada';}
 if(field?.options)return field.options.find(opt=>opt.value===value)?.label||String(value);
 if(key==='criadoEm')return String(value).replace('T',' ').slice(0,16);
 return String(value);
}
function Status({value}:{value:unknown}){
 const s=String(value).toLowerCase();
 const good=['paga','quitada','confirmada','autorizado','resolvida','true'].includes(s);
 const warn=['pendente','aberta','false'].includes(s);
 return <span className={'status '+(good?'status-good':warn?'status-warn':'status-neutral')}>
  <span className="status-dot"/>{s==='true'?'Sim':s==='false'?'Não':s.replaceAll('_',' ')}
 </span>;
}
export default function Home(){
 const [user,setUser]=useState<{id:string;name:string;email:string}|null>(null);
 const [checking,setChecking]=useState(true);
 const [email,setEmail]=useState('');const [password,setPassword]=useState('');
 const [loginLoading,setLoginLoading]=useState(false);const [loginError,setLoginError]=useState('');
 const [data,setData]=useState<Dataset>(blank);
 const [view,setView]=useState<View>('inicio');const [search,setSearch]=useState('');
 const [loading,setLoading]=useState(false);const [error,setError]=useState('');
 const [modal,setModal]=useState<Modal|null>(null);const [form,setForm]=useState<Record<string,string>>({});
 const [saving,setSaving]=useState(false);const [formError,setFormError]=useState('');
 const [sidebar,setSidebar]=useState(false);const [toast,setToast]=useState('');
 const loadAll=useCallback(async()=>{
  setLoading(true);setError('');
  try {
   const res=await Promise.all(resources.map(r=>api.get(`/api/${r}`)));
   const next=blank();resources.forEach((key,i)=>next[key]=res[i].data.itens || []);
   setData(next);
  } catch(e){setError('Não foi possível carregar os dados. Confira o terminal da API. '+apiError(e));}
  finally{setLoading(false);}
 },[]);
 useEffect(()=>{
  let alive=true;
  authClient.getSession().then(async(result)=>{
   if(!alive)return;
   if(result.data?.user){
    try {await api.get('/api/me');if(alive)setUser({id:result.data.user.id,name:result.data.user.name,email:result.data.user.email});}
    catch{if(alive)setLoginError('Esta conta não possui permissão de administrador.');}
   }
  }).catch(()=>{}).finally(()=>{if(alive)setChecking(false)});
  return()=>{alive=false};
 },[]);
 useEffect(()=>{if(user)void loadAll()},[user,loadAll]);
 const activeView=view==='inicio'?null:configs[view];
 const rows=view==='inicio'?[]:data[view];
 const visibleRows=useMemo(()=>rows.filter(row=>JSON.stringify(row).toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))),[rows,search]);
 const expenses=data.despesas.reduce((acc,row)=>acc+Number(row.valorCentavos||0),0);
 const pending=data.cobrancas.filter(x=>x.status==='pendente').reduce((acc,row)=>acc+Number(row.valorCentavos||0),0);
 const activeStaff=data.funcionarios.filter(x=>x.ativo).length;
 const reservasFuturas=data.reservas.filter(x=>x.status==='confirmada' && x.data>=new Date().toISOString().slice(0,10)).sort((a,b)=>`${a.data}${a.inicio}`.localeCompare(`${b.data}${b.inicio}`)).slice(0,4);
 const groupedExpenses=Object.entries(data.despesas.reduce<Record<string,number>>((acc,row)=>{
  acc[row.categoria]=(acc[row.categoria]||0)+Number(row.valorCentavos||0);return acc;
 },{})).sort((a,b)=>b[1]-a[1]).slice(0,5);
 const openModal=(resource:Resource,record?:RowData)=>{
  setModal({resource,record});setFormError('');
  setForm(Object.fromEntries(configs[resource].fields.map(field=>{
   const raw=record?.[field.key];
   const value=moneyKeys.includes(field.key)&&raw!==undefined?String(Number(raw)/100)
    :raw===undefined||raw===null?field.type==='boolean'?'false':field.options?.[0]?.value||'':String(raw);
   return [field.key,value];
  })));
 };
 const closeModal=()=>{if(!saving){setModal(null);setFormError('')}};
 const submitLogin=async(e:FormEvent)=>{
  e.preventDefault();setLoginError('');setLoginLoading(true);
  try {
   const response=await authClient.signIn.email({email:email.trim(),password});
   if(response.error)throw new Error(response.error.message||'E-mail ou senha inválidos');
   const check=await api.get('/api/me');
   setUser({id:check.data.usuario.id,name:check.data.usuario.nome,email:check.data.usuario.email});
   setPassword('');
  }catch(e){setLoginError(apiError(e));}
  finally{setLoginLoading(false)};
 };
 const signOut=async()=>{await authClient.signOut();setUser(null);setData(blank());setView('inicio')};
 const changeView=(next:View)=>{setView(next);setSearch('');setSidebar(false)};
 const save=async(e:FormEvent)=>{
  e.preventDefault();if(!modal)return;setSaving(true);setFormError('');
  const {resource,record}=modal;
  try {
   const body:RowData={};
   for(const field of configs[resource].fields){
    const raw=form[field.key]||'';
    if(field.required && !raw.trim() && field.type!=='boolean')throw new Error(`Preencha: ${field.label}`);
    if(moneyKeys.includes(field.key)){
     const num=Number(raw.replace(',','.'));
     if(!Number.isFinite(num)||num<0)throw new Error(`Valor inválido em ${field.label}`);
     body[field.key]=Math.round(num*100);
    }else if(field.type==='boolean'){body[field.key]=raw==='true';}
    else body[field.key]=raw.trim()===''?null:raw.trim();
   }
   if(record)await api.put(`/api/${resource}/${record.id}`,body);
   else await api.post(`/api/${resource}`,body);
   setModal(null);setToast(record?'Registro atualizado com sucesso.':'Cadastro realizado com sucesso.');
   await loadAll();
  }catch(e){setFormError(apiError(e));}
  finally{setSaving(false)};
 };
 const remove=async(resource:Resource,record:RowData)=>{
  if(!window.confirm(`Excluir este registro de ${configs[resource].singular}? Esta ação não poderá ser desfeita.`))return;
  try{await api.delete(`/api/${resource}/${record.id}`);setToast('Registro excluído.');await loadAll();}
  catch(e){setError(apiError(e))}
 };
 if(checking)return <div className="loading-screen"><div className="spinner"/>Verificando sua sessão...</div>;
 if(!user)return <main className="auth-layout">
  <div className="auth-left">
   <div className="brand auth-brand"><span className="brand-mark"><Building2 size={23}/></span><span>viva<span className="brand-light">condo</span><small>GESTÃO INTELIGENTE</small></span></div>
   <div className="auth-pitch"><span className="eyebrow light"><span className="live-dot"/> ADMINISTRAÇÃO CONDOMINIAL</span>
    <h1>Organização que<br/>faz o condomínio<br/><em>acontecer.</em></h1>
    <p>Unidades, pessoas, finanças e espaços conectados em uma experiência simples e moderna.</p>
    <div className="auth-highlights"><span><ShieldCheck size={17}/> Acesso protegido</span><span><Activity size={17}/> Dados em tempo real</span></div>
   </div><div className="auth-bottom">VivaCondo • Projeto acadêmico de Análise e Desenvolvimento de Sistemas (ADS).</div>
   <div className="hero-glow"/><div className="hero-orbit one"/><div className="hero-orbit two"/>
  </div>
  <div className="auth-right"><form onSubmit={submitLogin} className="login-panel">
    <span className="login-icon"><LockKeyhole size={23}/></span><span className="eyebrow">BEM-VINDA DE VOLTA</span>
    <h2>Entrar no painel</h2><p>Use o e-mail e a senha de administrador criados no terminal da API.</p>
    <label>E-mail<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="seuemail@exemplo.com" autoComplete="username"/></label>
    <label>Senha<input required type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Digite sua senha" autoComplete="current-password"/></label>
    {loginError&&<div className="form-alert"><AlertCircle size={16}/>{loginError}</div>}
    <button className="primary-btn login-submit" disabled={loginLoading}>{loginLoading?'Entrando...':'Acessar painel'}<ArrowUpRight size={17}/></button>
    <div className="login-help"><ShieldCheck size={16}/> Cadastro público bloqueado por segurança.</div>
  </form></div>
 </main>;
 return <div className="app-shell">
  {sidebar&&<button className="mobile-overlay" aria-label="Fechar menu" onClick={()=>setSidebar(false)}/>}
  <aside className={'sidebar '+(sidebar?'sidebar-open':'')}>
   <div className="brand"><span className="brand-mark"><Building2 size={22}/></span><span>viva<span className="brand-light">condo</span><small>GESTÃO INTELIGENTE</small></span></div>
   <div className="side-scroll"><div className="side-group"><span className="side-label">VISÃO GERAL</span><button className={'side-link '+(view==='inicio'?'active':'')} onClick={()=>changeView('inicio')}><LayoutDashboard size={18}/> Painel geral <ChevronRight size={15} className="side-chevron"/></button></div>
   {sections.map(section=><div className="side-group" key={section.title}><span className="side-label">{section.title}</span>
    {section.items.map(r=>{const Icon=icons[configs[r].icon];return <button key={r} onClick={()=>changeView(r)} className={'side-link '+(view===r?'active':'')}><Icon size={18}/>{configs[r].title}<ChevronRight size={15} className="side-chevron"/></button>})}
   </div>)}</div>
   <div className="sidebar-footer"><div className="avatar">{user.name.slice(0,2).toUpperCase()}</div><div className="admin-label"><strong>{user.name}</strong><small>Administrador</small></div><button className="icon-btn signout" title="Sair" onClick={signOut}><LogOut size={18}/></button></div>
  </aside>
  <div className="main-area"><header className="topbar">
   <div className="top-start"><button className="icon-btn mobile-menu" onClick={()=>setSidebar(true)} aria-label="Abrir menu"><Menu size={21}/></button><span className="breadcrumb">VivaCondo <ChevronRight size={14}/> <strong>{view==='inicio'?'Painel geral':configs[view].title}</strong></span></div>
   <div className="top-right"><span className="top-date">{new Date().toLocaleDateString('pt-BR',{day:'2-digit',month:'long',year:'numeric'})}</span><span className="header-avatar">{user.name.slice(0,1).toUpperCase()}</span></div>
  </header>
  <main className="content">
   {error&&<div className="error-bar"><AlertCircle size={18}/>{error}<button onClick={()=>setError('')} aria-label="Fechar"><X size={16}/></button></div>}
   {toast&&<div className="success-bar"><CheckCircle2 size={18}/>{toast}<button onClick={()=>setToast('')} aria-label="Fechar"><X size={16}/></button></div>}
   {view==='inicio'?<>
    <div className="page-heading"><div><span className="eyebrow">VISÃO GERAL</span><h1>Bom te ver por aqui<span className="accent-dot">.</span></h1><p>Informações reais dos registros cadastrados no sistema.</p></div><button onClick={()=>void loadAll()} className="outline-btn"><RefreshCw size={16} className={loading?'spin':''}/> Atualizar dados</button></div>
    {data.condominios.length===0&&<div className="start-banner"><div className="start-icon"><Building2 size={28}/></div><div><strong>Seu espaço de trabalho está pronto.</strong><p>Comece cadastrando seu primeiro condomínio. Nada foi preenchido com informações fictícias.</p></div><button onClick={()=>openModal('condominios')} className="primary-btn">Cadastrar condomínio <Plus size={17}/></button></div>}
    <div className="stats-grid">
     <Stat icon={Building2} label="Condomínios" value={String(data.condominios.length)} note="Empreendimentos" tint="teal"/>
     <Stat icon={House} label="Unidades" value={String(data.unidades.length)} note={`${data.moradores.length} moradores cadastrados`} tint="violet"/>
     <Stat icon={WalletCards} label="Cotas pendentes" value={money(pending)} note={`${data.cobrancas.filter(x=>x.status==='pendente').length} cobranças em aberto`} tint="peach"/>
     <Stat icon={BriefcaseBusiness} label="Funcionários ativos" value={String(activeStaff)} note="Equipe em atividade" tint="blue"/>
    </div>
    <div className="dashboard-grid">
     <section className="surface finance-panel"><div className="surface-heading"><div><span className="eyebrow">PANORAMA FINANCEIRO</span><h3>Despesas registradas</h3><p>Soma de todos os lançamentos cadastrados</p></div><div className="mini-icon"><Landmark size={20}/></div></div>
      <div className="big-money">{money(expenses)}</div>
      {groupedExpenses.length?<div className="expense-bars">{groupedExpenses.map(([category,value])=><div className="expense-row" key={category}><div className="expense-label"><span>{({agua:'Água',energia:'Energia',salarios:'Salários',limpeza:'Limpeza',manutencao:'Manutenção',seguranca:'Segurança',outros:'Outros'} as Record<string,string>)[category]||category}</span><strong>{money(value)}</strong></div><div className="progress"><div style={{width:`${expenses?value/expenses*100:0}%`}}/></div></div>)}</div>:<div className="empty-graph"><ReceiptText size={25}/><p>Nenhuma despesa lançada.</p><button onClick={()=>changeView('despesas')}>Ver despesas <ArrowUpRight size={14}/></button></div>}
     </section>
     <section className="surface activity-panel"><div className="surface-heading"><div><span className="eyebrow">AGENDA</span><h3>Próximas reservas</h3><p>Reservas confirmadas a partir de hoje</p></div><div className="mini-icon"><CalendarCheck size={20}/></div></div>
      {reservasFuturas.length?<div className="activity-list">{reservasFuturas.map((r)=><div className="activity-item" key={r.id}><div className="activity-day">{String(r.data).slice(8,10)}<small>{String(r.data).slice(5,7)}</small></div><div><strong>{displayValue('reservas','espacoId',r.espacoId,data)}</strong><p>{displayValue('reservas','unidadeId',r.unidadeId,data)} · {r.inicio}–{r.fim}</p></div><span className="activity-dot"/></div>)}</div>:<div className="empty-graph"><CalendarDays size={25}/><p>Não há reservas futuras.</p><button onClick={()=>changeView('reservas')}>Abrir agenda <ArrowUpRight size={14}/></button></div>}
     </section>
    </div>
    <div className="bottom-grid"><section className="surface quick-access"><div className="surface-heading"><div><span className="eyebrow">ACESSO RÁPIDO</span><h3>Atalhos para a gestão</h3></div></div><div className="quick-grid">{(['unidades','funcionarios','cobrancas','comunicados'] as Resource[]).map(r=>{const Icon=icons[configs[r].icon];return <button key={r} onClick={()=>changeView(r)}><span><Icon size={20}/></span>{configs[r].title}<ArrowUpRight size={15}/></button>})}</div></section><section className="surface notice-panel"><div className="surface-heading"><div><span className="eyebrow">COMUNICAÇÃO</span><h3>Últimos comunicados</h3></div></div>{data.comunicados.length?data.comunicados.slice(0,2).map(c=><div className="notice" key={c.id}><strong>{c.titulo}</strong><p>{c.mensagem}</p></div>):<p className="subtle">Nenhum comunicado publicado.</p>}<button className="text-link" onClick={()=>changeView('comunicados')}>Gerenciar comunicados <ArrowUpRight size={15}/></button></section></div>
   </>:<>
    <div className="page-heading"><div><span className="eyebrow">ADMINISTRAÇÃO / CADASTROS</span><h1>{activeView!.title}<span className="accent-dot">.</span></h1><p>{activeView!.subtitle}</p></div><button onClick={()=>openModal(view)} className="primary-btn"><Plus size={18}/> Novo {activeView!.singular}</button></div>
    <div className="table-panel surface"><div className="table-controls"><div className="records-count"><span className="table-count">{rows.length}</span><div><strong>Registros cadastrados</strong><small>Os dados são salvos no banco SQLite.</small></div></div><div className="searchbox"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Pesquisar registros..." aria-label="Pesquisar registros"/></div></div>
     {visibleRows.length?<div className="table-overflow"><table><thead><tr>{activeView!.columns.map(key=><th key={key}>{activeView!.fields.find(f=>f.key===key)?.label||'Criado em'}</th>)}<th>AÇÕES</th></tr></thead><tbody>{visibleRows.map(record=><tr key={record.id}>{activeView!.columns.map(key=><td key={key}>{['status','situacao','ativo','quitada','reservavel'].includes(key)?<Status value={record[key]}/>:<span title={String(record[key]||'')}>{displayValue(view,key,record[key],data)}</span>}</td>)}<td><div className="actions"><button className="action-btn" title="Editar" aria-label="Editar" onClick={()=>openModal(view,record)}><Pencil size={16}/></button><button className="action-btn danger" title="Excluir" aria-label="Excluir" onClick={()=>void remove(view,record)}><Trash2 size={16}/></button></div></td></tr>)}</tbody></table></div>:<div className="empty-table"><div className="empty-table-icon"><FileText size={31}/></div><h3>{search?'Nada encontrado na pesquisa':'Ainda não há registros'}</h3><p>{search?'Tente outro termo de busca.':'Cadastre o primeiro registro para começar.'}</p>{!search&&<button className="outline-btn" onClick={()=>openModal(view)}><Plus size={16}/> Adicionar registro</button>}</div>}
    </div>
   </>}
   <footer className="main-footer"><span><ShieldCheck size={15}/> Dados protegidos por autenticação de administrador</span><span>VivaCondo · Versão acadêmica local</span></footer>
  </main></div>
  {modal&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)closeModal()}}><div className="modal-panel" role="dialog" aria-modal="true" aria-label={'Formulário '+configs[modal.resource].singular}><div className="modal-head"><div><span className="eyebrow">{modal.record?'EDITAR REGISTRO':'NOVO CADASTRO'}</span><h2>{modal.record?'Editar':'Cadastrar'} {configs[modal.resource].singular}</h2><p>Preencha os campos abaixo com informações reais.</p></div><button className="icon-btn" onClick={closeModal} aria-label="Fechar"><X size={20}/></button></div>
   <form className="modal-form" onSubmit={save}>
    <div className="form-grid">{configs[modal.resource].fields.map(field=>{
     const value=form[field.key]??'';
     const options=field.type==='relation'&&field.ref?data[field.ref].map(r=>({value:r.id,label:labelFor(field.ref!,r)})):field.options||[];
     return <label key={field.key} className={'form-field '+(field.type==='textarea'?'wide':'')}><span>{field.label}{field.required&&<em> *</em>}</span>
      {field.type==='textarea'?<textarea rows={3} value={value} onChange={e=>setForm({...form,[field.key]:e.target.value})} required={field.required}/>:
       field.type==='select'||field.type==='relation'||field.type==='boolean'?<select required={field.required} value={value} onChange={e=>setForm({...form,[field.key]:e.target.value})}><option value="">Selecione...</option>{(field.type==='boolean'?[{value:'true',label:'Sim'},{value:'false',label:'Não'}]:options).map(o=><option value={o.value} key={o.value}>{o.label}</option>)}</select>:
       <input required={field.required} type={field.type==='money'?'number':field.type||'text'} step={field.type==='money'?'0.01':undefined} min={field.type==='money'?0:undefined} placeholder={field.type==='money'?'0,00':undefined} value={value} onChange={e=>setForm({...form,[field.key]:e.target.value})}/>}
      {field.type==='relation'&&options.length===0&&<small>Cadastre primeiro em “{configs[field.ref!].title}”.</small>}
     </label>
    })}</div>
    {formError&&<div className="form-alert"><AlertCircle size={17}/><span>{formError}</span></div>}
    <div className="modal-actions"><button type="button" className="outline-btn" onClick={closeModal}>Cancelar</button><button type="submit" disabled={saving} className="primary-btn"><Check size={17}/>{saving?'Salvando...':'Salvar registro'}</button></div>
   </form></div></div>}
 </div>;
}
function Stat({icon:Icon,label,value,note,tint}:{icon:LucideIcon;label:string;value:string;note:string;tint:string}){
 return <div className="stat-card"><span className={'stat-icon '+tint}><Icon size={22}/></span><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong><span className="stat-note"><TrendingUp size={14}/>{note}</span></div>;
}
