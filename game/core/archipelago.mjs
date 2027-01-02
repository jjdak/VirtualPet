// Four independent watersheds. Join reachable shores, never cut a river or cliff.
import {generate} from './world.mjs'
import {field,N,SEA,CLIFF,BEACH,x,y} from './routes.mjs'
export const islesVersion='lanterns-isles-1'
export const side=N*2
export const across=(q,i)=>x(i)+(q%2)*N+(y(i)+(q>>1)*N)*side
export function archipelago(first){
  const islands=[first,...[1,2,3].map(q=>generate((first.seed+Math.imul(q,0x9e3779b9))>>>0))]
  const map={seed:first.seed,side,islands,tiles:new Uint8Array(side*side),river:[],fords:[],bridges:[],piers:[],
    camp:across(0,first.camp),fruit:[],wood:[]}
  const access=islands.map(sub=>field(sub,sub.camp,{flood:true}))
  for(const [q,sub] of islands.entries()){
    for(let i=0;i<sub.tiles.length;i++)map.tiles[across(q,i)]=sub.tiles[i]
    map.river.push(...sub.river.map(i=>across(q,i)))
    map.fords.push(across(q,sub.ford));map.bridges.push(across(q,sub.bridge))
    map.fruit.push(...sub.fruit.slice(0,q?1:3).map(i=>across(q,i)))
    if(q<3)map.wood.push(across(q,sub.wood[0]))
  }
  function connect(a,b,vertical){
    const index=(n,v)=>vertical?v+N*n:n+N*v
    let link
    for(let v=5;v<N-5;v++){
      let i=N-1,j=0
      const bank=(q,k)=>access[q][k]>=0&&islands[q].tiles[k]<CLIFF
      while(i>0&&!bank(a,index(i,v)))i--
      while(j<N-1&&!bank(b,index(j,v)))j++
      if(!i||j===N-1)continue
      const start=across(a,index(i,v)),end=across(b,index(j,v)),cells=[]
      for(let c=start+(vertical?side:1);c<end;c+=vertical?side:1)cells.push(c)
      if(cells.some(c=>map.tiles[c]!==SEA))continue
      const cost=cells.length+Math.abs(v-32)*.35
      if(!link||cost<link.cost)link={cells,vertical,cost}
    }
    if(!link)throw Error('找不到栈桥落脚点')
    for(const i of link.cells)map.tiles[i]=BEACH
    map.piers.push(link)
  }
  connect(0,1,false);connect(2,3,false);connect(0,2,true);connect(1,3,true)
  return map
}
