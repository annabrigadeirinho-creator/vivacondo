# VivaCondo — Aplicativo web Next.js

## Terminal 2 — executar **dentro desta pasta `02-app`**, com a API já ligada

```powershell
npm install
npm run dev
```

Abra `http://localhost:3000`.

Use o e-mail e a senha criados no terminal da API com `npm run criar-admin`. O login se comunica com `http://localhost:4000` por cookie. Se a API estiver desligada, o aplicativo não carrega os registros.

A URL da API pode ser configurada em `.env.local`:
```
NEXT_PUBLIC_API_URL=http://localhost:4000
```

### Telas
Tela de login; dashboard com indicadores reais; condomínios; unidades; moradores; funcionários; folha de ponto manual; despesas; cotas condominiais; áreas/estruturas; reservas; visitantes; comunicados; ocorrências. Inclui pesquisa, cadastro, edição e exclusão.

### Importante
É um **app web responsivo** feito com Next.js + React + Axios + Better Auth. Não é APK nem app nativo de celular; pode ser aberto no navegador do celular na mesma rede após configuração adicional. Nenhuma integração com elevadores, biometria, catracas ou portaria física está implementada.
