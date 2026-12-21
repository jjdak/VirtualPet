import {birth,person,names,roll,step,checkFood,DAY,YEAR} from '../residents.mjs'
import {winter,equip,abandon,checkWood} from '../winter.mjs'
import {distance} from '../routes.mjs'
import {generate} from '../world.mjs'

export const SEASON=6*DAY
export const stage=age=>age<5?'幼儿':age<12?'学徒':age<18?'少年':age<55?'成年':'长者'
const alive=w=>w.residents.filter(p=>p.alive)
const label='禾野竹知栖月雨岭初安溪澄桥暖夏秋松白林青舟灯柳风晨晴'
// Exclude direct relatives and shared ancestors within two generations.
export function related(w,a,b){
  const close=p=>p.parents.concat(p.parents.flatMap(i=>w.residents[i].parents))
  const family=new Set([a.id,...close(a)])
  return family.has(b.id)||close(b).some(i=>family.has(i))
}
function life(p,seed,age,parents,uid){
  const n=roll(seed,82,uid,0)
  Object.assign(p,{uid,key:'f'+p.id,parents,age,born:-age*YEAR,name:names[p.id]??label[n%label.length]+label[(n>>>10)%label.length],
    lifespan:62+roll(seed,80,uid,1)%20,died:null,cause:null,lastChild:-2*YEAR,
    generation:0,lessons:[],applied:0,firstUse:null,adultSkill:p.skill})
}
export function island(seed,teaching=true){
  const w=winter(birth(generate(seed)))
  w.life={teaching,lost:0,years:[],events:[],attempts:{},record:blank(),advice:[]}
  for(const p of w.residents)life(p,seed,18+roll(seed,81,p.id,0)%23,[],p.id)
  return w
}
const blank=()=>({births:0,starved:0,aged:0,taught:0,used:0})
function remember(w,type,p,fields={}){
  const l=w.life
  l.events.push({tick:w.tick,type,id:p.id,...fields})
  if(l.events.length>100)l.events.shift()
  if(type in l.record)l.record[type]++
}
function welcome(w,a,b){
  const id=w.residents.length,seed=w.map.seed
  const uid=roll(seed,85,a.uid,w.tick)^roll(seed,86,b.uid,w.tick)
  const p=person(seed,uid,w.map.camp)
  p.id=id
  equip(p)
  life(p,seed,0,[a.id,b.id],uid)
  p.key=[w.tick,a.uid,b.uid].join('/')
  p.born=w.tick
  p.generation=Math.max(a.generation,b.generation)+1
  p.bag=1;w.basket--
  p.mode='nursery'
  p.bonds=Array(id+1).fill(0)
  for(const r of w.residents)if(r.alive)r.bonds[id]=0
  for(const k of ['patience','curiosity','generosity'])p[k]=Math.round((a[k]+b[k]+2*p[k])/4)
  a.lastChild=b.lastChild=w.tick
  w.residents.push(p)
  remember(w,'births',p)
}
function meet(w,live){
  const l=w.life
  const near=live.filter(p=>distance(p.pos,w.map.camp)<=1)
  const adults=near.filter(p=>p.age>=18&&p.age<48&&!p.miss&&w.tick-p.lastChild>=2*YEAR)
  if(w.basket>=8){
    for(const [i,a] of adults.entries())for(const b of adults.slice(i+1)){
      if(w.basket<8||a.lastChild===w.tick||b.lastChild===w.tick||distance(a.pos,b.pos)>1)continue
      const key=a.id+'/'+b.id
      if(l.attempts[key]||related(w,a,b))continue
      l.attempts[key]=true
      if(roll(w.map.seed,87,Math.imul(a.uid,997)^b.uid,Math.floor((w.tick-1)/SEASON))%100<12)welcome(w,a,b)
    }
  }
  if(!l.teaching)return
  for(const p of near){
    if(p.age<2||p.age>=18||p.lessons.length>=3)continue
    const teachers=near.filter(q=>q.age>=18&&q.age>=p.age+12&&distance(p.pos,q.pos)<=1)
    const options=teachers.flatMap(q=>q.memory.flatMap((r,site)=>
      r.tries>=4&&r.hits/r.tries>=.5&&!p.lessons.some(t=>t.site===site)
        ?[{teacher:q.id,site,hits:r.hits,tries:r.tries}]:[]))
    options.sort((a,b)=>b.hits/b.tries-a.hits/a.tries)
    if(!options.length)continue
    const lesson={...options[0],tick:w.tick,initial:p.memory[options[0].site].tries}
    p.lessons.push(lesson)
    remember(w,'taught',p,lesson)
  }
}

function retire(w,p,cause){
  if(cause==='aged'){
    abandon(w,p)
    w.life.lost+=p.bag;p.bag=0
    p.mode='dead';p.goal=null;p.hint=null;p.alive=false
  }
  p.age=Math.floor((w.tick-p.born)/YEAR)
  p.died=w.tick;p.cause=cause
  p.bonds=[];p.outings=[];p.lastChange=null;p.last=null
  remember(w,cause,p)
}
function birthday(w,p){
  p.age++
  if(p.age>=p.lifespan){retire(w,p,'aged');return}
  if(p.age===5)p.mode='choose'
  if([5,12,18,55].includes(p.age)){
    p.skill=p.adultSkill+(p.age<12||p.age>=55?1:0)
    remember(w,'birthday',p,{age:p.age})
  }
}
const best=rows=>rows.reduce((a,b)=>a.score>b.score||a.score===b.score&&a.site<b.site?a:b)
export function applyLessons(p,rows){
  if(!rows.length||!p.lessons.length)return
  const prior=best(rows).site
  for(const lesson of p.lessons){
    const r=rows.find(x=>x.site===lesson.site)
    if(r)r.score+=Math.max(0,4-(r.tries-lesson.initial))*4
  }
  const site=best(rows).site
  if(prior!==site)return {prior,site,teacher:p.lessons.find(t=>t.site===site).teacher}
}

export function update(w){
  if(w.end)return
  const l=w.life
  const changes=[]
  step(w,undefined,(p,rows,t)=>{
    if(!rows.length)return
    for(const a of l.advice)if(a.id===p.id&&a.until>=t){
      const r=rows.find(x=>x.site===a.site)
      if(r)r.score+=a.weight
    }
    const choice=applyLessons(p,rows)
    if(choice)changes.push({p,choice})
  })
  for(const {p,choice} of changes){
    if(p.last?.tick!==w.tick||p.last.site!==choice.site)continue
    p.applied++
    p.firstUse??={...choice,tick:w.tick}
    remember(w,'used',p,choice)
  }
  if(w.tick%8!==0)return
  // Births occur at 8-step meetings, which need not coincide with meals.
  for(const p of w.residents){
    if(!p.alive&&p.died===null)retire(w,p,'starved')
    else if(p.alive&&(w.tick-p.born)%YEAR===0)birthday(w,p)
  }
  if(w.tick%80===0){
    l.advice=l.advice.filter(a=>a.until>w.tick)
  }
  if(w.tick%SEASON===8)l.attempts={}
  if(w.tick%DAY===0&&w.winter.days.length>24)w.winter.days.shift()
  if(!w.end)meet(w,alive(w))
  const n=alive(w).length
  w.end=n===0
  if(w.tick%YEAR===0||w.end){
    l.years.push({...l.record,tick:w.tick,count:n,basket:w.basket})
    l.record=blank()
  }
  checkFood(w);checkWood(w)
}
