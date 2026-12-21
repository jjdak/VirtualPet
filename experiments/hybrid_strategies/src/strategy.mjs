import {DAY,dayOf} from '../../../game/core/residents.mjs'

export const gates=[4,10,16],seeds=[3301,3302,3303]
export const actions=['分享','近路','熟路','新路','鲜果','果0至果5中的一个编号']
const conditions=['总是','空袋','有粮','余粮','挨饿','冬季','非冬']
export const menu=reverse=>
  '你是一名岛民，独立反思亲历，给接下来多天拟定或调整一个可执行的目标。旧计划可改、可留、可放弃。不要编造事实。'+
  '只输出一行：回顾|目标|条件:动作:权重,条件:动作:权重。回顾和目标各不超过20字。末段写1至3条规则或写无。'+
  '条件只能写'+conditions.join('、')+'。有粮指至少1份，余粮至少2份，挨饿指上餐没吃。'+
  '动作只能写'+(reverse?actions.slice().reverse():actions).join('、')+'。'+
  '分享是有至少2份时给空袋邻居；近路指最近，熟路指曾采到，新路指未尝试，鲜果指当天看见有果，果加数字指定已知果地。'+
  '权重是-30到30的非零整数，正数鼓励，负数抑制，条件满足时叠加。不加解释。'

export function snapshot(s,id){
  const p=s.w.residents[id]
  return [p.meals,p.missed,p.given,p.received,p.picked,p.delivered,p.visits]
}

export function facts(s,id,start,prev){
  const p=s.w.residents[id]
  const [fed,miss,give,get,pick,deposit,visit]=snapshot(s,id).map((x,i)=>x-prev[i])
  const sites=p.memory.flatMap((r,i)=>r.seen<0?[]:[i])
  const records=s.people[id].rows.filter(r=>r.end>start*DAY)
  const meals=[1,0].map(choice=>{
    const rows=records.filter(r=>r.give===choice)
    return (choice?'分':'留')+'后吃到'+(rows.length?rows.reduce((x,r)=>x+r.self,0)+'/'+3*rows.length:'无记录')
  })
  const text='第'+(start+1)+'天以来吃到'+fed+'餐、漏'+miss+'餐、分出'+give+'份、获赠'+get+'份、存入'+deposit+'份、采到'+pick+'份、到访'+visit+'次。'+
    '三餐结算：'+meals.join('，')+'。现有'+p.bag+'份。已知果地累计采到/尝试：'+
    sites.map(i=>'果'+i+' '+p.memory[i].hits+'/'+p.memory[i].tries).join('，')+'。'
  return {text,sites}
}

export function question(day,info,old,mode='main'){
  const prior=old?.valid?old.goal+'，'+old.key:'无'
  return {system:menu(mode==='order'),user:'今天第'+day+'天，第19天入冬。旧计划：'+prior+'。'+
    (mode==='blind'?'个人经历已隐藏。已知果地：'+info.sites.map(i=>'果'+i).join('、')+'。':info.text)}
}

export function parse(reply,sites){
  const invalid=reason=>({valid:false,reason,rules:[],key:'无'})
  if(reply.finish!=='stop')return invalid('未完成')
  const parts=reply.raw.normalize('NFKC').trim().split('|').map(s=>s.trim())
  if(parts.length!==3||parts.slice(0,2).some(x=>!x||x.length>45||/[\r\n<>]/.test(x)))return invalid('格式')
  const [reflection,goal,body]=parts
  const clauses=body==='无'?[]:body.split(/[,;、]/)
  if(clauses.length>3)return invalid('过多规则')
  const rules=[]
  for(const clause of clauses){
    const fields=clause.split(':').map(x=>x.trim())
    const [when,action,n]=fields
    if(fields.length!==3||!conditions.includes(when)||!actions.slice(0,-1).includes(action)&&!sites.some(i=>'果'+i===action)||
      !/^[+-]?[1-9]\d?$/.test(n)||Math.abs(+n)>30||rules.some(r=>r.when===when&&r.action===action))return invalid('未知条件、动作或权重')
    rules.push({when,action,weight:+n})
  }
  const key=rules.map(r=>[r.when,r.action,r.weight].join(':')).sort().join(',')||'无'
  return {valid:true,reflection,goal,rules,key}
}
function enabled(when,p,t){
  return {总是:true,空袋:p.bag===0,有粮:p.bag>=1,余粮:p.bag>=2,挨饿:p.miss>0,冬季:t>18*DAY,非冬:t<=18*DAY}[when]
}
const cap=n=>Math.max(-30,Math.min(30,n))
export function share(plan,p,t){
  return cap((plan?.rules??[]).reduce((v,r)=>v+(r.action==='分享'&&enabled(r.when,p,t)?r.weight:0),0))
}
export function route(plan,p,rows,t){
  const shortest=Math.min(...rows.map(r=>r.steps))
  return rows.map(row=>{
    let score=0
    for(const r of plan?.rules??[]){
      if(!enabled(r.when,p,t))continue
      const a=r.action
      if(a==='果'+row.site||a==='近路'&&row.steps===shortest||a==='熟路'&&row.hits>0||
        a==='新路'&&!row.tries||a==='鲜果'&&row.observed>0&&dayOf(row.seen)===dayOf(t))score+=r.weight
    }
    return cap(score)
  })
}
