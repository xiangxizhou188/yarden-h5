/// <reference types="vite/client" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './index';
import { measurementMetrics, measurementView } from '../src/measurement-share';
import app from '../src/App.tsx?raw';

function setup(data: unknown = {measurementKind: 'environment', record: {id: 'record-1', photos: []}}) {
  const fetch = vi.fn(async () => Response.json({success: true, data}));
  const assets = vi.fn(async () => new Response('<html><head><title>Yarden</title></head><body></body></html>'));
  const env = {API_BASE_URL: 'https://api.example', FACILITY_NAME: 'F1', BACKEND: {fetch}, ASSETS: {fetch: assets}} as unknown as Env;
  return {env, fetch, assets};
}
afterEach(() => vi.restoreAllMocks());
describe('anonymous read-only measurement sharing', () => {
  it('fetches a shared record without any session or authorization and pins accepted query fields', async () => {
    const {env, fetch} = setup();
    const response = await worker.fetch(new Request('https://h5.example/api/measurement-shares/TOKEN/records/record-1?measurementKind=watering&facilityName=OTHER'), env);
    expect(response.status).toBe(200);
    expect(fetch).toHaveBeenCalledOnce();
    const [url, options] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.example/measurement-shares/TOKEN/records/record-1?measurementKind=watering');
    expect(new Headers(options.headers).has('Authorization')).toBe(false);
    expect(new Headers(options.headers).has('Cookie')).toBe(false);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  });
  it('proxies room list and paginated history without requiring login', async () => {
    const {env, fetch} = setup();
    await worker.fetch(new Request('https://h5.example/api/measurement-shares/TOKEN/rooms?measurementKind=environment'), env);
    await worker.fetch(new Request('https://h5.example/api/measurement-shares/TOKEN/history?roomId=R1&page=2&measurementKind=watering'), env);
    expect(fetch.mock.calls.map(call => (call as unknown[])[0])).toEqual(['https://api.example/measurement-shares/TOKEN/rooms?measurementKind=environment', 'https://api.example/measurement-shares/TOKEN/history?measurementKind=watering&roomId=R1&page=2']);
  });
  it('rejects every write method before any backend call', async () => {
    const {env, fetch, assets} = setup();
    for (const method of ['POST', 'PATCH', 'DELETE', 'PUT']) {
      const response = await worker.fetch(new Request('https://h5.example/api/measurement-shares/TOKEN/records/record-1', {method}), env);
      expect(response.status).toBe(405);
    }
    expect(fetch).not.toHaveBeenCalled(); expect(assets).not.toHaveBeenCalled();
  });
  it('keeps photos behind the token and selected record, including after category switching', async () => {
    const path = '/measurement-shares/TOKEN/records/r/media/photo/content?measurementKind=watering';
    const {env, fetch} = setup({record: {photos: [{id: 'photo', url: path}]}});
    const response = await worker.fetch(new Request('https://h5.example/api/measurement-shares/TOKEN'), env);
    expect((await response.json() as {data: {record: {photos: {url: string}[]}}}).data.record.photos[0].url).toBe('/api' + path);
    await worker.fetch(new Request('https://h5.example/api' + path), env);
    expect((fetch.mock.calls.at(-1) as unknown[])[0]).toBe('https://api.example' + path);
  });
  it('serves escaped share previews without caching tokens or checking login', async () => {
    const {env} = setup({title: '<script>BAD</script>', description: '只读记录'});
    const response = await worker.fetch(new Request('https://h5.example/m/TOKEN'), env);
    const html = await response.text(); expect(html).toContain('&lt;script&gt;BAD&lt;/script&gt;'); expect(html).not.toContain('<script>BAD');
    expect(response.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(app).toContain("route.kind === 'measurement') return <MeasurementSharePage");
  });
  it('preserves zero and units and does not expose unknown metrics', () => {
    expect(measurementMetrics({nutrientEc: 0, substrateEc: 2.05000000003, privateValue: 44})).toEqual([{key: 'nutrientEc', label: '原液 EC', unit: 'mS/cm', value: '0'}, {key: 'substrateEc', label: 'Runoff EC', unit: 'mS/cm', value: '2.05'}]);
    expect(measurementView('?view=history&kind=watering&roomId=R1&page=2')).toEqual({view: 'history', kind: 'watering', roomId: 'R1', page: 2, id: undefined});
  });
});

it('proxies scoped trend batches and warning data without visitor credentials',async()=>{
 const data={room:{id:'R1'},batchId:'B1',items:[{runoffAssessment:{warning:true,rows:[{group:1,ec:{delta:1.8,level:3,label:'严重积盐／吸水受阻风险'}}]},status:'HIGH',target:{minVpd:0.8,maxVpd:1.2}}]};
 const {env,fetch}=setup(data);
 const response=await worker.fetch(new Request('https://h5.example/api/measurement-shares/TOKEN/trend?roomId=R1&batchId=B1&measurementKind=watering&facilityName=OTHER'),env);
 expect(response.status).toBe(200);expect((await response.json() as {data:unknown}).data).toEqual(data);
 expect((fetch.mock.calls[0] as unknown[])[0]).toBe('https://api.example/measurement-shares/TOKEN/trend?measurementKind=watering&roomId=R1&batchId=B1');
 for(const method of ['POST','PUT','PATCH','DELETE'])expect((await worker.fetch(new Request('https://h5.example/api/measurement-shares/TOKEN/trend',{method}),env)).status).toBe(405);
});
