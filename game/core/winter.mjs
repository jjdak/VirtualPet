import {distance} from './routes.mjs'

export const VERSION='island-g3-v1'
export const COST=8, LABOR=48, BASKET=24, SHED=48
const DAY=160
const day=t=>Math.ceil(t/DAY)
export const capacity=w=>w.winter?.capacity??BASKET
export function winter(w,{memory=true,fixed=0,penalty=true,omit=null}={}) {
  if(![0,BASKET,BASKET+SHED].includes(fixed) || w.tick || w.winter)throw Error('无效的开局')
  w.winter={memory,fixed,penalty,omit,capacity:fixed||BASKET,site:w.map.camp+2,
    wood:[4,4,4],grown:0,stock:0,work:0,consumed:0,drops:{},built:0,communal:0,
    firstDeposit:null,firstSpare:null,lastSpare:null,firstTimber:null,firstWork:null,
    pending:Array(6).fill(null),saved:0,taken:0,draws:0,blocked:0,peak:0,days:[]}
  for(const p of w.residents) equip(p)
  return w
}
export function equip(p){
  p.job={
    wood:0,known:[],source:0,attempts:0,timber:0,labor:0,visits:0,
    deposits:0,draws:0,post:0,refused:0,storeTries:0,storeFlips:0,workFlips:0,
    chances:0,spared:0,restraintFlips:0,protected:0,taken:0,
    outcomes:[{n:0,sum:0},{n:0,sum:0}],trials:Array(6).fill(null),last:null,
    lastStore:null,lastWork:null,lastFruit:null,offered:false,retryAfter:0}
}
export function dawn(w){
  const s=w.winter
  if(w.tick>1) for(let i=0;i<s.wood.length;i++) if(s.wood[i]<4){s.wood[i]++;s.grown++}
  for(let i=0;i<6;i++){
    const pending=s.pending[i]
    if(!pending)continue
    // Only the first decision on the same final berry is credited.
    const p=w.residents[pending.who]
    s.saved++;p.job.protected++
    pending.result='saved'
    s.pending[i]=null
  }
}
export function see(w,p){
  const j=p.job
  for(let i=0;i<3;i++)if(!j.known.includes(i) && distance(p.pos,w.map.wood[i])<=p.sight)j.known.push(i)
  // Personal evidence only. The next sighting may be late or follow another harvest.
  for(let i=0;i<6;i++){
    const trial=j.trials[i]
    if(!trial || day(w.tick)===trial.date)continue
    if(day(w.tick)>trial.date+1)j.trials[i]=null
    else if(p.memory[i].seen===w.tick && p.memory[i].source===p.id){
      const row=j.outcomes[trial.left?1:0]
      row.n++;row.sum+=p.memory[i].stock
      j.trials[i]=null
    }
  }
}
export function fruitBonus(p){
  const [cut,leave]=p.job.outcomes.map(v=>(2+v.sum)/(2+v.n))
  return Math.max(-40,Math.min(40,Math.round(24*(leave-cut))))
}
export function abandon(w,p){
  const s=w.winter
  if(p.job.wood){
    s.drops[p.pos]=(s.drops[p.pos]??0)+p.job.wood
    p.job.wood=0
  }
}
export function closeDay(w){
  const s=w.winter
  if(w.tick%DAY===0||w.end)s.days.push({tick:w.tick,alive:w.residents.filter(p=>p.alive).length,
    basket:w.basket,carried:w.residents.reduce((n,p)=>n+p.bag,0),field:w.stock.reduce((n,v)=>n+v,0),
    eaten:w.eaten,penalty:w.penalty,overflow:w.overflow,draws:s.draws,work:s.work})
}
export function checkWood(w){
  const s=w.winter
  const held=w.residents.reduce((n,p)=>n+p.job.wood,0)
  const dropped=Object.values(s.drops).reduce((n,v)=>n+v,0)
  if(held+dropped+s.stock+s.consumed+s.wood.reduce((a,b)=>a+b,0)!==12+s.grown ||
    s.stock<0 || s.stock>COST || s.work>LABOR || s.wood.some(v=>v<0||v>4) ||
    w.residents.some(p=>p.bag+p.job.wood>4 || p.job.wood<0) ||
    Boolean(s.built)!==(s.work===LABOR) || s.consumed!==(s.built?COST:0))
    throw Error('木料或施工记录异常 · '+w.tick)
}

