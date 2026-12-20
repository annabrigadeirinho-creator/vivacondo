import type { Metadata } from 'next';
import './globals.css';
export const metadata:Metadata={title:'VivaCondo | Gestão condominial',description:'Painel administrativo de condomínio'};
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="pt-BR"><body>{children}</body></html>}
