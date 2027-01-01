import {island} from '../generations/life.mjs'
import {step,route,roll,checkFood,dayOf} from '../residents.mjs'
import {calendar} from '../routes.mjs'
import {COST,LABOR,SHED,checkWood} from '../winter.mjs'

export const ROUNDS=10, FORK=4, SPAN=80
export const control={id:0,site:5}
export function start(seed=701){
  const w=island(seed,false)
  for(const p of w.residents){
    p.pos=w.map.camp
    p.skill=3;p.sight=3
    p.diary=[]
  }
  return w
}
const paths=(w,water=w.water)=>[...w.map.fruit,...w.map.wood,w.winter.site].map(cell=>route(w,w.map.camp,cell,water))
export function observe(w,p,hint=null){
  if(!p.alive)return null
  const s=w.winter
  return {id:p.id+1,round:w.tick/SPAN+1,food:p.bag,miss:p.miss,store:w.basket,capacity:s.capacity,
    wood:s.stock,labor:s.work,built:Boolean(s.built),
    others:w.residents.filter(q=>q!==p&&q.alive).map(q=>[q.id+1,q.bag]),
    distances:paths(w).map(path=>path.length-1),
    history:p.diary.slice(-3).map(e=>[e.intent,e.transfer,e.act,e.feedback]),
    light:hint?.id===p.id?hint.site+1:null}
}
export function parse(raw){
  const m=typeof raw==='string'&&/^([^|｜\n]{1,60})[|｜](无|存|给[1-8])[|｜](采[1-6]|木[1-3]|建|休)$/u.exec(raw.trim().replace(/[ \t]/g,''))
  return m?{intent:m[1],transfer:m[2],act:m[3]}:null
}
const priority=(w,live,domain)=>live.slice().sort((a,b)=>
  roll(w.map.seed,domain,a.id,w.tick)-roll(w.map.seed,domain,b.id,w.tick)||a.id-b.id)

function exchange(w,live,events,slots){
  // All offers use pre-round food. Receiving cannot fund another gift in this turn.
  for(const p of priority(w,live,711)){
    const e=events[p.id],x=e.transfer
    if(slots)slots[p.id]=w.basket<w.winter.capacity
    if(x==='无')continue
    if(!e.before){e.note='无粮可分';continue}
    if(x==='存'){
      if(w.basket>=w.winter.capacity){e.note='仓满';continue}
      p.bag--;w.basket++;p.delivered++;e.note='已存1'
    }else{
      const q=w.residents[+x[1]-1]
      if(!q?.alive||p===q||q.bag>=4){e.note='无法交给对方';continue}
      p.bag--;p.given++;q.bag++;q.received++;w.shares++
      events[q.id].gifts.push(p.id+1)
      e.note='已给'+(q.id+1)+'号1份'
    }
    e.paid=true
  }
}

function work(w,p,e){
  const site=+e.act[1]-1,s=w.winter
  if(e.act[0]==='采'){
    const count=Math.min(2,w.stock[site],4-p.bag)
    w.stock[site]-=count;p.bag+=count;p.picked+=count
    if(count&&!w.stock[site])w.empty[site]=true
    e.got=count
    e.result=count?'采到'+count+'份':p.bag===4?'背包满':'扑空'
  }else if(e.act[0]==='木'){
    if(s.built||s.stock>=COST)e.result='木材已够'
    else if(p.bag>=4)e.result='背包满'
    else if(s.wood[site]){s.wood[site]--;p.job.wood++;e.result='运木中'}
    else e.result='无木可取'
  }else{
    if(s.built||s.stock<COST){e.result=s.built?'已建好':'木料不够';return}
    e.got=Math.min(8,LABOR-s.work)
    s.work+=e.got;p.job.labor+=e.got
    e.result='施工'+e.got
    if(s.work===LABOR){s.stock-=COST;s.consumed=COST;s.capacity+=SHED;s.built=w.tick}
  }
}
function travel(w,p,e,path,n){
  const d=path.length-1,duration=e.act==='建'?8:6
  if(d<0||d*2+duration>=SPAN){e.result='无法按时往返';return}
  const back=n-d-duration
  if(n<=d)p.pos=path[n]
  if(back===0)work(w,p,e)
  if(back>0&&back<=d)p.pos=path[d-back]
  if(back===d&&p.job.wood){
    const s=w.winter
    p.job.wood--
    if(!s.built&&s.stock<COST){s.stock++;p.job.timber++;e.got=1;e.result='送回1木'}
    else{s.drops[p.pos]=(s.drops[p.pos]??0)+1;e.result='木料已够，放在营地'}
  }
}
export function play(w,replies){
  if(w.tick>=ROUNDS*SPAN)throw Error('非法轮次')
  return playRound(w,replies)
}
// Routes must reflect the upcoming dawn even when the ford closes overnight.
export function playRound(w,replies,fruitOffset=0,deferMeal,slots){
  if(w.end||w.tick%SPAN||replies.length!==8||![0,SPAN].includes(fruitOffset))throw Error('非法轮次')
  const pathsNow=paths(w,calendar(dayOf(w.tick+1)))
  const events=w.residents.map(p=>{
    if(!p.alive)return null
    const a=parse(replies[p.id])
    const i=a?.act[0]==='采'?+a.act[1]-1:a?.act[0]==='木'?5+(+a.act[1]):a?.act==='建'?9:null
    return {...(a??{intent:'',act:'',transfer:'无'}),before:p.bag,gifts:[],paid:false,note:'',
      got:0,result:!a?'指令无效':i===null?'留在营地':'',path:i}
  })
  const live=w.residents.filter(p=>p.alive)
  exchange(w,live,events,slots)
  const busy=new Set(live.map(p=>p.id))
  // The original engine owns dawn, replenishment, meals, deaths and ledgers.
  // Mark everyone occupied so the legacy planner cannot add trips or gifts.
  for(let n=1;n<=SPAN;n++)step(w,undefined,undefined,()=>{
    for(const p of priority(w,live,712)){
      const e=events[p.id]
      if(e.path!==null)travel(w,p,e,pathsNow[e.path],n)
    }
    return busy
  },fruitOffset,deferMeal)
  for(const p of live){
    if(p.pos!==w.map.camp||p.job.wood)throw Error('行程未闭合')
    const e=events[p.id]
    e.food=p.bag;e.miss=p.miss;e.alive=p.alive
    e.feedback=[e.note,...e.gifts.map(id=>'收到'+id+'号1份'),e.result,p.alive?(p.miss?'漏餐':'吃上饭'):'离世','余粮'+p.bag].filter(Boolean).join('，')
    p.diary.push(e)
  }
  checkFood(w);checkWood(w)
  return events
}
