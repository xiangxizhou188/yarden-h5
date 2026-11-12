import { DailyReportPage } from './DailyReportPage';
import { DryRoomSchedulePage } from './DryRoomSchedulePage';
import { MeasurementSharePage } from './MeasurementSharePage';
import { LaborPlanPage } from './LaborPlanPage';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, setFacilityContext } from './api';
import { formatDateTime, formatBatchStartDate, severityLabels, slotPosition, statusLabel, typeLabels } from './format';
import { PhotoGallery, PhotoUploader } from './photos';
import type { Issue, MediaAsset, User } from './types';
import { InspectionPage } from './InspectionPage';
import { LoginPage } from './LoginPage';
import { NurseryPlanPage } from './NurseryPlanPage';

type Route = { kind: 'daily'; token: string } | { kind: 'dry-room'; token: string } | { kind: 'measurement'; token: string } | { kind: 'labor'; token: string; nursery: boolean } | { kind: 'share'; token: string } | { kind: 'issue'; id: string } | { kind: 'patrol'; token: string } | { kind: 'nursery'; token: string } | { kind: 'inspection'; id: string } | { kind: 'unknown' };
function currentRoute(): Route {
  const daily = location.pathname.match(/^\/daily\/([A-Za-z0-9_-]{43})\/?$/);
  if (daily) return { kind: 'daily', token: daily[1] };
  const measurement = location.pathname.match(/^\/m\/([^/]+)\/?$/);
  if (measurement) return { kind: 'measurement', token: decodeURIComponent(measurement[1]) };
  const labor = location.pathname.match(/^\/labor\/(nursery\/)?([^/]+)\/?$/);
  if (labor) return { kind: 'labor', token: decodeURIComponent(labor[2]), nursery: Boolean(labor[1]) };
  const dryRoom = location.pathname.match(/^\/dry-room\/([^/]+)\/?$/);
  if (dryRoom) return { kind: 'dry-room', token: decodeURIComponent(dryRoom[1]) };
  const nursery = location.pathname.match(/^\/nursery\/([^/]+)\/?$/);
  if (nursery) return { kind: 'nursery', token: decodeURIComponent(nursery[1]) };
  const patrol = location.pathname.match(/^\/p\/([^/]+)\/?$/);
  if (patrol) return { kind: 'patrol', token: decodeURIComponent(patrol[1]) };
  const inspection = location.pathname.match(/^\/inspections\/([^/]+)\/?$/);
  if (inspection) return { kind: 'inspection', id: decodeURIComponent(inspection[1]) };
  const share = location.pathname.match(/^\/s\/([^/]+)\/?$/);
  if (share) return { kind: 'share', token: decodeURIComponent(share[1]) };
  const issue = location.pathname.match(/^\/issues\/([^/]+)\/?$/);
  if (issue) return { kind: 'issue', id: decodeURIComponent(issue[1]) };
  return { kind: 'unknown' };
}

export function App() {
  const [route] = useState<Route>(currentRoute);
  const requiresSession = route.kind === 'issue' || route.kind === 'inspection';
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(requiresSession);
  useEffect(() => {
    if (!requiresSession) return;
    api.session().then(setUser).catch(() => setUser(null)).finally(() => setCheckingSession(false));
  }, [requiresSession]);
  if (route.kind === 'daily') return <DailyReportPage token={route.token} />;
  if (route.kind === 'measurement') return <MeasurementSharePage token={route.token} />;
  if (route.kind === 'labor') return <LaborPlanPage token={route.token} nursery={route.nursery} />;
  if (route.kind === 'dry-room') return <DryRoomSchedulePage token={route.token} />;
  if (route.kind === 'nursery') return <NurseryPlanPage token={route.token} />;
  if (route.kind === 'patrol') return <InspectionPage route={route} />;
  if (route.kind === 'share') return <IssuePage route={route} user={null} />;
  if (route.kind === 'unknown') return <StatePage icon="leaf" title="Yarden 异常协作" message="请通过有效的异常分享链接访问。" />;
  if (checkingSession) return <StatePage loading title="正在安全加载" message="正在验证登录状态…" />;
  if (!user) return <LoginPage onLogin={setUser} />;
  if (route.kind === 'inspection') return <InspectionPage route={route} onLogout={() => api.logout().finally(() => setUser(null))} />;
  return <IssuePage route={route} user={user} onLogout={() => api.logout().finally(() => setUser(null))} />;
}


