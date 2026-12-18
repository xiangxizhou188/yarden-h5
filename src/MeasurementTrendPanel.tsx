import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { dailyEnvironmentPoints } from '../../src/features/environment/daily-trend';
import { buildWateringTrend, wateringTrendMetrics, type WateringTrendMetric } from '../../src/features/environment/watering-trend-data';
import { api } from './api';
import { measurementLabels, type MeasurementKind, type MeasurementTrend } from './measurement-share';

import { trendGeometry, type Point } from './measurement-trend';
export function MeasurementTrendPanel({token, roomId, kind}: {token: string; roomId: string; kind: MeasurementKind}) {
  const [batchId, setBatchId] = useState('');
  const [metric, setMetric] = useState(kind === 'watering' ? 'nutrientEc' : 'airTemp');
  const [retry, setRetry] = useState(0);
  const key = `${roomId}:${kind}:${batchId}:${retry}`;
  const [result, setResult] = useState<{key: string; data?: MeasurementTrend; error?: string}>({key: ''});
  useEffect(() => {
    let active = true;
    void api.measurementTrend(token, roomId, kind, batchId || undefined).then(data => {if (active) setResult({key, data});}).catch(error => {if (active) setResult({key, error: error instanceof Error ? error.message : '趋势加载失败'});});
    return () => {active = false;};
  }, [token, roomId, kind, batchId, retry, key]);
  const loading = result.key !== key;
  const data = !loading ? result.data : undefined;
  const batch = data?.batches.find(item => item.id === data.batchId);
  const metrics = kind === 'watering' ? wateringTrendMetrics : Object.entries(measurementLabels).filter(([name]) => !['nutrientEc','nutrientPh','substrateEc','substratePh','substrateDryPh','substrateWetPh','substrateMediumPh','substrateDryEc','substrateWetEc','substrateMediumEc'].includes(name)).map(([name, [label, unit]]) => ({key:name, label, unit}));
  const selected = metrics.find(item => item.key === metric)!;
  const points: Point[] = kind === 'watering' ? batch ? buildWateringTrend(data?.items || [], batch, metric as WateringTrendMetric).map(point => ({x:point.day, value:point.value, label:`D${point.day}`, recordedAt:point.recordedAt})) : []
    : dailyEnvironmentPoints(data?.items || [], metric).map(point => ({x:Date.parse(point.recordedAt), value:point.values[metric], label:point.dateKey.slice(5).replace('-', '/'), recordedAt:point.recordedAt}));
  return <section className="measurement-share-card measurement-share-trend">
    <div className="measurement-share-trend-filters"><label>指标<select value={metric} onChange={event => setMetric(event.target.value)}>{metrics.map(item => <option value={item.key} key={item.key}>{item.label}</option>)}</select></label>
      {data?.batches.length ? <label>批次<select value={data.batchId || ''} onChange={event => setBatchId(event.target.value)}>{data.batches.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label> : null}</div>
    <h2>{selected.label}{selected.unit ? ` · ${selected.unit}` : ''}</h2>
    {loading ? <div className="region-skeleton" role="progressbar" aria-label="正在读取趋势" /> : result.error ? <div role="alert"><p>{result.error}</p><button onClick={() => setRetry(value => value + 1)}>重新加载</button></div>
      : kind === 'watering' && !batch ? <p>该房间暂无批次，无法计算 D 天数。</p>
      : !points.length ? <p>当前批次暂无该指标的测量记录。</p> : <TrendChart key={`${metric}:${data?.batchId}`} points={points} watering={kind === 'watering'} unit={selected.unit} />}
    {data?.truncated ? <p className="measurement-share-warning">记录超过读取上限，当前仅显示最新 1000 条记录的趋势。</p> : null}
    {data && points.length ? <p>{kind === 'watering' ? 'D1–D60 · 同一天取最新有效记录，组内数据取均值' : '按洛杉矶自然日取均值'}</p> : null}
  </section>;
}
function TrendChart({points, watering, unit}: {points: Point[]; watering: boolean; unit: string}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  useLayoutEffect(() => {
    const node = ref.current!;
    const observer = new ResizeObserver(() => setWidth(node.getBoundingClientRect().width));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const active = points[selected ?? points.length - 1];
  const geometry = width ? trendGeometry(points, width, watering) : null;
  const ticks = watering ? [1,15,30,45,60].filter((_,index) => width >= 360 || index % 2 === 0).map(day => ({x:day,label:`D${day}`}))
    : points.filter((_,index) => index === 0 || index === points.length - 1 || index === Math.floor(points.length / 2)).filter((point,index,array) => array.findIndex(other => other.x === point.x) === index);
  return <div ref={ref} className="measurement-share-chart">
    <output>{active.label} · {Number(active.value.toFixed(2))}{unit ? ` ${unit}` : ''}</output>
    {geometry ? <svg width={width} height={264} viewBox={`0 0 ${width} 264`} aria-label="测量数据趋势图" role="group" onPointerDown={event => {
      const bounds = event.currentTarget.getBoundingClientRect();
      const x = event.clientX - bounds.left, y = event.clientY - bounds.top;
      setSelected(points.reduce((closest, point, index) => Math.hypot(geometry.x(point.x) - x, geometry.y(point.value) - y) < Math.hypot(geometry.x(points[closest].x) - x, geometry.y(points[closest].value) - y) ? index : closest, 0));
    }}>
      {[0,1,2,3].map(index => {const value = geometry.low + (geometry.high - geometry.low) * index / 3;return <g key={index}><line x1={geometry.left} y1={geometry.y(value)} x2={geometry.right} y2={geometry.y(value)} stroke="#00000014"/><text x={geometry.left - 8} y={geometry.y(value) + 4} textAnchor="end">{Number(value.toFixed(2))}</text></g>;})}
      <path d={points.map((point,index) => `${index ? 'L' : 'M'}${geometry.x(point.x)},${geometry.y(point.value)}`).join(' ')} fill="none" stroke="var(--brand-primary)" strokeWidth={2}/>
      {points.map((point,index) => <g key={`${point.recordedAt}:${point.x}`}><circle cx={geometry.x(point.x)} cy={geometry.y(point.value)} r={index === (selected ?? points.length - 1) ? 5 : 3} fill="var(--brand-primary)"/><circle role="button" tabIndex={0} aria-label={`${point.label} ${Number(point.value.toFixed(2))} ${unit}`} cx={geometry.x(point.x)} cy={geometry.y(point.value)} r={16} fill="transparent" onKeyDown={event => {if (event.key === 'Enter' || event.key === ' ') {event.preventDefault();setSelected(index);}}}/></g>)}
      {ticks.map(tick => <text key={tick.x} x={geometry.x(tick.x)} y={252} textAnchor={tick.x === ticks[0].x ? 'start' : tick.x === ticks[ticks.length - 1].x ? 'end' : 'middle'}>{tick.label}</text>)}
    </svg> : <div className="region-skeleton" role="progressbar" aria-label="正在绘制趋势" />}
  </div>;
}
