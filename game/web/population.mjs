import {YEAR} from '../core/residents.mjs'
import {ages,gates} from '../core/generations/population.mjs'

const labels=['年龄合适','亲缘允许','间隔已过','上餐吃饱','公粮足够','实际相遇','获得机会','孩子出生']
const point=(tick,title)=>'<button class="link" data-year="'+tick+'">'+title+' ↗</button>'
function reason(c){
  if(c.count<2)return '在世居民已不足两人。'
  if(!c.overlap)return '即使孩子长大，也没有两人能同时处在 18–47 岁。'
  const start='算上孩子长大后的机会，年龄能重叠的有 '+c.overlap+' 对。'
  if(!c.unrelated)return start+'每一对都在亲缘限制内。'
  const kin='通过亲缘筛选的有 '+c.unrelated+' 对。'
  return start+kin+(!c.rested?'等两年抚育间隔结束，年龄就不再合适了。':
    '剩余组合本季已尝试过。到下季，年龄就不再合适了。')
}

export function population(w,arm,paired,time,link){
  const {lastBirth:b,closed:c,horizon:h,record,years}=w.life
  const side=!paired?'当前世界':arm==='main'?'引光后':'一直等待'
  const row=w.end||w.tick%YEAR===0?years.at(-1)??record:record
  const {young,adults,older}=ages(w.residents.filter(p=>p.alive))
  const losses=c?w.residents.filter(p=>p.died===c.tick&&p.cause==='starved'):[]
  const deaths=losses.length?'同一步，'+losses.map(p=>link(w,p.id)).join('、')+'因连续漏餐离世。':''
  const turn=c?point(c.tick,time(c.tick)+' · 断代')+'　'+c.count+' 人在世，公粮 '+c.basket+' 份。'+deaths+reason(c):
    '现有居民中，未来仍有 '+h.possible+' 对可能满足年龄、亲缘和间隔条件。能否遇到、吃饱和迎来孩子，还要继续观察。'
  const last=b?point(b.tick,time(b.tick))+'　'+link(w,b.id)+'出生，双亲是'+
    w.residents[b.id].parents.map(id=>link(w,id)).join('和')+'。':'暂时还没有孩子出生。'
  const line=(title,n)=>'<div><span>'+title+'</span><i><em style="width:'+100*n/Math.max(1,row.age)+'%"></em></i><b>'+n+'</b></div>'
  return '<div class="cohorts"><div><small>'+side+'　/　'+time(w.tick)+'</small>'+
    '<h3>'+(c?w.end?'岛上已无人居住':'仍有人在，已无法再有新生儿':'仍有机会迎来下一代')+'</h3>'+
    '<div class="agebands"><span>未满 18 岁 <b>'+young+'</b></span><span>18–47 岁 <b>'+adults+'</b></span><span>48 岁起 <b>'+older+'</b></span></div>'+
    '<p>'+turn+'</p><p>最近出生　'+last+'</p>'+
    '<p class="explain">按现有居民推算，假设没有迁入。即使未来都能吃饱、顺利相遇，也找不到符合条件的两人时，记为断代。</p></div>'+
    '<div><small>本年累计　/　每对每季最多计一次</small><div class="funnel">'+
    gates.map((k,i)=>line(labels[i],row[k])).join('')+'</div>'+
    '<p class="explain">从上往下逐层筛选。同一步可有多对相遇，先出生的孩子会占用公粮和双亲的时间。每次获得机会，出生概率为 12%。未满五岁的孩子吃了 '+row.infantMeals+' 餐，错过 '+row.infantMisses+' 餐。</p></div></div>'
}
