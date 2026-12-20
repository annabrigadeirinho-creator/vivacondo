const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('vivacondo',Object.freeze({
 login:(email,password)=>ipcRenderer.invoke('login',{email,password}),
 status:()=>ipcRenderer.invoke('status'),
 sair:()=>ipcRenderer.invoke('logout'),
 recursos:(recurso,metodo='GET',body,id)=>ipcRenderer.invoke('recursos',{recurso,metodo,body,id}),
}));
