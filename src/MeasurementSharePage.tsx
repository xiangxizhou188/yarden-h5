import { useEffect, useState } from 'react';
import { api } from './api';
import { formatDateTime } from './format';
import { kindLabel, measurementMetrics, measurementView, type MeasurementDetail, type MeasurementHistory, type MeasurementKind, type MeasurementRooms, type MeasurementView, type SharedMeasurement } from './measurement-share';
import './measurement-share.css';
import { MeasurementTrendPanel } from './MeasurementTrendPanel';

type Result = {key: string; detail?: MeasurementDetail; rooms?: MeasurementRooms; history?: MeasurementHistory; error?: string};
export function MeasurementSharePage({token}: {token: string}) {
  const [route, setRoute] = useState(() => measurementView(location.search));
  const [result, setResult] = useState<Result>({key: ''});
  const [retry, setRetry] = useState(0);
  const [panel, setPanel] = useState<'record' | 'trend'>('record');
  const key = JSON.stringify({route, retry});
  useEffect(() => {
    const back = () => {setRoute(measurementView(location.search));setPanel('record');};
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);
  useEffect(() => {
    let active = true;
    const request = route.view === 'rooms' ? api.measurementRooms(token, route.kind) : route.view === 'history' ? api.measurementHistory(token, route.roomId || '', route.kind, route.page) : api.measurementDetail(token, route.id, route.kind);
    void request.then(data => {
      if (active) setResult({key, ...(route.view === 'rooms' ? {rooms: data as MeasurementRooms} : route.view === 'history' ? {history: data as MeasurementHistory} : {detail: data as MeasurementDetail})});
    }).catch(error => { if (active) setResult({key, error: error instanceof Error ? error.message : '记录加载失败'}); });
    return () => { active = false; };
  }, [key, route, token]);
  const go = (next: Partial<MeasurementView>) => {
    const value = {page: 0, ...next} as MeasurementView;
    const query = new URLSearchParams();
    for (const [name, item] of Object.entries(value)) if (item !== undefined) query.set(name, String(item));
    window.history.pushState(null, '', `/m/${encodeURIComponent(token)}?${query}`);
    setRoute(value);setPanel('record');window.scrollTo(0, 0);
  };
  const loading = result.key !== key;
  const kind = route.kind || result.detail?.measurementKind || result.history?.measurementKind || result.rooms?.measurementKind || 'environment';
  const heading = route.view === 'rooms' ? '房间列表' : route.view === 'history' ? `${result.history?.room.name || ''} · 历史记录` : `${!loading ? result.detail?.record.roomName || '' : ''} · ${kindLabel(kind)}记录`;
  useEffect(() => { if (!loading) document.title = `${heading} · CZW GROUP`; }, [heading, loading]);
  return <main className="measurement-share">
    <header className="measurement-share-header"><div className="measurement-share-heading"><p className="measurement-share-brand">CZW GROUP · 测量记录</p><h1>{heading}</h1></div>
      {route.view !== 'rooms' ? <nav className="measurement-share-toolbar" aria-label="记录导航"><button onClick={() => go({view: 'rooms', kind})}>返回房间列表</button>{!loading && result.detail ? <button onClick={() => go({view: 'history', kind, roomId: result.detail!.record.roomId})}>历史记录</button> : null}</nav> : null}
    </header>
    {route.view === 'rooms' ? <div className="measurement-share-segment" data-kind={kind} role="group" aria-label="记录类别">{(['environment', 'watering'] as MeasurementKind[]).map(value => <button key={value} aria-pressed={kind === value} onClick={() => go({view: 'rooms', kind: value})}>{kindLabel(value)}</button>)}</div> : null}
    {loading ? <section className="measurement-share-card"><div className="region-skeleton" role="progressbar" aria-label="正在读取记录" /></section> : result.error ? <section className="measurement-share-card" role="alert"><p>{result.error}</p><button onClick={() => setRetry(value => value + 1)}>重新加载</button></section> : <>
      {result.detail ? <><div className="measurement-share-segment" data-panel={panel} role="group" aria-label="房间详情视图"><button aria-pressed={panel === 'record'} onClick={() => setPanel('record')}>记录</button><button aria-pressed={panel === 'trend'} onClick={() => setPanel('trend')}>趋势图</button></div>{panel === 'record' ? <MeasurementContent record={result.detail.record} /> : <MeasurementTrendPanel key={`${result.detail.record.roomId}:${kind}`} token={token} roomId={result.detail.record.roomId} kind={kind} />}</> : null}
      {result.rooms ? <section className="measurement-share-list" aria-label="房间列表">{result.rooms.rooms.map(room => <button className="measurement-share-card measurement-share-room" key={room.id} disabled={!room.latest} onClick={() => room.latest && go({view: 'record', kind, id: room.latest.id})}><div><h2>{room.name}</h2><span>{room.latest ? `${formatDateTime(room.latest.recordedAt)} · 最新一条` : `暂无${kindLabel(kind)}记录`}</span></div>{room.latest ? <MetricList values={room.latest.values} /> : null}{room.latest ? <MeasurementAssessment record={room.latest} /> : null}{room.latest ? <strong>查看最新记录 ›</strong> : null}</button>)}</section> : null}
      {result.history ? <section className="measurement-share-list" aria-label="历史记录列表">{result.history.items.map(record => <button className="measurement-share-card measurement-share-room" key={record.id} onClick={() => go({view: 'record', kind, id: record.id})}><h2>{formatDateTime(record.recordedAt)}</h2><p>{record.actorName}</p><MetricList values={record.values} /><MeasurementAssessment record={record} /><strong>查看记录 ›</strong></button>)}{!result.history.items.length ? <div className="measurement-share-card">暂无历史记录</div> : null}<div className="measurement-share-pagination"><button disabled={route.page === 0} onClick={() => go({...route, page: route.page - 1})}>上一页</button><span>第 {route.page + 1} 页</span><button disabled={!result.history.hasMore} onClick={() => go({...route, page: route.page + 1})}>下一页</button></div></section> : null}
    </>}
  </main>;
}
function MetricList({values}: {values: Record<string, number>}) {
  const metrics = measurementMetrics(values);
  return <dl className="measurement-share-metrics">{metrics.map(metric => <div key={metric.key}><dt>{metric.label}</dt><dd><span>{metric.value}</span>{metric.unit ? <small>{metric.unit}</small> : null}</dd></div>)}</dl>;
}
export function MeasurementContent({record}: {record: SharedMeasurement}) {
  const assessments = record.runoffAssessment?.rows.filter(row => row.ec || row.ph) ?? [];
  const chemistryGroups = record.chemistryGroups ?? [];
  const groupNumbers = [...new Set([...chemistryGroups.map((_, index) => index + 1), ...assessments.map(row => row.group)])].sort((a, b) => a - b);
  return <div className="measurement-share-list">
    <section className="measurement-share-card"><h2>{formatDateTime(record.recordedAt)}</h2><p>{record.actorName}{record.batchName ? ` · 批次 ${record.batchName}` : ''}</p><MetricList values={record.values} />{record.lightChannels?.filter(channel => channel.state === 'off').map(channel => <p key={channel.line}>灯光通道 {channel.line}：Off</p>)}</section>
    {hasVpdAlert(record) ? <section className="measurement-share-card"><MeasurementAssessment record={record} showRunoff={false} /></section> : null}
    {groupNumbers.length ? <section className="measurement-share-card"><h2>原液与 Runoff</h2>{groupNumbers.map(group => {
      const values = chemistryGroups[group - 1];
      const assessment = assessments.find(row => row.group === group);
      return <div className="measurement-share-group" key={group}>
        <h3>第 {group} 组</h3>
        {values ? <MetricList values={values} /> : null}
        {assessment ? <RunoffDifferences assessment={assessment} /> : null}
      </div>;
    })}</section> : null}
    {record.substratePhGroups?.length ? <section className="measurement-share-card"><h2>基质 EC / pH</h2>{record.substratePhGroups.map((group,index)=><div className="measurement-share-group" key={index}><h3>第 {index+1} 组</h3><SubstrateMetrics values={group}/></div>)}</section> : null}
    {[{title: 'VPD 数据', groups: record.vpdGroups}].filter(item => item.groups?.length).map(item => <section className="measurement-share-card" key={item.title}><h2>{item.title}</h2>{item.groups?.map((group, index) => <div className="measurement-share-group" key={index}><h3>第 {index + 1} 组</h3><MetricList values={group} /></div>)}</section>)}
    {record.note ? <section className="measurement-share-card"><h2>现场备注</h2><p className="measurement-share-note">{record.note}</p></section> : null}
    {record.environmentSections ? Object.entries(record.environmentSections).filter(([, section]) => section?.note).map(([name, section]) => <section className="measurement-share-card" key={name}><h2>{name === 'vpd' ? 'VPD 数据' : 'CO₂ 和光照'} · 现场备注</h2><p className="measurement-share-note">{section?.note}</p></section>) : null}
    {record.photos?.length ? <section className="measurement-share-card"><h2>现场照片</h2><div className="measurement-share-photos">{record.photos.map((photo, index) => <a key={photo.id} href={photo.url} target="_blank" rel="noreferrer"><img src={photo.url} alt={`现场照片 ${index + 1}`} loading="lazy" /></a>)}</div></section> : null}
  </div>;
}

function hasVpdAlert(record: SharedMeasurement) {
  return record.status === 'HIGH' || record.status === 'LOW';
}

type RunoffAssessmentRow = NonNullable<SharedMeasurement['runoffAssessment']>['rows'][number];

function RunoffDifferences({assessment}: {assessment: RunoffAssessmentRow}) {
  return <dl className="measurement-share-differences">{([['ec', 'ΔEC', 'mS/cm'], ['ph', 'ΔpH', '']] as const).map(([key, label, unit]) => {
    const metric = assessment[key];
    if (!metric) return null;
    const tone = metric.level >= 2 ? 'warning' : metric.level === 1 ? 'caution' : 'normal';
    return <div key={key}>
      <dt>{label}</dt>
      <dd data-tone={tone}>
        <span className="measurement-share-delta">{metric.delta > 0 ? '+' : ''}{metric.delta.toFixed(2)}{unit ? <small> {unit}</small> : null}</span>
        <span>{metric.label}</span>
      </dd>
    </div>;
  })}</dl>;
}

function MeasurementAssessment({record, showRunoff = true}: {record: SharedMeasurement; showRunoff?: boolean}) {
  const rows = showRunoff ? record.runoffAssessment?.rows.filter(row => row.ec || row.ph) ?? [] : [];
  if (!hasVpdAlert(record) && !rows.length) return null;
  return <div className="measurement-share-assessment">
    {hasVpdAlert(record) ? <p className="measurement-share-warning">VPD {record.status === 'HIGH' ? '高于' : '低于'}目标范围{record.target ? ` ${record.target.minVpd}–${record.target.maxVpd} kPa` : ''}。此处保留本次测量时的判断。</p> : null}
    {rows.length ? <><h3>Runoff 与原液差值</h3>{rows.map(row => <div key={row.group} className="measurement-share-group"><h3>第 {row.group} 组</h3><RunoffDifferences assessment={row} /></div>)}</> : null}
  </div>;
}

function SubstrateMetrics({values}: {values:Record<string,number>}) {
  return <table className="measurement-share-substrate"><thead><tr><th aria-label="指标"/>{['Dry','Wet','Medium'].map(point=><th key={point} scope="col">{point}</th>)}</tr></thead><tbody>{(['Ec','Ph'] as const).map(metric=><tr key={metric}><th scope="row">{metric==='Ec'?<>EC<small>mS/cm</small></>:'pH'}</th>{['Dry','Wet','Medium'].map(point=>{const value=values[`substrate${point}${metric}`];return <td key={point}>{value===undefined?'—':Number(value.toFixed(2))}</td>;})}</tr>)}</tbody></table>;
}
