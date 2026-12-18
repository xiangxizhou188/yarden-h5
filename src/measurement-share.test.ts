import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MeasurementContent } from './MeasurementSharePage';
import type { SharedMeasurement } from './measurement-share';
const record: SharedMeasurement = {id:'one',roomId:'r1',roomName:'R1',recordedAt:'2026-10-27T14:00:00Z',actorName:'记录员',source:'MANUAL',values:{nutrientEc:0,nutrientPh:6.2,substrateEc:2.3,substratePh:6.4,substrateDryPh:6.5,substrateWetPh:6.6,substrateMediumPh:6.7}};
const html = (value: SharedMeasurement) => renderToStaticMarkup(createElement(MeasurementContent, {record:value}));
describe('shared measurement display',()=>{
 it('shows every metric beyond the first four and preserves zero and units',()=>{
  const output=html(record);
  expect((output.match(/<dt>/g)||[]).length).toBe(7);
  expect(output).toContain('Medium pH');expect(output).toContain('<span>0</span>');expect(output).toContain('mS/cm');
 });
 it('shows signed deltas and each group warning without inventing missing results',()=>{
  const output=html({...record,chemistryGroups:[{nutrientEc:2,substrateEc:3.8},{nutrientPh:6.2,substratePh:6.2},{nutrientEc:2,substrateEc:2.7}],runoffAssessment:{warning:true,rows:[{group:1,ec:{source:2,runoff:3.8,delta:1.8,level:3,label:'严重积盐／吸水受阻风险'},ph:{source:6.5,runoff:5.9,delta:-0.6,level:2,label:'发出警告'}},{group:2,ec:null,ph:{source:6.2,runoff:6.2,delta:0,level:0,label:'正常'}},{group:3,ec:{source:2,runoff:2.7,delta:0.7,level:1,label:'注意盐分开始累积'},ph:null}]}});
  for(const text of ['原液与 Runoff','+1.80','-0.60','0.00','+0.70','严重积盐／吸水受阻风险','发出警告','正常','第 2 组'])expect(output).toContain(text);
  expect(output).not.toContain('Runoff 与原液差值');
  const [, first, second, third] = output.split('<div class="measurement-share-group">');
  expect(first).toMatch(/第 1 组.*原液 EC.*data-tone="warning".*\+1\.80.*-0\.60/);
  expect(second).toMatch(/第 2 组.*原液 pH.*data-tone="normal".*0\.00/);
  expect(second).not.toContain('ΔEC');
  expect(third).toMatch(/第 3 组.*data-tone="caution".*\+0\.70/);
  expect(output).not.toMatch(/<form|<input|<button/);
  expect(html(record)).not.toContain('measurement-share-differences');
 });
 it('shares recorded VPD alerts and target range without recalculating thresholds',()=>{
  const output=html({...record,status:'HIGH',target:{minVpd:0.8,maxVpd:1.2,idealVpd:1}});
  expect(output).toContain('VPD 高于目标范围 0.8–1.2 kPa');
  expect(html({...record,status:'LOW'})).toContain('VPD 低于目标范围');
  expect(html({...record,status:'NORMAL'})).not.toContain('本次测量时的判断');
 });
});

it('shows sparse substrate EC and pH in aligned rows without filling missing readings',()=>{
 const output=html({...record,values:{substrateDryEc:0,substrateWetPh:6.2},substratePhGroups:[{substrateDryEc:0,substrateWetPh:6.2}]});
 expect(output).toContain('基质 EC / pH');expect(output).toContain('Dry EC');expect(output).toContain('<td>0</td>');expect(output).toContain('<td>6.2</td>');
 expect((output.match(/<td>—<\/td>/g)||[]).length).toBe(4);expect(output).toContain('mS/cm');
});
