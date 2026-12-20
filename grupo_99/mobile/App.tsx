import React, {useEffect,useMemo,useState} from 'react';
import {SafeAreaView,ScrollView,StatusBar,View,Text,TextInput,Pressable,ActivityIndicator,StyleSheet,Alert} from 'react-native';
import * as SecureStore from 'expo-secure-store';

const BASE=process.env.EXPO_PUBLIC_API_URL||'http://10.0.2.2:4000';
const STORAGE_KEY='vivacondo_token';
type Resource='unidades'|'moradores'|'funcionarios'|'pontos'|'despesas'|'cobrancas'|'espacos'|'reservas'|'visitantes'|'comunicados'|'ocorrencias';
type Usuario={id:string;nome:string;email:string;papel:'administrador'|'sindico'|'morador';condominioId:string|null;unidadeId:string|null};
type Perfil={usuario:Usuario;permissoes:Partial<Record<Resource,string[]>>};
type Item=Record<string,any>;
const nomes:Record<Resource,string>={unidades:'Unidades',moradores:'Moradores',funcionarios:'Funcionários',pontos:'Pontos',despesas:'Despesas',cobrancas:'Cotas',espacos:'Áreas',reservas:'Reservas',visitantes:'Visitantes',comunicados:'Comunicados',ocorrencias:'Ocorrências'};
const list=Object.keys(nomes) as Resource[];
const money=(c:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(c/100);
const today=()=>new Date().toISOString().slice(0,10);
const resumir=(r:Resource,x:Item)=>{
 if(r==='unidades')return `Bloco ${x.bloco} • ${x.numero}`;
 if(r==='cobrancas')return `${x.competencia} • ${money(x.valorCentavos)} • ${x.status}`;
 if(r==='despesas')return `${x.descricao} • ${money(x.valorCentavos)}`;
 if(r==='reservas')return `${x.data} ${x.inicio}–${x.fim} • ${x.status}`;
 if(r==='visitantes')return `${x.nome} • ${x.data} • ${x.status}`;
 return x.nome||x.titulo||x.descricao||x.data||x.id;
};
export default function App(){
 const [token,setToken]=useState<string|null>(null);
 const [perfil,setPerfil]=useState<Perfil|null>(null);
 const [email,setEmail]=useState('');const [senha,setSenha]=useState('');
 const [view,setView]=useState<Resource|'inicio'>('inicio');
 const [data,setData]=useState<Partial<Record<Resource,Item[]>>>({});
 const [busy,setBusy]=useState(true);const [error,setError]=useState('');const [form,setForm]=useState<'reservas'|'visitantes'|'ocorrencias'|null>(null);
 const [nome,setNome]=useState('');const [descricao,setDescricao]=useState('');const [dataVisita,setDataVisita]=useState(today());
 const [inicio,setInicio]=useState('10:00');const [fim,setFim]=useState('12:00');
 const [unidadeId,setUnidadeId]=useState('');const [espacoId,setEspacoId]=useState('');
 const allowed=(r:Resource,acao:string)=>perfil?.permissoes[r]?.includes(acao)||false;
 const call=async(path:string,method='GET',body?:object,t?:string)=>{
  const res=await fetch(BASE+path,{method,headers:{'Content-Type':'application/json',...(t||token?{Authorization:`Bearer ${t||token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const json=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(json.erro||json.message||`Erro HTTP ${res.status}`);
  return json;
 };
 const carregar=async(t:string)=>{
  const p=(await call('/api/portal/me','GET',undefined,t)) as Perfil;
  const keys=list.filter(r=>p.permissoes[r]?.includes('ler'));
  const pairs=await Promise.all(keys.map(async r=>[r,(await call(`/api/portal/${r}`,'GET',undefined,t)).itens] as const));
  setPerfil(p);setData(Object.fromEntries(pairs));setUnidadeId(p.usuario.unidadeId||'');
 };
 useEffect(()=>{let ativo=true;(async()=>{
  try{const t=await SecureStore.getItemAsync(STORAGE_KEY);if(t&&ativo){setToken(t);await carregar(t)}}
  catch{if(ativo){setToken(null);setPerfil(null);await SecureStore.deleteItemAsync(STORAGE_KEY)}}
  finally{if(ativo)setBusy(false)}
 })();return()=>{ativo=false}},[]);
 const entrar=async()=>{
  setBusy(true);setError('');
  try{
   const resposta=await fetch(BASE+'/api/auth/sign-in/email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email.trim(),password:senha})});
   const json=await resposta.json().catch(()=>({}));
   if(!resposta.ok)throw new Error(json.message||json.erro||'E-mail ou senha inválidos.');
   const t=resposta.headers.get('set-auth-token');
   if(!t)throw new Error('A API não retornou o token. Verifique o plugin bearer e reinicie a API.');
   await carregar(t);await SecureStore.setItemAsync(STORAGE_KEY,t);setToken(t);setSenha('');
  }catch(e){setError(e instanceof Error?e.message:'Não foi possível entrar.')}finally{setBusy(false)}
 };
 const sair=async()=>{if(token)await call('/api/auth/sign-out','POST',{},token).catch(()=>{});await SecureStore.deleteItemAsync(STORAGE_KEY);setToken(null);setPerfil(null);setView('inicio');setData({})};
 const atualizar=async()=>{if(!token)return;setBusy(true);setError('');try{await carregar(token)}catch(e){setError(String(e))}finally{setBusy(false)}};
 const enviar=async()=>{
  if(!form||!perfil)return;
  let body:object;
  const unidade=perfil.usuario.papel==='morador'?perfil.usuario.unidadeId:unidadeId;
  if(!unidade){setError('Selecione uma unidade.');return;}
  if(form==='visitantes')body={unidadeId:unidade,nome:nome.trim(),data:dataVisita,observacao:descricao.trim()||null,status:'autorizado'};
  else if(form==='reservas')body={unidadeId:unidade,espacoId,data:dataVisita,inicio,fim,status:'confirmada'};
  else body={condominioId:perfil.usuario.condominioId,unidadeId:unidade,titulo:nome.trim(),descricao:descricao.trim(),status:'aberta'};
  setBusy(true);setError('');
  try{await call(`/api/portal/${form}`,'POST',body);setForm(null);setNome('');setDescricao('');await atualizar();Alert.alert('Pronto','Registro criado com sucesso!')}
  catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}
 };
 const cancelar=async(r:'reservas'|'visitantes',x:Item)=>{
  Alert.alert('Confirmar','Cancelar este registro?', [{text:'Voltar',style:'cancel'},{text:'Cancelar registro',onPress:async()=>{
   try{await call(`/api/portal/${r}/${x.id}`,'PATCH',{status:r==='reservas'?'cancelada':'cancelado'});await atualizar()}
   catch(e){setError(e instanceof Error?e.message:String(e))}
  }}]);
 };
 const renderList=useMemo(()=>view==='inicio'?[]:data[view]||[],[view,data]);
 if(busy&&!perfil)return <SafeAreaView style={s.center}><ActivityIndicator color="#108981" size="large"/><Text>Conectando ao VivaCondo...</Text></SafeAreaView>;
 if(!perfil)return <SafeAreaView style={s.login}><StatusBar barStyle="light-content"/><View style={s.loginCard}><Text style={s.logo}>VivaCondo</Text><Text style={s.title}>Seu condomínio na palma da mão</Text><Text style={s.label}>E-mail</Text><TextInput style={s.input} keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail}/><Text style={s.label}>Senha</Text><TextInput style={s.input} secureTextEntry value={senha} onChangeText={setSenha}/>{!!error&&<Text style={s.error}>{error}</Text>}<Pressable style={s.primary} onPress={entrar}><Text style={s.primaryText}>Entrar</Text></Pressable><Text style={s.hint}>Use a conta de síndico ou morador cadastrada pelo administrador.</Text></View></SafeAreaView>;
 return <SafeAreaView style={s.root}><StatusBar barStyle="dark-content"/><View style={s.top}><View><Text style={s.brand}>VivaCondo</Text><Text style={s.sub}>Olá, {perfil.usuario.nome} • {perfil.usuario.papel}</Text></View><Pressable onPress={sair}><Text style={s.exit}>Sair</Text></Pressable></View>
  <ScrollView horizontal style={s.tabs} contentContainerStyle={s.tabRow} showsHorizontalScrollIndicator={false}><Pressable onPress={()=>setView('inicio')} style={[s.tab,view==='inicio'&&s.active]}><Text style={s.tabText}>Início</Text></Pressable>{list.filter(r=>allowed(r,'ler')).map(r=><Pressable key={r} onPress={()=>{setView(r);setForm(null)}} style={[s.tab,view===r&&s.active]}><Text style={s.tabText}>{nomes[r]}</Text></Pressable>)}</ScrollView>
  <ScrollView style={s.body} contentContainerStyle={{paddingBottom:40}}><View style={s.titleRow}><Text style={s.section}>{view==='inicio'?'Meu painel':nomes[view]}</Text><Pressable onPress={atualizar}><Text style={s.link}>Atualizar</Text></Pressable></View>
   {!!error&&<Text style={s.error}>{error}</Text>}
   {busy&&<ActivityIndicator color="#108981"/>}
   {view==='inicio'?<><Text style={s.muted}>Acesso ao condomínio conforme seu perfil.</Text><View style={s.metrics}>{list.filter(r=>allowed(r,'ler')).map(r=><Pressable key={r} style={s.metric} onPress={()=>setView(r)}><Text style={s.metricNumber}>{(data[r]||[]).length}</Text><Text style={s.metricText}>{nomes[r]}</Text></Pressable>)}</View></>:
    <>{(['reservas','visitantes','ocorrencias'] as Resource[]).includes(view)&&allowed(view,'criar')&&<Pressable style={s.primary} onPress={()=>{setForm(view as typeof form);setNome('');setDescricao('');setDataVisita(today())}}><Text style={s.primaryText}>+ Novo registro</Text></Pressable>}
     {!renderList.length&&<Text style={s.muted}>Nenhum registro disponível.</Text>}
     {renderList.map(x=><View style={s.listItem} key={x.id}><Text style={s.itemTitle}>{resumir(view,x)}</Text>{view==='ocorrencias'&&<Text style={s.muted}>{x.status}</Text>}
      {((view==='reservas'&&x.status==='confirmada')||(view==='visitantes'&&x.status==='autorizado'))&&allowed(view,'editar')&&perfil.usuario.papel==='morador'&&<Pressable onPress={()=>cancelar(view as 'reservas'|'visitantes',x)}><Text style={s.link}>Cancelar</Text></Pressable>}</View>)}
    </>}
   {!!form&&<View style={s.form}><Text style={s.section}>Novo {nomes[form]}</Text>
     {perfil.usuario.papel!=='morador'&&<><Text style={s.label}>Unidade</Text>{(data.unidades||[]).map(u=><Pressable key={u.id} onPress={()=>setUnidadeId(u.id)} style={[s.choice,unidadeId===u.id&&s.chosen]}><Text>{resumir('unidades',u)}</Text></Pressable>)}</>}
     {form==='reservas'?<><Text style={s.label}>Área reservável</Text>{(data.espacos||[]).filter(x=>x.reservavel).map(e=><Pressable key={e.id} onPress={()=>setEspacoId(e.id)} style={[s.choice,espacoId===e.id&&s.chosen]}><Text>{e.nome}</Text></Pressable>)}<Text style={s.label}>Data (AAAA-MM-DD)</Text><TextInput style={s.input} value={dataVisita} onChangeText={setDataVisita}/><Text style={s.label}>Início (HH:MM)</Text><TextInput style={s.input} value={inicio} onChangeText={setInicio}/><Text style={s.label}>Fim (HH:MM)</Text><TextInput style={s.input} value={fim} onChangeText={setFim}/></>:
      <>{form==='visitantes'&&<><Text style={s.label}>Data (AAAA-MM-DD)</Text><TextInput style={s.input} value={dataVisita} onChangeText={setDataVisita}/></>}
      <Text style={s.label}>{form==='visitantes'?'Nome do visitante':'Título da ocorrência'}</Text><TextInput style={s.input} value={nome} onChangeText={setNome}/><Text style={s.label}>{form==='visitantes'?'Observação (opcional)':'Descrição'}</Text><TextInput style={[s.input,{height:75}]} multiline value={descricao} onChangeText={setDescricao}/></>}
     <Pressable style={s.primary} onPress={enviar}><Text style={s.primaryText}>Salvar</Text></Pressable><Pressable onPress={()=>setForm(null)}><Text style={s.link}>Voltar sem salvar</Text></Pressable>
   </View>}
  </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:'#f2f7f7'},center:{flex:1,justifyContent:'center',alignItems:'center',gap:10},login:{flex:1,backgroundColor:'#0b555e',justifyContent:'center',padding:18},loginCard:{backgroundColor:'white',borderRadius:20,padding:25},logo:{fontSize:24,fontWeight:'800',color:'#078a84'},title:{fontSize:21,fontWeight:'700',color:'#143d45',marginVertical:16},label:{color:'#3a6068',marginTop:15,marginBottom:6,fontWeight:'600'},input:{backgroundColor:'#fff',borderWidth:1,borderColor:'#cddde0',borderRadius:10,padding:12,color:'#203e43'},error:{color:'#ba3030',backgroundColor:'#feecec',padding:12,borderRadius:8,marginVertical:12},primary:{backgroundColor:'#0f8d85',padding:14,borderRadius:11,alignItems:'center',marginTop:14},primaryText:{color:'white',fontWeight:'700'},hint:{color:'#637b80',marginTop:20,fontSize:12},top:{paddingHorizontal:17,paddingTop:22,paddingBottom:10,backgroundColor:'#fff',flexDirection:'row',justifyContent:'space-between',alignItems:'center'},brand:{color:'#0d716e',fontSize:21,fontWeight:'800'},sub:{color:'#618087',marginTop:5,fontSize:12},exit:{color:'#b34343',fontWeight:'700'},tabs:{flexGrow:0,backgroundColor:'#fff'},tabRow:{padding:10,gap:8},tab:{paddingVertical:9,paddingHorizontal:13,backgroundColor:'#e3eeee',borderRadius:22},active:{backgroundColor:'#91d7d0'},tabText:{color:'#12464a',fontWeight:'600',fontSize:13},body:{padding:18,flex:1},titleRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:14},section:{fontSize:21,fontWeight:'750',color:'#173e46'},link:{color:'#0b8d84',fontWeight:'700',marginTop:8},muted:{color:'#667f86',marginTop:9},metrics:{flexDirection:'row',flexWrap:'wrap',gap:12,marginTop:22},metric:{backgroundColor:'#fff',padding:17,borderRadius:13,minWidth:'45%',flexGrow:1},metricNumber:{fontSize:27,fontWeight:'800',color:'#0b8d84'},metricText:{color:'#54747b',marginTop:8},listItem:{borderRadius:14,backgroundColor:'white',padding:18,marginBottom:10,borderWidth:1,borderColor:'#e1ebeb'},itemTitle:{fontSize:15,fontWeight:'650',color:'#18434a'},form:{marginTop:20,backgroundColor:'white',borderRadius:15,padding:17},choice:{padding:11,borderWidth:1,borderColor:'#dae5e5',marginVertical:3,borderRadius:8},chosen:{borderColor:'#0b8d84',backgroundColor:'#c8ebe5'},
});
