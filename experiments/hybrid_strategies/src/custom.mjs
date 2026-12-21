import {compare} from './report.mjs'

// Until the intervention, every condition reuses the original waiting history.
// Later model calls must see this new branch's own outcomes, never the archive's.
export async function custom(base,day,site,stored,infer){
  if(![6,12,18].includes(day)||!base.available[day].includes(site))throw RangeError('引光参数无效')
  const answer=async (key,input)=>{
    const parts=key.split('/')
    if(parts[1]==='cue')return infer(key,input)
    if(parts[1]==='both'&&+parts[2]>4)parts[1]='wait'
    return stored(parts.join('/'),input)
  }
  return compare(base.seed,answer,{day,site,custom:true})
}
