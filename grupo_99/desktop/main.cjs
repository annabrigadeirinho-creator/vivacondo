'use strict';
const {app,BrowserWindow,ipcMain} = require('electron');
const path=require('node:path');
const BASE=process.env.VIVACONDO_API_URL||'http://127.0.0.1:4000';
let token=null;
function criarJanela(){
 const janela=new BrowserWindow({width:1190,height:810,minWidth:810,minHeight:570,
  webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true}});
 janela.loadFile(path.join(__dirname,'index.html'));
}

async function chamada(pathname, method = 'GET', body) {
  const temCorpo = body !== undefined;
  const resposta = await fetch(BASE + pathname, {
    method,
    headers: {
     ...(temCorpo ? { 'Content-Type': 'application/json' } : {}),
      ...(method !== 'GET'
        ? { Origin: 'http://localhost:3000' }
        : {}),
      ...(token
        ? { Authorization: `Bearer ${token}` }
        : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });

  const data = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    throw new Error(
      data.erro || data.message || `Erro HTTP ${resposta.status}`
    );
  }

  return { resposta, data };
}

ipcMain.handle('login',async(_evento,credenciais)=>{
 if(typeof credenciais?.email!=='string'||typeof credenciais?.password!=='string')throw new Error('Credenciais inválidas.');
 const {resposta}=await chamada('/api/auth/sign-in/email','POST',{email:credenciais.email.trim(),password:credenciais.password});
 const novo=resposta.headers.get('set-auth-token');
 if(!novo)throw new Error('API sem token Bearer. Confirme a configuração do Better Auth.');
 token=novo;
 try{return (await chamada('/api/portal/me')).data}
 catch(e){token=null;throw e}
});
ipcMain.handle('status',async()=>{if(!token)return null;return (await chamada('/api/portal/me')).data});
ipcMain.handle('logout',async()=>{if(token){await chamada('/api/auth/sign-out','POST',{}).catch(()=>{});}token=null;return true;});
ipcMain.handle('recursos',async(_evento,args)=>{
 if(!token)throw new Error('Entre com sua conta primeiro.');
 const recurso=args?.recurso;
 const metodo=args?.metodo||'GET';
 const id=args?.id;
 if(!['visitantes','unidades'].includes(recurso))throw new Error('Recurso não autorizado pelo desktop.');
 if(!['GET','POST','PUT','PATCH','DELETE'].includes(metodo))throw new Error('Método não permitido.');
 if(recurso==='unidades'&&metodo!=='GET')throw new Error('Apenas consulta de unidades.');
 if(id!==undefined&&(!/^[0-9a-f-]{36}$/i.test(id)))throw new Error('ID inválido.');
 return (await chamada('/api/portal/'+recurso+(id?'/'+id:''),metodo,args?.body)).data;
});
app.whenReady().then(()=>{criarJanela();app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)criarJanela()})});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});
