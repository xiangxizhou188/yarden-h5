import { describe, expect, it } from 'vitest';
import { dailyEnvironmentPoints } from '../../src/features/environment/daily-trend';
import { buildWateringTrend } from '../../src/features/environment/watering-trend-data';
import { trendGeometry } from './measurement-trend';
const batch = {id:'b1',startDate:'2026-03-01T20:00:00Z'};
const row = (id:string,recordedAt:string,values:Record<string,number>,batchId='b1') => ({id,roomId:'r1',batchId,recordedAt,values});
describe('shared App trend functions',()=>{
 it('averages environment by Los Angeles day and batch and preserves zero',()=>{
  const points=dailyEnvironmentPoints([row('one','2026-03-08T08:30:00Z',{airTemp:0}),row('two','2026-03-09T06:30:00Z',{airTemp:20}),row('three','2026-03-09T07:30:00Z',{airTemp:30})],'airTemp');
  expect(points.map(p=>[p.dateKey,p.values.airTemp,p.sampleCount])).toEqual([['2026-03-08',10,2],['2026-03-09',30,1]]);
 });
 it('uses latest daily paired group means on D1–D60 without filling gaps or mixing batches',()=>{
  const points=buildWateringTrend([{...row('one','2026-03-02T20:00:00Z',{}),chemistryGroups:[{nutrientEc:2,substrateEc:4},{nutrientEc:3,substrateEc:4},{nutrientEc:99}]},row('other','2026-03-02T23:00:00Z',{nutrientEc:1,substrateEc:99},'other'),row('latest','2026-03-02T22:00:00Z',{nutrientEc:1,substrateEc:0}),row('day61','2026-04-30T20:00:00Z',{nutrientEc:1,substrateEc:2})],batch,'ecDelta');
  expect(points.map(p=>[p.day,p.value,p.recordId])).toEqual([[2,-1,'latest']]);
 });
 it('keeps chart coordinates finite for one zero point and negative deltas',()=>{
  for(const points of [[{x:1,value:0,label:'D1',recordedAt:'2026-03-01'}],[{x:1,value:-1,label:'D1',recordedAt:'2026-03-01'},{x:60,value:2,label:'D60',recordedAt:'2026-04-29'}]]){
   const geometry=trendGeometry(points,256,true);expect(geometry.low).toBeLessThan(geometry.high);
   for(const point of points){expect(Number.isFinite(geometry.x(point.x))).toBe(true);expect(Number.isFinite(geometry.y(point.value))).toBe(true);}
  }
 });
});
