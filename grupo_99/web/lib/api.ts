import axios from 'axios';
import { createAuthClient } from 'better-auth/react';
export const BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
export const api = axios.create({baseURL:BASE,withCredentials:true,timeout:12000});
export const authClient = createAuthClient({baseURL:BASE,fetchOptions:{credentials:'include'}});
export function apiError(e:unknown) {
  if (axios.isAxiosError(e)) {
    const data=e.response?.data as {erro?:string; detalhes?:string[];message?:string}|undefined;
    return [data?.erro||data?.message||e.message, ...(data?.detalhes||[])].filter(Boolean).join(' — ');
  }
  return e instanceof Error?e.message:'Erro inesperado';
}
