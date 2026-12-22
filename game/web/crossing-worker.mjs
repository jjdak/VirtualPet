import {create,advance,rewind,replay,light,seek,urgentAt,visitSearch,heldMeal} from '../core/crossing/timeline.mjs'
import {DAY} from '../core/residents.mjs'
let pair
self.onmessage=({data:{action,value}})=>{
  try{
    let focus,notice,comparison,meal
    if(action==='open')pair=advance(create(value.seed,value.mode),DAY)
    else if(action==='load')pair=replay(value)
    else if(action==='step')advance(pair,value)
    else if(action==='rewind')pair=rewind(pair)
    else if(action==='light'){
      if(!light(pair,value.side,value.id,value.site))throw Error('这次引光无法生效')
      notice='已从此刻分出等待世界。继续推进，两边独立行动。'
    }else if(action==='seek'){
      focus=seek(pair,value.arm,value.kind)
      if(focus&&value.kind==='aid')comparison=urgentAt(pair,value.arm,focus.side,focus.id)
      if(focus&&value.kind==='defer')meal=heldMeal(pair,value.arm)
      const visiting=visitSearch.includes(value.kind)
      notice=focus?'已停在这次'+focus.event+(visiting?'的归程结束时。':'的现场。'):
        '推进最多'+(visiting?'四十':'二十')+'年，未再看到这类事件。'
    }else throw Error('无法识别的操作')
    self.postMessage({pair,focus,notice,action,comparison,meal})
  }catch(e){self.postMessage({error:e.message})}
}
