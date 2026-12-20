import {advance,start,replay,recipe,illuminate,rewind} from '../core/parallel.mjs'
export function session() {
  let pair,preview=null
  return ({type,data})=>{
    switch(type){
      case 'new':
        pair=start(data.seed);advance(pair,data.tick);preview=null;break
      case 'restore':
        pair=replay(data);preview=null;break
      case 'run':
        if(!preview)advance(pair,data)
        break
      case 'hint':
        if(preview || data.tick!==pair.main.tick || !illuminate(pair,data.who,data.site))throw Error('这次引光未生效，请重新选择')
        break
      case 'first':
        preview=preview?null:replay({...recipe(pair),tick:pair.first.tick})
        break
      case 'rewind':
        pair=rewind(pair);preview=null;break
      default: throw Error('未知操作')
    }
    return {pair:preview??pair,preview:Boolean(preview)}
  }
}
