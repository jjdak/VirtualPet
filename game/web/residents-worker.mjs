import {session} from './session.mjs'
const apply=session()
self.onmessage=({data})=>{
  try{self.postMessage(apply(data))}
  catch(err){self.postMessage({error:err.message})}
}
