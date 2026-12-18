import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import type { NurseryMoveInPlan } from './types';
import { allocationImage, allocationPng, downloadAllocationPng, type NurseryAllocation } from '../../src/features/nursery-move-in-plan/allocation-image';
import './nursery-allocation.css';

export function NurseryAllocationDialog({ token, item, onClose }: { token: string; item: NurseryMoveInPlan['items'][number]; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [plan, setPlan] = useState<NurseryAllocation | null>(null);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    let active = true;
    api.nurseryAllocation(token, item.id).then(value => { if (active) { setPlan(value); setError(''); } }).catch(error => { if (active) setError(error instanceof Error ? error.message : '分配计划加载失败'); });
    return () => { active = false; };
  }, [token, item.id, attempt]);
  const columns = Array.from({ length: Math.max(0, ...(plan?.layout.tables.map(table => table.columnsCount) || [])) }, (_, index) => index + 1);
  const save = async () => {
    if (!plan || busy) return;
    setBusy(true); setError('');
    try {
      const image = allocationImage(plan);
      const png = await allocationPng(image.svg, image.width, image.height);
      setPreview(png); downloadAllocationPng(png, image.filename);
    } catch (error) { setError(error instanceof Error ? error.message : '图片保存失败，请重试'); }
    finally { setBusy(false); }
  };
  return <dialog ref={dialog} className="nursery-allocation-dialog" aria-labelledby="allocation-title" onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <header><h2 id="allocation-title">{item.roomName} 分配计划</h2><button type="button" aria-label="关闭分配计划" onClick={onClose}>×</button></header>
    <div className="allocation-content">
      {!plan && !error ? <div className="region-skeleton" role="progressbar" aria-label="正在加载分配计划" /> : null}
      {error ? <div role="alert"><p>{error}</p>{!plan ? <button type="button" onClick={() => { setError(''); setAttempt(value => value + 1); }}>重新加载</button> : null}</div> : null}
      {plan ? <><p>{plan.facilityName} · {plan.moveInDate} · 共 {plan.layout.total} 株</p><div className="allocation-table-scroll"><table><thead><tr><th>苗床</th>{columns.map(column => <th key={column}>第{column}列</th>)}<th>合计</th></tr></thead><tbody>{plan.layout.tables.map(table => <tr key={table.tableId}><th>{table.tableName}</th>{columns.map(column => { const cell = table.columns.find(value => value.columnNumber === column); return <td key={column}>{cell ? `${cell.plantCount} 株` : '—'}</td>; })}<td>{table.plantCount} 株</td></tr>)}</tbody><tfoot><tr><th>总计</th>{columns.map(column => <td key={column}>{plan.layout.tables.reduce((sum, table) => sum + (table.columns.find(value => value.columnNumber === column)?.plantCount || 0), 0)} 株</td>)}<td>{plan.layout.total} 株</td></tr></tfoot></table></div></> : null}
      {preview ? <div className="allocation-image"><p role="status">图片已生成，可长按图片保存</p><img src={preview} alt={`${item.roomName}完整分配计划，可长按保存`}/></div> : null}
    </div>
    <footer><button className="allocation-save" type="button" disabled={!plan || busy} onClick={() => void save()}>{busy ? '正在生成…' : '保存图片'}</button></footer>
  </dialog>;
}
