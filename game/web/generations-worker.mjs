import {create,advance,illuminate,recipe,rewind,replay,finished} from '../core/generations/timeline.mjs'
import {DAY,YEAR} from '../core/residents.mjs'

let pair,preview
self.onmessage=({data:{type,value}})=>{
  try{
    let notice='',focus
    if(type==='new'||type==='load'){
      const next=type==='load'?replay(value):advance(create(value),DAY)
      pair=next
      preview=null
    }else if(type==='preview'){
      if(value===null)preview=null
      else{
        const data=recipe(pair)
        if(!Number.isInteger(value)||value<=0||value>data.tick)throw Error('不在年鉴范围内')
        preview=replay({...data,tick:value,commands:data.commands.filter(c=>c.tick<=value)})
      }
    }else if(preview)throw Error('请先返回现在')
    else if(type==='light'){
      if(value.tick!==pair.tick||!illuminate(pair,value.id,value.site))throw Error('这次引光未生效')
      notice='已分出等待世界。引光只给出线索，居民自己决定。'
    }else if(type==='rewind'){
      pair=rewind(pair)
      notice='已回到上次引光之前。'
    }else if(type==='step')advance(pair,value)
    else if(type==='seek'){
      const w=pair[value],stop=pair.tick+50*YEAR
      while(!w.life.closed&&!w.end&&pair.tick<stop)advance(pair,Math.min(8-pair.tick%8,stop-pair.tick))
      notice=w.life.closed?'这一边已没有下一次出生的机会。可以继续观察居民的生活。':'又过了五十年，仍有可能迎来下一代。'
    }else if(type==='lesson'){
      const w=pair[value],start=pair.tick
      while(!w.end&&!finished(pair)&&pair.tick-start<10*YEAR){
        advance(pair)
        const p=w.residents.find(p=>p.firstUse?.tick===pair.tick)
        if(p){focus=p.key;notice=p.name+'第一次因长辈传授改了路线。';break}
      }
      if(!focus)notice=w.end?'这一边已无人居住。':'十年内没有新的首次改道。'
    }else throw Error('无效操作')
    self.postMessage({pair:preview??pair,preview:Boolean(preview),notice,focus})
  }catch(e){self.postMessage({error:e.message})}
}