function IssuePage({ route, user, onLogout }: { route: Extract<Route, { kind: 'share' | 'issue' }>; user: User | null; onLogout?: () => void }) {
  const [issue, setIssue] = useState<Issue | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const issueRequest = useCallback(() => route.kind === 'share' ? api.sharedIssue(route.token) : api.issue(route.id), [route]);
  const errorMessage = (caught: unknown) => caught instanceof ApiError && caught.status === 403 ? '你暂无权限查看该异常' : caught instanceof Error ? caught.message : '异常加载失败';
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setIssue(await issueRequest()); }
    catch (caught) { setError(errorMessage(caught)); }
    finally { setLoading(false); }
  }, [issueRequest]);
  useEffect(() => {
    let active = true;
    issueRequest()
      .then(data => { if (active) setIssue(data); })
      .catch(caught => { if (active) setError(errorMessage(caught)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [issueRequest]);
  if (loading) return <StatePage loading title="正在加载异常" message="正在同步最新处理状态…" />;
  if (!issue) return <StatePage icon="warning" title="无法查看异常" message={error} action={<button className="secondary-button" onClick={() => void load()}>重新加载</button>} />;
  return <IssueDetail issue={issue} user={user} onChanged={setIssue} onLogout={onLogout} />;
}

function IssueDetail({ issue, user, onChanged, onLogout }: { issue: Issue; user: User | null; onChanged: (issue: Issue) => void; onLogout?: () => void }) {
  const [pestFormulas, setPestFormulas] = useState<import('./types').PestFormula[]>([]);
  useEffect(()=>{setFacilityContext(issue.facilityName);return ()=>setFacilityContext('');},[issue.facilityName]);
  const [formulaId, setFormulaId] = useState('');
  const [formulaError, setFormulaError] = useState('');
  useEffect(()=>{
    if (!user || issue.issueType!=='PEST' || issue.issueStatus!=='IN_PROGRESS') return;
    let active=true;
    api.pestFormulas(issue.facilityName).then(items=>{if(active)setPestFormulas(items.filter(item=>item.isActive&&['SPIDER','APHID','PEST_CONTROL'].includes(item.sprayUsageType||'')));}).catch(error=>{if(active)setFormulaError(error instanceof Error?error.message:'配方加载失败');});
    return ()=>{active=false;};
  },[user,issue.facilityName,issue.issueType,issue.issueStatus]);
  const [solution, setSolution] = useState(issue.resolutionDescription || issue.actionTaken || '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [resolutionPhotos, setResolutionPhotos] = useState<MediaAsset[]>([]);
  const archived = issue.issueStatus === 'ARCHIVED';
  const resolved = archived || issue.issueStatus === 'RESOLVED' || issue.issueStatus === 'CLOSED';
  const readOnly = !user;
  const context = issue.targetContext ?? { source: 'CURRENT' as const, capturedAt: issue.reportedAt, room: issue.room ? { ...issue.room, facilityName: issue.facilityName } : null, batch: issue.batch ? { id: issue.batch.id, name: issue.batch.name, strainName: issue.batch.strainName ?? null, startDate: issue.batch.startDate, status: null } : null, device: issue.device ? { ...issue.device } : null, table: issue.table ? { ...issue.table, roomId: issue.room?.id ?? null } : null, slots: [] };
  const targetName = [context.room?.name, context.table?.name, context.device?.name].filter(Boolean).join(' · ') || '未关联';
  const batchStartDate = context.batch?.startDate || issue.batch?.startDate;
  const reportPhotos = (issue.attachments || []).filter(photo => photo.scope !== 'ISSUE_RESOLUTION');
  const savedResolutionPhotos = (issue.attachments || []).filter(photo => photo.scope === 'ISSUE_RESOLUTION');
  const allResolutionPhotos = [...savedResolutionPhotos, ...resolutionPhotos];
  const allPhotos = [...reportPhotos, ...allResolutionPhotos];
  const run = async (operation: () => Promise<Issue>) => { setBusy(true); setMessage(''); try { onChanged(await operation()); setMessage('操作成功，异常状态已更新'); } catch (caught) { setMessage(caught instanceof Error ? caught.message : '操作失败'); } finally { setBusy(false); } };
  const share = async () => {
    setBusy(true); setMessage('');
    try {
      const { url } = await api.createShare(issue.id);
      if (navigator.share) await navigator.share({ title: issue.title || typeLabels[issue.issueType] || 'Yarden 异常', text: `${statusLabel(issue.issueStatus)} · ${issue.room?.name || '未关联房间'}`, url });
      else { await navigator.clipboard.writeText(url); setMessage('分享链接已复制'); }
    } catch (caught) { if (caught instanceof DOMException && caught.name === 'AbortError') return; setMessage(caught instanceof Error ? caught.message : '暂时无法分享'); }
    finally { setBusy(false); }
  };
  return <main className="page-shell"><header className="topbar"><div><p className="eyebrow">异常详情</p><h1>定位对象、处理并留存完整记录</h1></div><div className="top-actions">{readOnly ? <span className="account-button">分享只读</span> : <><button aria-label="分享异常" className="icon-button" onClick={() => void share()} disabled={busy}>↗</button><button className="account-button" onClick={onLogout}>{user.username} · 退出</button></>}</div></header><div className="content">
    <section className={`hero ${issue.severity === 'CRITICAL' || issue.severity === 'HIGH' ? 'hero-danger' : ''}`}><div className="hero-top"><span className="glass-pill">⚠ {typeLabels[issue.issueType] || issue.issueType}</span><span className="severity-pill">{issue.severity ? severityLabels[issue.severity] : '未分级'}</span></div><h2>{issue.title || `${issue.room?.name || '未关联房间'}${typeLabels[issue.issueType] || '异常'}`}</h2><div className="hero-context"><div><span>异常对象</span><strong>{targetName}</strong></div><div><span>进树日期</span><strong>{formatBatchStartDate(batchStartDate)}</strong></div></div>{context.slots.length > 0 && <div className="plants"><div className="plants-head"><strong>♧ 涉及植物</strong><span>已选择 {context.slots.length} 株</span></div><div className="plant-grid">{context.slots.slice(0, 12).map(slot => <div className="plant" key={slot.id}><b>{slotPosition(slot)}</b><span>{slot.varietyName || '品种未记录'}</span><small>{slot.plantStatus || '状态未记录'}</small></div>)}</div></div>}<div className="hero-footer"><span>上报于 {formatDateTime(issue.reportedAt)}</span><span className="status"><i />{statusLabel(issue.issueStatus)}</span></div></section>

    <SectionTitle icon="≡" title="问题描述" /><section className="card description">{issue.description || '未填写问题描述'}</section>
    <SectionTitle icon="◷" title="处理记录" /><section className="card timeline"><Timeline active title="异常已上报" meta={`${issue.reportedBy || '系统自动上报'} · ${formatDateTime(issue.reportedAt)}`} />{archived && issue.handledBy ? <Timeline active title="归档前处理人已接单" meta={issue.handledBy + ' · ' + formatDateTime(issue.acknowledgedAt || issue.handledAt)} /> : null}<Timeline active={issue.issueStatus !== 'OPEN'} title={archived ? '批次进入干房，异常已归档' : resolved ? '已确认并完成处理' : issue.issueStatus === 'IN_PROGRESS' ? '处理人已接单' : '等待处理人确认'} meta={archived ? `${issue.metadata?.archive?.reason || '批次种植阶段结束'} · ${formatDateTime(issue.metadata?.archive?.at)}` : issue.handledBy ? `${issue.handledBy}${(resolved ? issue.resolvedAt || issue.handledAt : issue.acknowledgedAt || issue.handledAt) ? ` · ${formatDateTime(resolved ? issue.resolvedAt || issue.handledAt : issue.acknowledgedAt || issue.handledAt)}` : ''}` : '尚未分配处理人'} last /></section>
    <SectionTitle icon="✓" title={archived ? '归档前处理记录' : resolved ? '处理结果' : '解决方案'} /><section className="card"><textarea disabled={readOnly || resolved} value={solution} onChange={(event) => setSolution(event.target.value)} placeholder="请描述排查过程、根因、处理措施和最终结果" />{message && <p className="inline-message">{message}</p>}</section>
    {issue.issueType==='PEST'?<><SectionTitle icon="⚗" title={readOnly||resolved?'关联杀虫配方':'杀虫配方（选填）'}/><section className="card">{readOnly||resolved?<p>{issue.metadata?.resolutionFormula?`${issue.metadata.resolutionFormula.name} · V${issue.metadata.resolutionFormula.version}`:'未关联杀虫配方'}</p>:<><p>轻微异常可不打药，记录处理方式即可。</p>{issue.issueStatus==='IN_PROGRESS'?<><select aria-label="杀虫配方（选填）" value={formulaId} onChange={event=>setFormulaId(event.target.value)}><option value="">不使用配方</option>{pestFormulas.map(formula=><option key={formula.id} value={formula.id}>{formula.name} · V{formula.version}</option>)}</select>{formulaError?<p className="inline-message">{formulaError}</p>:null}</>:null}</>}</section></>:null}
    <SectionTitle icon="▣" title="现场与处理照片" />{readOnly || resolved ? <section className="card photo-card">{allPhotos.length ? <PhotoGallery photos={allPhotos} /> : <p className="photo-empty">该异常没有上传照片</p>}</section> : <>{reportPhotos.length ? <section className="card photo-card"><h4>上报现场</h4><PhotoGallery photos={reportPhotos} /></section> : null}{issue.issueStatus === 'IN_PROGRESS' ? <section className="card photo-card"><h4>处理过程与结果</h4>{savedResolutionPhotos.length ? <PhotoGallery photos={savedResolutionPhotos} /> : null}<PhotoUploader value={resolutionPhotos} onChange={setResolutionPhotos} scope="ISSUE_RESOLUTION" entityId={issue.id} /></section> : <section className="card photo-card"><p className="photo-empty">确认处理后可上传处理照片</p></section>}</>}
  </div><footer className="action-footer">{readOnly ? <div className="resolved-notice">分享页面仅供查看</div> : resolved ? <div className="resolved-notice">{archived ? '该异常已归档' : '✓ 该异常已完成处理'}</div> : issue.issueStatus === 'OPEN' ? <button className="primary-button" disabled={busy} onClick={() => void run(() => api.acknowledge(issue.id))}>{busy ? '正在提交…' : '✋ 确认处理'}</button> : <button className="primary-button mint" disabled={busy || !solution.trim()} onClick={() => void run(() => api.resolve(issue.id, solution.trim(), allPhotos, pestFormulas.find(formula=>formula.id===formulaId)))}>{busy ? '正在提交…' : '✓ 提交处理结果'}</button>}</footer></main>;
}

function SectionTitle({ icon, title }: { icon: string; title: string }) { return <div className="section-title"><span>{icon}</span><h3>{title}</h3></div>; }
function Timeline({ active, title, meta, last }: { active: boolean; title: string; meta: string; last?: boolean }) { return <div className="timeline-row"><div className="rail"><i className={active ? 'active' : ''} />{!last && <b />}</div><div><strong>{title}</strong><p>{meta}</p></div></div>; }
function StatePage({ loading, icon, title, message, action }: { loading?: boolean; icon?: string; title: string; message: string; action?: React.ReactNode }) { return <main className="state-page"><div className={`state-icon ${loading ? 'spinner' : ''}`}>{loading ? null : icon === 'warning' ? '!' : <img src="/yarden-brand-logo.png" alt="御花园" />}</div><h1>{title}</h1><p>{message}</p>{action}</main>; }
