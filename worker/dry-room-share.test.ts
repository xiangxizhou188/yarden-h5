/// <reference types="vite/client" />
import { expect, it, vi } from 'vitest';
import worker from './index';
it('dry room share proxies only the token, without login headers or facility override',async()=>{
 const fetch=vi.fn(async()=>Response.json({success:true,data:{rooms:[],entries:[]}}));
 const env={API_BASE_URL:'https://api.example',BACKEND:{fetch}} as unknown as Env;
 const response=await worker.fetch(new Request('https://h5.example/api/dry-room-shares/TOKEN?facilityName=OTHER',{headers:{Authorization:'Bearer ignored',Cookie:'ignored'}}),env);
 expect(response.status).toBe(200);expect(response.headers.get('Cache-Control')).toBe('private, no-store');
 const [url,init]=fetch.mock.calls[0] as unknown as [string,RequestInit];
 expect(url).toBe('https://api.example/dry-room/schedule/shares/TOKEN');expect(new Headers(init.headers).has('Authorization')).toBe(false);expect(new Headers(init.headers).has('Cookie')).toBe(false);
});
it('dry room share page is readable without a session and has share metadata',async()=>{
 const assets=vi.fn(async()=>new Response('<title>Yarden</title>'));
 const response=await worker.fetch(new Request('https://h5.example/dry-room/TOKEN'),{ASSETS:{fetch:assets}} as unknown as Env);
 expect(response.status).toBe(200);expect(await response.text()).toContain('og:title');expect(response.headers.get('Referrer-Policy')).toBe('no-referrer');
});
it('public dry-room links do not accept writes',async()=>{
 const fetch=vi.fn();const env={BACKEND:{fetch}} as unknown as Env;
 for(const method of ['POST','PATCH','DELETE']){
  const r=await worker.fetch(new Request('https://h5.example/api/dry-room-shares/TOKEN',{method}),env);expect(r.status).toBe(405);
 }
 expect(fetch).not.toHaveBeenCalled();
});
