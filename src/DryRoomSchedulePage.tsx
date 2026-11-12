import { useEffect, useState } from 'react';
import { request } from './api';
import './dry-room-schedule.css';
export type DryShare = { facilityName: string; rooms: { id: string; name: string; capacity: number }[]; entries: { id: string; sourceRoomName: string; dryRoomId: string | null; status: string; plantCount: number; startDate: string; trimmingStartDate: string; trimmingDays: number; releaseDate: string; occupiedDays: number; waitDays: number; usedBackup: boolean; conflict?: string; roomAvailability?: { dryRoomName: string; sourceRoomNames: string[]; availableDate: string | null }[] }[] };
const date = (value: string) => `${Number(value.slice(5,7))}/${Number(value.slice(8,10))}`;
export function DryRoomSchedulePage({ token }: { token: string }) {
 const [plan,setPlan] = useState<DryShare | null>(null);
 const [error,setError] = useState('');
 const [selected,setSelected] = useState(() => new URLSearchParams(location.search).get('room') || '');
 useEffect(() => {
  let active=true;
  const load=async()=>{try { const data=await request<DryShare>(`/api/dry-room-shares/${encodeURIComponent(token)}`);if(active){setPlan(data);setError('');} } catch(e){if(active){setPlan(null);setError(e instanceof Error?e.message:'排期加载失败');}}};
  void load();const timer=setInterval(()=>void load(),60000);return()=>{active=false;clearInterval(timer);};
 },[token]);
 const room=plan?.rooms.find(r=>r.id===selected)||plan?.rooms[0];
 const options=plan?.rooms.slice(0,4)||[];
 const index=options.findIndex(r=>r.id===room?.id);
 const entries=plan?.entries.filter(e=>e.dryRoomId===room?.id)||[];
 return <main className="dry-share"><header><h1>干房排期表</h1>{plan?<p>{plan.facilityName} · 收获、剪花与干房释放计划</p>:null}</header>
  {error?<section className="dry-card" role="alert">{error}</section>:!plan?<p>正在加载排期…</p>:<>
   {options.length?<div className="dry-segments-frame"><div className="dry-segments" role="tablist" aria-label="干房筛选"><span className="dry-slider" aria-hidden="true" style={{width:`${100/options.length}%`,transform:`translateX(${Math.max(0,index)*100}%)`}} />{options.map(r=><button key={r.id} role="tab" aria-selected={r.id===room?.id} onClick={()=>setSelected(r.id)}>{r.name}</button>)}</div></div>:null}
   {room?<section className="dry-card"><h2>{room.name} · 容量 {room.capacity} 株</h2>{entries.length?<div className="dry-table-scroll"><table><thead><tr>{['房间','入干房','出干房','剪花','剪花天数','占用时长'].map(label=><th key={label}>{label}</th>)}</tr></thead><tbody>{entries.map(e=><tr key={e.id}><td>{e.sourceRoomName}<small>{e.plantCount} 株</small></td><td>{date(e.startDate)}</td><td>{date(e.releaseDate)}</td><td>{date(e.trimmingStartDate)}</td><td>{e.trimmingDays} 天</td><td>{e.occupiedDays} 天{e.waitDays?<small>等待 {e.waitDays} 天</small>:null}</td></tr>)}</tbody></table></div>:<p>暂无占用或计划</p>}</section>:<section className="dry-card">暂无干房</section>}
   {plan.entries.filter(e=>e.conflict).map(e=><section key={e.id} className="dry-card dry-conflict">
    <div className="dry-conflict-heading"><h2>{e.sourceRoomName} · 待安排</h2></div>
    <div className="dry-harvest-badge"><span>{date(e.startDate)} 收获 · {e.plantCount} 株</span></div>
    <div className="dry-conflict-divider" />
    {e.roomAvailability?.map(r=><div className="dry-availability" key={r.dryRoomName}>
     <div className="dry-room-identity"><strong>{r.dryRoomName}</strong></div>
     <div className="dry-occupants"><p>占用房间</p><strong>{r.sourceRoomNames.join('、') || '无'}</strong></div>
     <div className="dry-available-date"><div><p>最近可用日期</p><strong className={r.availableDate?'dry-available-value':'dry-unavailable-value'}>{r.availableDate?date(r.availableDate):'容量不足'}</strong></div></div>
    </div>)}
   </section>)}
  </>}
 </main>;
}
