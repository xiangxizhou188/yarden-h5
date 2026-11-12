import { describe, expect, it } from 'vitest';
import { allocationImage, type NurseryAllocation } from '../../src/features/nursery-move-in-plan/allocation-image';
const plan: NurseryAllocation = { roomName: 'R2 & <房间>', facilityName: 'A', moveInDate: '2026-11-10', layout: { total: 7, tables: [
  { tableId:'a', tableName:'T1', columnsCount:3, plantCount:3, columns:[1,2,3].map(columnNumber=>({columnNumber,plantCount:1})) },
  { tableId:'b', tableName:'很长的苗床名称 & <T2>', columnsCount:4, plantCount:4, columns:[1,2,3,4].map(columnNumber=>({columnNumber,plantCount:1})) },
] } };
describe('complete allocation export', () => {
  it('includes all beds, mixed columns, totals, room and date while escaping XML', () => {
    const image = allocationImage(plan);
    expect(image.svg).toContain('R2 &amp; &lt;房间&gt;'); expect(image.svg).not.toContain('<T2>');
    expect(image.svg).toContain('&lt;T'); expect(image.svg).toContain('2&gt;'); expect(image.svg).toContain('第4列'); expect(image.svg).toContain('—'); expect(image.svg).toContain('总计'); expect(image.svg).toContain('7 株'); expect(image.svg).toContain('2026-11-10');
    expect(image.filename).not.toMatch(/[\\/:*?"<>|]/);
  });
  it('grows with every bed and wraps long names without truncation or smaller fonts', () => {
    const single = allocationImage(plan);
    const many = allocationImage({ ...plan, layout: { total:70, tables:Array.from({length:20},(_,i)=>({...plan.layout.tables[i%2],tableId:String(i)})) } });
    expect(many.height).toBeGreaterThan(single.height + 18 * 47); expect(many.svg).not.toContain('…'); expect(many.svg).not.toMatch(/font-size="(?:[0-9]|1[0-2])"/);
  });
});