export function actions({assign,roll,walk,route,note,home}){
  // Record the same opportunity twice, with and without learned evidence.
  function consider(w,p,kind,base,experience,domain,n) {
    const draw=roll(w.map.seed,domain,p.uid??p.id,n)%100
    const bonus=w.winter.memory && kind!==w.winter.omit?experience:0
    const yes=draw<base+bonus
    const changed=yes!==(draw<base)
    const j=p.job
    if(changed)j[kind+'Flips']++
    const record={tick:w.tick,kind,base,bonus,draw,yes,changed}
    j.last=record
    if(kind==='store')j.lastStore=record
    else if(kind==='work')j.lastWork=record
    else j.lastFruit=record
    return yes
  }
  function leave(w,p) {
    const s=w.winter,j=p.job,i=p.site
    if(w.stock[i]!==1)return false
    j.chances++
    // Compare what was available next day after taking or sparing. Neither the
    // island's growth rule nor other residents' future choices are accessible.
    const base=p.bag===0?0:Math.floor((p.patience+p.generosity)/5)+10*(p.bag-1)
    const spare=consider(w,p,'restraint',base,p.bag?fruitBonus(p):0,40,j.chances)
    j.trials[i]={date:day(w.tick),left:spare}
    if(!spare){
      if(s.pending[i]){
        const e=s.pending[i]
        e.result='taken';e.by=p.id;e.at=w.tick
        w.residents[e.who].job.taken++;s.taken++
        s.pending[i]=null
      }
      return false
    }
    j.spared++
    const e=note(w,'spare',p.id,{site:i,result:'pending'})
    if(!s.pending[i]){
      s.pending[i]=e
      s.firstSpare??=e
      s.lastSpare=e
    }else e.result='repeat'
    p.memory[i].restUntil=day(w.tick)*DAY
    p.outings.at(-1).spared=true
    home(w,p)
    return true
  }
  function build(w,p){
    const s=w.winter,j=p.job
    if(p.pos!==s.site){walk(w,p);return}
    if(p.mode==='haul'){
      if(s.stock<COST && !s.built){
        s.stock++;j.timber++
        const e=note(w,'timber',p.id,{amount:s.stock})
        s.firstTimber??=e
      }else s.drops[s.site]=(s.drops[s.site]??0)+1
      j.wood--
      home(w,p)
      return
    }
    if(s.built || !p.bag || !p.wait){home(w,p);return}
    s.work++;j.labor++;p.wait--
    s.firstWork??=note(w,'work',p.id)
    if(s.work===LABOR){
      s.stock-=COST;s.consumed+=COST;s.capacity+=SHED;s.built=w.tick
      note(w,'built',p.id)
    }
    if(s.built || !p.wait)home(w,p)
  }
  function job(w,p){
    const j=p.job,s=w.winter
    if(p.mode==='haul'||p.mode==='build'){build(w,p);return true}
    if(p.mode==='wood'){
      if(s.built || !p.bag){home(w,p);return true}
      if(p.pos!==p.goal){walk(w,p);return true}
      if(--p.wait>0)return true
      if(s.wood[j.source]>0 && p.bag<4){
        s.wood[j.source]--;j.wood++
        assign(p,'haul',s.site)
      }else home(w,p)
      return true
    }
    if(p.pos!==w.map.camp || !['rest','choose','return'].includes(p.mode))return false
    if(w.tick<j.retryAfter && p.bag>=3 && w.basket===s.capacity)return true
    if(j.retryAfter){j.retryAfter=0;j.offered=false}
    if(!j.offered){
      j.offered=true
      if(p.bag>=2){
        if(w.basket===s.capacity){j.refused++;s.blocked++}
        else {
          // Surplus transport (three or more) is inherited from G2. Only
          // voluntarily parting with the second ration is a new storage choice.
          const extra=p.bag===2
          const bonus=Math.min(40,j.draws*10)-Math.min(36,p.missed*6)
          if(!extra || consider(w,p,'store',Math.floor(p.generosity*.45),bonus,41,++j.storeTries)){
            p.bag--;p.delivered++;w.basket++
            s.peak=Math.max(s.peak,w.basket)
            if(extra)j.deposits++
            if(s.built && ++j.post===1 && !s.communal && w.residents.filter(r=>r.job.post).length>=2)
              s.communal=w.tick
            const e=note(w,'store',p.id,{extra})
            s.firstDeposit??=e
            return true
          }
        }
      }
    }
    if(p.mode==='rest' && p.wait>1 && (w.tick-1)%DAY!==0)return false
    if(!s.fixed && !s.built && p.bag && (s.stock===COST||j.known.length)){
      const full=w.basket>=18
      // A public meal is evidence of demand, not by itself a lack of space.
      const pressure=w.basket>=15 || j.refused>0
      const bonus=pressure?Math.min(55,12*j.refused+5*p.missed+3*j.draws):0
      const base=(full?18:0)+(s.stock>0?6:0)
      if(consider(w,p,'work',base,bonus,42,++j.visits)){
        if(s.stock===COST){
          assign(p,'build',s.site)
          p.wait=4+Math.floor(p.patience/10)
        }else{
          const choices=j.known.filter(i=>route(w,p.pos,w.map.wood[i]).length)
          if(!choices.length)return false
          j.source=choices[roll(w.map.seed,43,p.uid??p.id,++j.attempts)%choices.length]
          assign(p,'wood',w.map.wood[j.source])
          p.wait=6
        }
        j.offered=false
        return true
      }
    }
    // A full pack cannot gather. Wait until the next meal or an open slot.
    if(p.bag>=3){
      assign(p,'rest');p.wait=1
      j.retryAfter=w.tick+80-(w.tick-1)%80
      return true
    }
    j.offered=false
    return false
  }
  return {leave,job}
}
