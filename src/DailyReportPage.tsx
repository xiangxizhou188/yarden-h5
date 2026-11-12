import { batchDisplayNumber } from '../../src/utils/batch-display-number';
import { useEffect, useState } from 'react';
import './daily-report.css';

type Item = {
  id: number;
  title: string;
  category: 'TASK' | 'NODE' | 'ISSUE' | 'DEVIATION';
  at: string;
  result: string;
  targets: { roomName: string | null; batchName: string }[];
};
type Report = { date: string; facility: string; items: Item[] };
const time = new Intl.DateTimeFormat('zh-CN', { timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

function Rooms({ items }: { items: Item[] }) {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    for (const room of new Set(item.targets.map(target => target.roomName || '未标明房间'))) {
      const rows = groups.get(room) || [];
      rows.push(item);
      groups.set(room, rows);
    }
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b, 'zh-CN', { numeric: true })).map(([room, rows]) => (
    <section className="daily-report-card" key={room}>
      <h3>{room}</h3>
      <ul>{rows.map(item => <li key={item.id}>
        <time dateTime={item.at}>{time.format(new Date(item.at))}</time>
        <div><strong>{item.title}</strong><p>{[...new Set(item.targets.filter(target => (target.roomName || '未标明房间') === room).map(target => batchDisplayNumber(target.batchName)))].join('、')} · {item.result}</p></div>
      </li>)}</ul>
    </section>
  ));
}

export function DailyReportPage({ token }: { token: string }) {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/daily-report-shares/${encodeURIComponent(token)}`, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error(response.status === 404 ? '日报分享已失效或被撤销' : '日报暂时无法加载，请刷新重试');
        const envelope = await response.json();
        if (!envelope.success || !envelope.data) throw new Error('日报暂时无法加载，请刷新重试');
        setReport(envelope.data);
      })
      .catch(reason => { if (!controller.signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [token]);
  const exceptions = report?.items.filter(item => item.category === 'ISSUE' || item.category === 'DEVIATION') || [];
  const completed = report?.items.filter(item => item.category !== 'ISSUE' && item.category !== 'DEVIATION') || [];
  const roomCount = new Set(report?.items.flatMap(item => item.targets.map(target => target.roomName).filter(Boolean))).size;
  return <main className="daily-report">
    <header><p>Yarden · 种植交班</p><h1>每日种植报告</h1>{report && <p>{report.date} · {report.facility} · 全园区</p>}</header>
    {!report ? <section className="daily-report-card" role={error ? 'alert' : 'status'}>{error || '正在加载日报…'}</section> : <>
      <section className="daily-report-card daily-report-overview" aria-label="当日概览">
        <div><strong>{report.items.length}</strong><span>已发生事件</span></div>
        <div><strong>{roomCount}</strong><span>涉及房间</span></div>
        <div><strong>{exceptions.length}</strong><span>异常与异动</span></div>
      </section>
      {!!completed.length && <section className="daily-report-section"><h2>各房间事项</h2><Rooms items={completed} /></section>}
      {!!exceptions.length && <section className="daily-report-section"><h2>异常与异动</h2><Rooms items={exceptions} /></section>}
      <footer>发布时的日报快照 · 时间为洛杉矶当地时间</footer>
    </>}
  </main>;
}
