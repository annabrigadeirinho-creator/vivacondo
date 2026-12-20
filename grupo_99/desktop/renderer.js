'use strict';
const $=id=>document.getElementById(id);
let usuario=null,permissoes={},visitantes=[],unidades=[];
const avisar=(mensagem,login=false)=>{(login?$('loginMsg'):$('msg')).textContent=mensagem};
const pode=(acao)=>permissoes.visitantes?.includes(acao)||false;
const dataHoje=()=>new Date().toISOString().slice(0,10);
function texto(el,valor){el.textContent=valor??''}
async function carregar(){
 const [vis,uni]=await Promise.all([window.vivacondo.recursos('visitantes'),window.vivacondo.recursos('unidades')]);
 visitantes=vis.itens||[];unidades=uni.itens||[];renderizar();
}
function renderizar(){
 $('perfilNome').textContent=usuario.nome;
 $('perfilPapel').textContent={administrador:'Administrador',sindico:'Síndico',morador:'Morador'}[usuario.papel];
 $('metrics').replaceChildren();
 const qtd=(label,num)=>{let div=document.createElement('div');div.className='metric';let strong=document.createElement('strong');texto(strong,num);let span=document.createElement('span');texto(span,label);div.append(strong,span);$('metrics').append(div)};
 qtd('Visitantes registrados',visitantes.length);qtd('Autorizações ativas',visitantes.filter(x=>x.status==='autorizado').length);qtd('Unidades visíveis',unidades.length);
 $('novo').hidden=!pode('criar');$('vazio').hidden=visitantes.length!==0;
 $('linhas').replaceChildren();
 for(const x of visitantes){
  const tr=document.createElement('tr');
  const coluna=v=>{let td=document.createElement('td');texto(td,v);tr.append(td);return td};
  coluna(x.nome);const un=unidades.find(u=>u.id===x.unidadeId);coluna(un?`${un.bloco} / ${un.numero}`:x.unidadeId?.slice(0,8));coluna(x.data);
  const td=coluna('');const badge=document.createElement('span');badge.className='badge '+(x.status==='cancelado'?'off':'');texto(badge,x.status);td.append(badge);
  const acoes=coluna('');
  const botao=(name,onClick,cls='')=>{const b=document.createElement('button');texto(b,name);b.className=cls;b.addEventListener('click',onClick);acoes.append(b)};
  if(pode('editar')&&usuario.papel!=='morador')botao('Editar',()=>abrir(x));
  if(pode('editar')&&usuario.papel==='morador'&&x.status==='autorizado')botao('Cancelar',()=>cancelarVisita(x));
  if(pode('excluir'))botao('Excluir',()=>excluir(x),'danger');
  $('linhas').append(tr);
 }
}
function abrir(row){
 $('form').reset();$('editId').value=row?.id||'';$('modalTitle').textContent=row?'Editar visitante':'Novo visitante';
 $('unidade').replaceChildren();
 for(const x of unidades){const opt=document.createElement('option');opt.value=x.id;opt.textContent=`${x.bloco} / ${x.numero}`;$('unidade').append(opt)}
 if(usuario.papel==='morador')$('unidade').value=usuario.unidadeId;
 if(row){$('nome').value=row.nome;$('unidade').value=row.unidadeId;$('data').value=row.data;$('observacao').value=row.observacao||'';$('status').value=row.status;}
 else{$('data').value=dataHoje();$('status').value='autorizado';}
 $('modal').showModal();
}
async function gravar(e){
 e.preventDefault();avisar('');
 const id=$('editId').value;
 const body={nome:$('nome').value.trim(),unidadeId:$('unidade').value,data:$('data').value,observacao:$('observacao').value.trim()||null,status:$('status').value};
 try{await window.vivacondo.recursos('visitantes',id?'PUT':'POST',body,id||undefined);$('modal').close();await carregar();avisar('Registro salvo.')}catch(e){avisar(e.message)}
}
async function excluir(row){if(!confirm(`Excluir o visitante ${row.nome}?`))return;try{await window.vivacondo.recursos('visitantes','DELETE',undefined,row.id);await carregar();avisar('Registro excluído.')}catch(e){avisar(e.message)}}
async function cancelarVisita(row){if(!confirm('Cancelar esta visita?'))return;try{await window.vivacondo.recursos('visitantes','PATCH',{status:'cancelado'},row.id);await carregar();avisar('Visita cancelada.')}catch(e){avisar(e.message)}}
$('loginForm').addEventListener('submit',async e=>{
 e.preventDefault();avisar('',true);
 try{const p=await window.vivacondo.login($('email').value,$('senha').value);usuario=p.usuario;permissoes=p.permissoes;
  if(!pode('ler'))throw new Error('Este perfil não possui acesso a visitantes.');
  await carregar();$('login').hidden=true;$('app').hidden=false;
 }catch(e){avisar(e.message,true)}
});
$('sair').addEventListener('click',async()=>{await window.vivacondo.sair();usuario=null;permissoes={};$('app').hidden=true;$('login').hidden=false;$('senha').value=''});
$('novo').addEventListener('click',()=>abrir(null));
$('atualizar').addEventListener('click',async()=>{try{await carregar();avisar('Dados atualizados.')}catch(e){avisar(e.message)}});
$('form').addEventListener('submit',gravar);
$('fechar').addEventListener('click',()=>$('modal').close());$('cancelar').addEventListener('click',()=>$('modal').close());
$('navInicio').addEventListener('click',()=>{$('lista').hidden=true;$('titulo').textContent='Visão geral';$('navInicio').classList.add('active');$('navVisitantes').classList.remove('active')});
$('navVisitantes').addEventListener('click',()=>{$('lista').hidden=false;$('titulo').textContent='Visitantes';$('navInicio').classList.remove('active');$('navVisitantes').classList.add('active')});
