import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { auth } from './auth.js';
import { db } from './db.js';
import { administradores } from './schema.js';
import { eq } from 'drizzle-orm';
const rl = createInterface({ input, output });
try {
  const nome = (await rl.question('Nome do administrador: ')).trim();
  const email = (await rl.question('E-mail do administrador: ')).trim().toLowerCase();
  const senha = await rl.question('Senha (mín. 8 caracteres; ficará visível ao digitar): ');
  if (!nome || !email.includes('@') || senha.length < 8) throw new Error('Nome, e-mail ou senha inválidos.');
  const usuario = await auth.api.signUpEmail({ body: { name: nome, email, password: senha } });
  if (!usuario?.user?.id) throw new Error('Falha ao criar conta.');
  await db.insert(administradores).values({ userId: usuario.user.id });
  console.log(`Administrador criado: ${email}. Agora execute npm run dev.`);
} catch (e) {
  console.error('Não foi possível criar administrador:', e instanceof Error ? e.message : e);
  process.exitCode=1;
} finally { rl.close(); }
