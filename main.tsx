import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import TaskDialog from './TaskDialog';
import { age, diameter, makeDemo, urgency, type Status, type Task } from './model';
import { playTransition } from './effects';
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
  const padding = 9;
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
        const distance = radius+s.d/2+12;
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

type Drag = {id:string;x:number;y:number;over:Status|null};
type FieldProps = {status:Status;tasks:Task[];now:number;drag:Drag|null;onOpen:(task:Task)=>void;onStart:(e:React.PointerEvent<HTMLButtonElement>,task:Task)=>void};
function Field({status,tasks,now,drag,onOpen,onStart}:FieldProps) {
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
  const spots=place(tasks,bounds.width,bounds.height);
  const height=Math.max(0,...spots.map(s=>s.y+s.d/2+12));
  return <div ref={surface} data-zone={status} className={'field '+(drag?.over===status?'over':'')} role="group" aria-label={names[status]}>
    {bounds.width>0 && <div className="field-content" style={{height}}>
      {tasks.map((t,i)=>{
        const s=spots[i], alert=urgency(t,now);
        const style={'--bubble':t.color,'--ring':alert.label?'hsl(4 74% '+(70-alert.level*23)+'%)':undefined,'--delay':(-i*1.7)+'s',
          width:s.d,height:s.d,left:s.x-s.d/2,top:s.y-s.d/2} as React.CSSProperties;
        return <div className={'orb-slot '+(drag?.id===t.id?'lifted':'')} key={t.id} style={style}>
          <button className={'orb '+status+(alert.label?' urgent':'')} data-task={t.id} aria-label={t.title+', '+names[status]+', '+age(t,now)+(alert.label?', '+alert.label:'')} onPointerDown={e=>onStart(e,t)} onClick={()=>onOpen(t)}>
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
    {!tasks.length && <div className="empty">Aucune tâche</div>}
  </div>;
}

const names:Record<Status,string>={maybe:'À évaluer',working:'En cours',waiting:'En attente',done:'Terminées'};
function App(){
  const [tasks,setTasks]=useState(()=>makeDemo(Date.now()));
  const [now,setNow]=useState(Date.now);
  const [editing,setEditing]=useState<Task|null|undefined>(undefined);
  const [sound,setSound]=useState(true), [folded,setFolded]=useState(false);
  const [drag,setDrag]=useState<Drag|null>(null);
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
    const button=task && (task.status==='done' && folded ? foldButton.current : document.querySelector<HTMLButtonElement>('[data-task="'+CSS.escape(task.id)+'"]'));
    (button || (origin.current?.isConnected && origin.current) || addButton.current)?.focus();
  },[editing,folded]);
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
    if(suppressClick.current)return;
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
    let moving=false;
    btn.setPointerCapture(id);
    const zone=(x:number,y:number)=>document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-zone]')?.dataset.zone as Status|undefined;
    const move=(p:PointerEvent)=>{
      if(p.pointerId!==id)return;
      if(!moving && Math.hypot(p.clientX-x,p.clientY-y)<6)return;
      moving=true;
      setDrag({id:task.id,x:p.clientX,y:p.clientY,over:zone(p.clientX,p.clientY)??null});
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
      const target=zone(p.clientX,p.clientY);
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
  const field=(s:Status)=><Field status={s} tasks={byStatus(s)} now={now} drag={drag} onStart={start} onOpen={open}/>;
  const dragged=tasks.find(t=>t.id===drag?.id);
  const date=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(now);
  return <div className="shell">
    <header className="mast"><div className="brand"><span className="brandmark"><Icon name="orbit" size={28}/></span>Orbite</div><span className="mast-divider"/><span className="workspace">Espace personnel</span>
      <button className={'sound '+(!sound?'muted':'')} onClick={()=>setSound(!sound)} aria-pressed={sound}><Icon name={sound?'sound':'mute'} size={16}/>{sound?'Son activé':'Son coupé'}</button>
    </header>
    <main>
      <div className="intro"><div><div className="date"><Icon name="calendar" size={14}/>{date}</div><h1>Mon tableau</h1><p className="summary">{tasks.length} tâches <span>·</span> {count('working')+count('waiting')} actives <span>·</span> {count('done')} terminée{count('done')===1?'':'s'}</p></div>
        <button className="new" ref={addButton} onClick={()=>open(null)}><Icon name="plus" size={18}/> Nouvelle tâche</button>
      </div>
      <div className={'board '+(folded?'folded':'')+(drag?' dragging':'')}>
        <section className="panel ideas" data-zone="maybe"><div className="panel-head"><span className="panel-icon"><Icon name="idea"/></span><h2>Maybe</h2><span className="count">{count('maybe')}</span><button className="tool" aria-label="Créer une tâche à évaluer" onClick={()=>open(null)}><Icon name="plus" size={17}/></button></div>
          <div className="subhead"><i className="dot"/>À évaluer</div>{field('maybe')}</section>
        <section className="panel active-panel"><div className="panel-head"><span className="panel-icon"><Icon name="active"/></span><h2>Active</h2><span className="count">{count('working')+count('waiting')}</span></div>
          <div className="active-fields">{(['working','waiting'] as const).map(s=><div className={'lane '+s} key={s} data-zone={s}><div className="subhead"><Icon name={s==='working'?'work':'wait'} size={14}/>{names[s]}<span className="lane-count">{count(s)}</span></div>{field(s)}</div>)}</div>
        </section>
        <section className={'panel completed '+(drag?.over==='done'?'over':'')} data-zone="done"><div className="panel-head"><span className="panel-icon"><Icon name="done"/></span><h2>Done</h2><span className="count">{count('done')}</span><button ref={foldButton} className="tool" aria-expanded={!folded} aria-label={folded?'Déplier Done':'Replier Done'} onClick={()=>setFolded(v=>!v)}><Icon name="fold" size={17}/></button></div>
        {!folded && <><div className="subhead"><i className="dot"/>Terminées</div>{field('done')}</>}</section>
      </div>
      <footer><div className="legend"><span><Icon name="size" size={16}/>Taille <b>=</b> importance</span><span><Icon name="deadline" size={16}/>Contour rouge <b>=</b> échéance proche</span></div><span className="local"><i/>Session locale</span></footer>
    </main>
    {drag && dragged && <div className="drag-ghost" style={{left:drag.x,top:drag.y,width:diameter(dragged.importance),height:diameter(dragged.importance),background:dragged.color}}>{dragged.title}</div>}
    {editing!==undefined && <TaskDialog key={editing?.id??'new'} task={editing} onClose={()=>close()} onSave={t=>{apply(t);close(t);}}/>}
    {celebration && <div key={celebration.key} className="celebration" role="status"><span className="burst" aria-hidden="true">{Array.from({length:16},(_,i)=><i key={i} style={{'--ray':i*22.5+'deg','--ink':['#ef9f62','#af94e2','#7bc2a9'][i%3]} as React.CSSProperties}/>)}</span><Icon name="spark" size={25}/><div><strong>{celebration.title} · terminée !</strong><p>Prends un instant pour savourer cette réussite.</p></div><button aria-label="Fermer la célébration" onClick={()=>setCelebration(null)}><Icon name="close" size={16}/></button></div>}
  </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
