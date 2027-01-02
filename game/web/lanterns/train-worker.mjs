import {runIsland} from '../../core/learning/islands.mjs'
self.onmessage=({data})=>{
  try{self.postMessage({row:runIsland(data)})}
  catch(error){self.postMessage({error:error.message})}
}
