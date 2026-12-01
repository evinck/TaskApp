import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import TaskDialog from './TaskDialog';
import { age, diameter, urgency, type Status, type Task } from './model';
import { playTransition } from './effects';
import { useTaskFile } from './useTaskFile';
import './style.css';

const paths = {
  orbit: <><ellipse cx="12" cy="12" rx="11" ry="5.5" transform="rotate(-42 12 12)"/><circle cx="12" cy="12" r="7.3"/><circle cx="19.5" cy="5" r="2.5" fill="currentColor" stroke="none"/></>,
  sound: <><path d="m11 4-6 5H2v6h3l6 5z"/><path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></>,
  mute: <><path d="m11 4-6 5H2v6h3l6 5zM16 9l6 6m0-6-6 6"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  calendar: <><rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M7.5 3v5m9-5v5M4 11h16"/></>,
  idea: <><path d="M8.7 15.3a6 6 0 1 1 6.6 0c-1.1.8-1.2 1.7-1.2 2.7H10c0-1-.2-1.9-1.3-2.7ZM10 21h4"/></>,
  active: <path d="m13 2-9 12h7l-1 8 10-13h-8z"/>,
  done: <><circle cx="12" cy="12" r="9"/><path d="m8 12 2.6 2.6L16 9"/></>,
  collapseSides: <><rect x="2" y="4" width="20" height="16" rx="3"/><path d="m8 9-3 3 3 3m8-6 3 3-3 3"/></>,
  expandSides: <><rect x="2" y="4" width="20" height="16" rx="3"/><path d="m5 9 3 3-3 3m14-6-3 3 3 3"/></>,
  fold: <><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M15 4v16m-8-11 3 3-3 3"/></>,
  work: <><path d="m4 16-1 5 5-1L20 8l-4-4zM13.5 6.5l4 4"/></>,
  wait: <><path d="M6 3h12M6 21h12M7 4c0 5 1 5 5 8-4 3-5 3-5 8m10-16c0 5-1 5-5 8 4 3 5 3 5 8"/></>,
  size: <><circle cx="7" cy="15" r="4"/><circle cx="16" cy="9" r="6"/></>,
  deadline: <><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5.5" opacity=".5"/></>,
  spark: <><path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
};
function Icon({name, size = 18}: {name:keyof typeof paths; size?:number}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

type Spot = {x:number; y:number; d:number};
// Keep a little winding movement in the layout, while reserving room for each orbit.
function place(tasks:Task[], width:number, height:number):Spot[] {
  const spots:Spot[] = [];
  const padding = 12;
  const anchors = [.28,.82,.15,.73,.43,.77,.26];
  const stagger = tasks.length <= 4 ? Math.min(120, Math.max(48, (height - 155) / tasks.length)) : 0;
  for (const [i,t] of tasks.entries()) {
    const d = Math.min(diameter(t.importance), Math.max(48,width-2*padding));
    const radius = d/2;
    const left = padding+radius, right = Math.max(left,width-left);
    const preferred = left+(right-left)*anchors[i%anchors.length];
    let best:Spot = {x:preferred,y:Infinity,d};
    let bestScore = Infinity;
    const previous = [...spots].sort((a,b)=>a.y-b.y);
    for(let n=0;n<=22;n++) {
      const x = left+(right-left)*n/22;
      let y = radius+padding+9+i*stagger;
      for(const s of previous) {
        const distance = radius+s.d/2+20;
        if (Math.abs(x-s.x)<distance) {
          const dy = Math.sqrt(distance**2-(x-s.x)**2);
          if(y>s.y-dy-0.01 && y<s.y+dy) y=s.y+dy;
        }
      }
      const score=y+Math.abs(x-preferred)*.55;
      if(score<bestScore) { bestScore=score; best={x,y,d}; }
    }
    spots.push(best);
  }
  return spots;
}

type Layout = Record<string,Spot>;
type Saved = {width:number; spots:Layout};
type Drag = {task:Task;x:number;y:number;over:Status|null;layout?:Saved};

// Place the held circle first. Each neighbour keeps its centre when possible;
// otherwise choose the closest free point, including space below the viewport.
function arrange(tasks:Task[], width:number, height:number, saved?:Saved, held?:{id:string;x:number;y:number}):Layout {
  const defaults=place(tasks,width,height);
  const occupied:Spot[]=[];
  const layout:Layout={};
  const order=tasks.map((task,index)=>({task,index}));
  if(held)order.sort((a,b)=>Number(b.task.id===held.id)-Number(a.task.id===held.id));
  for(const {task,index} of order){
    const fallback=defaults[index], d=fallback.d, margin=d/2+12;
    const old=saved?.spots[task.id];
    const preferred=held?.id===task.id ? held : old && saved ? {x:old.x*width/saved.width,y:old.y} : fallback;
    const right=Math.max(margin,width-margin);
    const x0=Math.max(margin,Math.min(right,preferred.x));
    const y0=Math.max(margin,preferred.y);
    let best={x:x0,y:y0,d}, cost=Infinity;
    const candidates=[x0,...Array.from({length:41},(_,i)=>margin+(right-margin)*i/40)];
    for(const x of candidates){
      if((x-x0)**2>=cost)continue;
      const intervals=occupied.flatMap(other=>{
        const gap=(other.d+d)/2+20;
        const square=gap**2-(x-other.x)**2;
        return square>0 ? [[other.y-Math.sqrt(square),other.y+Math.sqrt(square)]] : [];
      }).sort((a,b)=>a[0]-b[0]);
      let low=margin;
      const consider=(y:number)=>{
        const score=(x-x0)**2+(y-y0)**2;
        if(score<cost){cost=score;best={x,y,d};}
      };
      for(const [start,end] of intervals){
        if(start>=low)consider(Math.min(start,Math.max(low,y0)));
        low=Math.max(low,end);
      }
      consider(Math.max(low,y0));
      if(cost===0)break;
    }
    occupied.push(best);
    layout[task.id]=best;
  }
  return layout;
}

type FieldProps = {status:Status;tasks:Task[];now:number;drag:Drag|null;saved?:Saved;onOpen:(task:Task)=>void;onDoubleOpen:(task:Task)=>void;onStart:(e:React.PointerEvent<HTMLButtonElement>,task:Task)=>void};
function Field({status,tasks,now,drag,saved,onOpen,onDoubleOpen,onStart}:FieldProps) {
  const surface=useRef<HTMLDivElement>(null);
  const [bounds,setBounds]=useState({width:0,height:0});
  useLayoutEffect(()=>{
    const el=surface.current!;
    const measure=()=>setBounds({width:el.clientWidth,height:el.clientHeight});
    const observer=new ResizeObserver(measure);
    measure();
    observer.observe(el);
    return ()=>observer.disconnect();
  },[]);
  const preview=drag?.over===status ? drag.layout : undefined;
  const items=preview && drag && drag.task.status!==status ? [...tasks,drag.task] : tasks;
  const spots=preview?.spots ?? arrange(tasks,bounds.width,bounds.height,saved);
  const height=Math.max(0,...Object.values(spots).map(s=>s.y+s.d/2+12));
  return <div ref={surface} data-zone={status} className={'field '+(drag?.over===status?'over':'')} role="group" aria-label={names[status]}>
    {bounds.width>0 && <div className="field-content" style={{height}}>
      {items.map((t,i)=>{
        const s=spots[t.id], alert=urgency(t,now);
        const style={'--bubble':t.color,'--ring':alert.label?'hsl(4 74% '+(70-alert.level*23)+'%)':undefined,'--delay':(-i*1.7)+'s',
          width:s.d,height:s.d,left:s.x-s.d/2,top:s.y-s.d/2} as React.CSSProperties;
        return <div className={'orb-slot '+(drag?.task.id===t.id && !preview?'lifted':'')} key={t.id} style={style}>
          <button className={'orb '+status+(alert.label?' urgent':'')} data-task={t.status===status?t.id:undefined} title="Double-click to edit" aria-label={t.title+', '+names[status]+', '+age(t,now)+(alert.label?', '+alert.label:'')} onPointerDown={e=>onStart(e,t)} onDoubleClick={()=>onDoubleOpen(t)} onClick={e=>{if(e.detail===0)onOpen(t);}}>
            <span className="orb-face">
            {status==='done' && <span className="orb-check">✓</span>}
            <span className="orb-title">{t.title}</span>
            <span className="orb-age">{age(t,now)}</span>
            {alert.label && <span className="orb-alert">{alert.label}</span>}
            </span>
          </button>
        </div>;
      })}
    </div>}
    {!items.length && <div className="empty">No tasks</div>}
  </div>;
}

const names:Record<Status,string>={maybe:'To evaluate',working:'Working',waiting:'Waiting',done:'Finished'};
function App(){
  const [tasks,setTasks]=useState<Task[]>([]);
  const [now,setNow]=useState(Date.now);
  const [editing,setEditing]=useState<Task|null|undefined>(undefined);
  const [sound,setSound]=useState(true), [folded,setFolded]=useState(false);
  const [ideasFolded,setIdeasFolded]=useState(false);
  const sidesVisible = !ideasFolded || !folded;
  const sideAction = sidesVisible ? 'Collapse Maybe/New and Completed' : 'Expand Maybe/New and Completed';
  function toggleSides() {
    setIdeasFolded(sidesVisible);
    setFolded(sidesVisible);
  }
  const ideasButton=useRef<HTMLButtonElement>(null);
  const [drag,setDrag]=useState<Drag|null>(null);
  const [layouts,setLayouts]=useState<Partial<Record<Status,Saved>>>({});
  const taskFile=useTaskFile(tasks,loaded=>{
    cleanupDrag.current();
    setTasks(loaded);setLayouts({});setEditing(undefined);setCelebration(null);setNow(Date.now());
  });
  const [celebration,setCelebration]=useState<{title:string;key:number}|null>(null);
  const suppressClick=useRef(false);
  const cleanupDrag=useRef<()=>void>(()=>{});
  const addButton=useRef<HTMLButtonElement>(null);
  const foldButton=useRef<HTMLButtonElement>(null);
  const origin=useRef<HTMLElement|null>(null);
  const restoreFocus=useRef<{task:Task|null}|null>(null);
  useLayoutEffect(()=>{
    if(editing!==undefined || !restoreFocus.current)return;
    const {task}=restoreFocus.current;
    restoreFocus.current=null;
    const button=task && (task.status==='done' && folded ? foldButton.current : task.status==='maybe' && ideasFolded ? ideasButton.current : document.querySelector<HTMLButtonElement>('[data-task="'+CSS.escape(task.id)+'"]'));
    (button || (origin.current?.isConnected && origin.current) || addButton.current)?.focus();
  },[editing,folded,ideasFolded]);
  useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),1000);return ()=>{clearInterval(id);cleanupDrag.current();};},[]);
  useEffect(()=>{if(!celebration)return;const id=setTimeout(()=>setCelebration(null),4500);return ()=>clearTimeout(id);},[celebration]);
  function apply(updated:Task) {
    const previous=tasks.find(t=>t.id===updated.id);
    setTasks(all=>previous?all.map(t=>t.id===updated.id?updated:t):[...all,updated]);
    if((previous && previous.status!==updated.status)||(!previous && updated.status==='done')){
      const completed=updated.status==='done';
      if(sound)playTransition(completed);
      if(completed)setCelebration({title:updated.title,key:performance.now()});
    }
    setNow(Date.now());
  }
  function open(task:Task|null) {
    origin.current=document.activeElement as HTMLElement;
    setEditing(task);
  }
  function close(updated?:Task){
    restoreFocus.current={task:updated??editing??null};
    setEditing(undefined);
  }
  function start(e:React.PointerEvent<HTMLButtonElement>,task:Task){
    if(e.button!==0 || !e.isPrimary)return;
    cleanupDrag.current();
    suppressClick.current=false;
    const btn=e.currentTarget, id=e.pointerId,x=e.clientX,y=e.clientY;
    const rect=btn.getBoundingClientRect();
    const offset={x:x-rect.left-rect.width/2,y:y-rect.top-rect.height/2};
    let moving=false;
    btn.setPointerCapture(id);
    const zone=(x:number,y:number)=>document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-zone]')?.dataset.zone as Status|undefined;
    function previewAt(p:PointerEvent):Drag {
      const over=zone(p.clientX,p.clientY)??null;
      const result:Drag={task,x:p.clientX,y:p.clientY,over};
      const el=over && document.querySelector<HTMLElement>('.field[data-zone="'+over+'"]');
      if(!el || !over)return result;
      const box=el.getBoundingClientRect();
      const members=tasks.filter(t=>t.status===over || t.id===task.id);
      result.layout={width:el.clientWidth,spots:arrange(members,el.clientWidth,el.clientHeight,layouts[over],{
        id:task.id,x:p.clientX-box.left-offset.x,y:p.clientY-box.top+el.scrollTop-offset.y
      })};
      return result;
    }
    const move=(p:PointerEvent)=>{
      if(p.pointerId!==id)return;
      if(!moving && Math.hypot(p.clientX-x,p.clientY-y)<6)return;
      moving=true;
      setDrag(previewAt(p));
    };
    const clean=()=>{
      btn.removeEventListener('pointermove',move);btn.removeEventListener('pointerup',up);
      btn.removeEventListener('lostpointercapture',cancel);btn.removeEventListener('pointercancel',cancel);
      window.removeEventListener('blur',cancel);window.removeEventListener('keydown',key);
      if(btn.hasPointerCapture(id))btn.releasePointerCapture(id);
      setDrag(null);cleanupDrag.current=()=>{};
      if(moving){suppressClick.current=true;setTimeout(()=>{suppressClick.current=false;},0);}
    };
    const cancel=()=>clean();
    const key=(event:KeyboardEvent)=>{if(event.key==='Escape')clean();};
    const up=(p:PointerEvent)=>{
      if(p.pointerId!==id)return;
      const drop=moving ? previewAt(p) : null;
      const target=drop?.over;
      if(target && drop?.layout)setLayouts(previous=>({...previous,[target]:drop.layout}));
      clean();
      if(moving && target && target!==task.status)apply({...task,status:target});
    };
    btn.addEventListener('pointermove',move);btn.addEventListener('pointerup',up);
    btn.addEventListener('pointercancel',cancel);btn.addEventListener('lostpointercapture',cancel);
    window.addEventListener('blur',cancel);window.addEventListener('keydown',key);
    cleanupDrag.current=clean;
  }
  const byStatus=(s:Status)=>tasks.filter(t=>t.status===s);
  const count=(s:Status)=>byStatus(s).length;
  const field=(s:Status)=><Field status={s} tasks={byStatus(s)} now={now} drag={drag} saved={layouts[s]} onStart={start} onOpen={open} onDoubleOpen={task=>{if(!suppressClick.current)open(task);}}/>;
  const dragged=drag?.task;
  const date=new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(now);
  return <div className="shell">
    <header className="mast"><div className="brand"><span className="brandmark"><Icon name="orbit" size={28}/></span>Orbite</div><span className="mast-divider"/><span className="workspace">Personal workspace</span>
      <button className={'sound '+(!sound?'muted':'')} onClick={()=>setSound(!sound)} aria-pressed={sound}><Icon name={sound?'sound':'mute'} size={16}/>{sound?'Sound on':'Sound off'}</button>

    </header>
    <main>
      {taskFile.error && <div className="file-error" role="alert">{taskFile.error}</div>}
      <div ref={element=>element?.toggleAttribute('inert', !taskFile.ready)} aria-busy={!taskFile.ready}>
      <div className="intro"><div><div className="date"><Icon name="calendar" size={14}/>{date}</div><p className="summary">{tasks.length} {tasks.length===1?'task':'tasks'} <span>·</span> {count('working')+count('waiting')} active <span>·</span> {count('done')} completed</p></div>
        <button className="new" ref={addButton} onClick={()=>open(null)}><Icon name="plus" size={18}/> New task</button>
      </div>
      <div className={'board '+(folded?'folded':'')+(ideasFolded?' ideas-folded':'')+(drag?' dragging':'')}>
        <section className={'panel ideas '+(drag?.over==='maybe'?'over':'')} data-zone="maybe" id="maybe-panel"><div className="panel-head"><span className="panel-icon"><Icon name="idea"/></span><h2>Maybe/New</h2><span className="count">{count('maybe')}</span>{!ideasFolded && <button className="tool" aria-label="Add a task to Maybe/New" onClick={()=>open(null)}><Icon name="plus" size={17}/></button>}
          <button ref={ideasButton} className="tool ideas-toggle" aria-expanded={!ideasFolded} aria-label={ideasFolded?'Expand Maybe/New':'Collapse Maybe/New'} onClick={()=>setIdeasFolded(v=>!v)}><Icon name="fold" size={17}/></button></div>
          {!ideasFolded && <><div className="subhead"><i className="dot"/>To evaluate</div>{field('maybe')}</>}</section>
        <section className="panel active-panel"><div className="panel-head"><span className="panel-icon"><Icon name="active"/></span><h2>Active</h2><span className="count">{count('working')+count('waiting')}</span>
          <button className="tool" type="button" title={sideAction} aria-label={sideAction} aria-controls="maybe-panel completed-panel" aria-expanded={sidesVisible} onClick={toggleSides}>
            <Icon name={sidesVisible?'collapseSides':'expandSides'} size={18}/>
          </button></div>
          <div className="active-fields">{(['working','waiting'] as const).map(s=><div className={'lane '+s} key={s} data-zone={s}><div className="subhead"><Icon name={s==='working'?'work':'wait'} size={14}/>{names[s]}<span className="lane-count">{count(s)}</span></div>{field(s)}</div>)}</div>
        </section>
        <section className={'panel completed '+(drag?.over==='done'?'over':'')} data-zone="done" id="completed-panel"><div className="panel-head"><span className="panel-icon"><Icon name="done"/></span><h2>Completed</h2><span className="count">{count('done')}</span><button ref={foldButton} className="tool" aria-expanded={!folded} aria-label={folded?'Expand Completed':'Collapse Completed'} onClick={()=>setFolded(v=>!v)}><Icon name="fold" size={17}/></button></div>
        {!folded && <><div className="subhead"><i className="dot"/>Finished</div>{field('done')}</>}</section>
      </div>
      <footer><div className="legend"><span><Icon name="size" size={16}/>Size <b>=</b> importance</span><span><Icon name="deadline" size={16}/>Red outline <b>=</b> deadline approaching</span></div><span className={'local '+(taskFile.dirty?'unsaved':'')} role="status"><i/>{taskFile.status}</span></footer>
      </div>
    </main>
    {drag && dragged && !drag.layout && <div className="drag-ghost" style={{left:drag.x,top:drag.y,width:diameter(dragged.importance),height:diameter(dragged.importance),background:dragged.color}}>{dragged.title}</div>}
    {editing!==undefined && <TaskDialog key={editing?.id??'new'} task={editing} onClose={()=>close()} onSave={t=>{apply(t);close(t);}}/>}
    {celebration && <div key={celebration.key} className="celebration" role="status"><span className="burst" aria-hidden="true">{Array.from({length:16},(_,i)=><i key={i} style={{'--ray':i*22.5+'deg','--ink':['#ef9f62','#af94e2','#7bc2a9'][i%3]} as React.CSSProperties}/>)}</span><Icon name="spark" size={25}/><div><strong>{celebration.title} · Completed!</strong><p>Take a moment to enjoy this accomplishment.</p></div><button aria-label="Dismiss celebration" onClick={()=>setCelebration(null)}><Icon name="close" size={16}/></button></div>}
  </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
