// A reading of settled meals only. A shared store has no per-fruit provenance.
import {clock} from '../../core/lanterns.mjs'
import {year} from '../../core/learning/world.mjs'
import {names,places} from '../../core/residents.mjs'

const who=ids=>ids.map(i=>names[i]).join('、')
const when=t=>{
  const d=clock(t)
  return '春夏秋冬'[d.season]+d.date+'日'+(d.slot?'午后':'清晨')
}
function note(t,text){return {t,date:when(t),text}}
function gesture(a){
  if(a.kind==='rain')return '你让'+places[a.site]+'林下了一场雨。'
  if(a.kind==='direct')return '你替'+names[a.id]+'选了这一趟的去处。'
  if(a.kind==='guide')return '你给'+names[a.id]+'指了去'+places[a.site]+'林的路。'
  return '你提醒'+names[a.id]+'存一份粮。'
}
function sideBySide(row,type){
  const changes=row.changes.filter(c=>c.type===type)
  const lines=[]
  for(const better of [true,false]){
    const ids=changes.filter(c=>c.better===better).map(c=>c.id)
    if(!ids.length)continue
    const group=who(ids)
    if(type==='life'){
      lines.push(better?'若当时等待，'+group+'的灯会在这一刻熄灭。':
        group+'的灯熄灭了。在等待的那座岛上，灯还亮着。')
    }else{
      const drew=ids.every(i=>row.main.residents[i].drew)
      lines.push(better?group+(drew?'从公仓领到了这一餐。':'吃上了这一餐。')+'若当时等待，就会错过。':
        group+'没吃上这顿饭。若当时等待，就能吃上。')
    }
  }
  return lines.join('')
}
function gather(row){
  const changes=row.changes.filter(c=>c.type==='fruit')
  if(!changes.length)return ''
  return changes.map(c=>names[c.id]+(c.delta>0?'多':'少')+'采了 '+Math.abs(c.delta)+' 份').join('，')+'。'
}
function ordinary(rows){
  const notes=[]
  const deposit=rows.find(r=>r.main.residents.some(e=>e?.paid))
  if(deposit){
    const ids=names.map((_,i)=>i).filter(i=>deposit.main.residents[i]?.paid)
    notes.push(note(deposit.t,who(ids)+'往公仓里各放了一份粮。'))
  }
  const loss=rows.find(r=>r.main.residents.some(e=>e&&!e.alive))
  const draw=rows.findLast(r=>r.main.residents.some(e=>e?.drew)&&
    (!loss||r.t<loss.t)&&(!deposit||r.t>deposit.t))
  if(draw){
    const ids=names.map((_,i)=>i).filter(i=>draw.main.residents[i]?.drew)
    notes.push(note(draw.t,who(ids)+'从公仓里领到了这一餐。'))
  }
  if(loss){
    const ids=names.map((_,i)=>i).filter(i=>loss.main.residents[i]&&!loss.main.residents[i].alive)
    notes.push(note(loss.t,who(ids)+'连续四餐没吃上饭，灯熄灭了。'))
  }
  if(!notes.length){
    const first=rows[0].main.residents.findIndex(Boolean)
    notes.push(note(rows[0].t,names[first]+'这一年的第一趟去了'+places[rows[0].main.residents[first].site]+'林。'))
  }
  return notes.sort((a,b)=>a.t-b.t)
}
export function islandStory(g){
  const from=Math.floor((g.t-1)/year)*year
  const rows=g.log.slice(from),a=g.commands.at(-1)
  if(!a||a.t<from)return {caption:'这一年，你没有用微光。',notes:ordinary(rows)}
  const branch=rows.slice(a.t-from)
  const notes=[note(a.t,gesture(a)+gather(branch[0]))]
  const find=type=>branch.find(r=>r.changes.some(c=>c.type===type))
  const meal=find('meal'),life=find('life')
  if(meal&&(!life||meal.t<life.t))notes.push(note(meal.t,sideBySide(meal,'meal')))
  if(life)notes.push(note(life.t,sideBySide(life,'life')))
  if(!meal&&!life){
    const row=find('route')??find('store')??find('fruit')
    if(row){
      const c=['route','store','fruit'].map(type=>row.changes.find(v=>v.type===type)).find(Boolean)
      if(c.type==='route')notes.push(note(row.t,names[c.id]+'去了'+places[c.to]+'林。若等待，这趟会去'+places[c.from]+'林。'))
      else if(c.type==='store')notes.push(note(row.t,names[c.id]+(c.did?'只在用光后':'只在等待时')+'存了一份粮。'))
      else if(row.t!==a.t||!gather(row))notes.push(note(row.t,names[c.id]+'比等待时'+(c.delta>0?'多':'少')+'采了 '+Math.abs(c.delta)+' 份。'))
    }
    notes.push(note(g.t-1,row?'两边吃上饭的人，每一餐都相同。':'一路走来，两边的选路、存粮、收获和进食都相同。'))
  }
  return {caption:'最后一次用光 · 与当时选择等待相比',notes}
}
export function personalStory(g,id){
  const from=Math.floor((g.t-1)/year)*year
  const events=g.log.slice(from).filter(r=>r.main.residents[id])
  const person=names[id]
  if(!events.length){
    const lost=g.log.findLast(r=>r.main.residents[id])
    return {caption:person+'的灯',notes:[note(lost.t,'第 '+clock(lost.t).year+' 年的这一天，'+person+'的灯熄灭了。')]}
  }
  const first=events[0],last=events.at(-1)
  const trip=r=>r.main.residents[id]
  const start=trip(first)
  const notes=[note(first.t,person+'去了'+places[start.site]+'林，'+(start.got?'带回 '+start.got+' 份果子。':'没采到果子。'))]
  const cmd=g.commands.at(-1)
  const split=cmd&&cmd.t>=from&&events.find(r=>r.t>=cmd.t&&r.changes.some(c=>c.id===id&&c.type==='meal'))
  const draw=events.findLast(r=>trip(r).drew)
  const deposit=events.find(r=>trip(r).paid)
  if(split)notes.push(note(split.t,trip(split).miss?'这顿饭没吃上。若当时等待，'+person+'就能吃上。':
    (trip(split).drew?'从公仓领到一份粮。':'吃上了这顿饭。')+'若当时等待，'+person+'会饿着肚子。'))
  else if(draw)notes.push(note(draw.t,person+'从公仓领了一份粮，吃上了这顿饭。'))
  else if(deposit)notes.push(note(deposit.t,person+'出发前，往公仓里放了一份粮。'))
  const end=trip(last)
  notes.push(note(last.t,!end.alive?'接连四餐没有吃上饭，'+person+'的灯熄灭了。':
    (end.miss?'最后 '+end.miss+' 餐没吃上饭。':'最后一餐吃上了饭。')+person+'迎来了春天。'))
  return {caption:person+'的这一年'+(split?' · 回看最后一次用光':''),notes}
}
