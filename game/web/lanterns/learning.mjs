import {packet,mergePackets,totals} from '../../core/learning/islands.mjs'
import {initialPrior} from '../../core/learning/store-prior.mjs'
import {openIsland} from '../../core/lanterns.mjs'

function workers(){
  const embedded=document.getElementById('islandWorker')
  const entry=embedded?URL.createObjectURL(new Blob([
    Uint8Array.from(atob(embedded.textContent),c=>c.charCodeAt(0))
  ],{type:'text/javascript'})):new URL('./train-worker.mjs',import.meta.url)
  const pool=[]
  function stop(){
    for(const worker of pool)worker.terminate()
    if(embedded)URL.revokeObjectURL(entry)
  }
  try{for(let j=0;j<2;j++)pool.push(new Worker(entry,{type:embedded?'classic':'module'}))}
  catch(err){stop();throw err}
  async function run(jobs,progress){
    let next=0,done=0
    const results=[]
    await Promise.all(pool.map(async w=>{
      while(next<jobs.length){
        const i=next++
        results[i]=await new Promise((resolve,reject)=>{
          w.onerror=e=>reject(Error(e.message||'无法启动训练线程'))
          w.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data.row)
          w.postMessage(jobs[i])
        })
        progress(++done,jobs.length)
      }
    }))
    return results
  }
  return {run,stop}
}
function download(obj){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:'application/json'}))
  link.download='八盏灯-经验-'+obj.cohort+'-r'+obj.base.round+'.json'
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
export function learningRoom(g,modal,reset){
  const base=g.prior??initialPrior(),village=g.village??false
  let pool,candidate
  const $=id=>document.getElementById(id)
  modal('群岛学堂','<p>'+ (village==='isles'?'远岛':village?'长居':'经典')+' · 存粮经验 · 第 '+base.round+' 轮</p>'+
    '<div class="summary" id="training">在本机并行跑 8 座岛，再用另外 8 座岛对比新旧起点。每座岛过三年。</div>'+
    '<p><button id="train" class="dark">并行试一轮</button> <button id="merge">合并本地经验</button></p>'+
    '<input id="updates" type="file" multiple accept=".json" hidden>'+
    '<p><button id="share">导出本局经验</button></p><small>最少一季。只包含玩法版本、起始参数和八位创始居民的存粮参数平均变化。参数也可能透露行为，请自行决定是否分享。无上传。</small>'+
    '<div id="offer" hidden><p>仅替换当前玩法的自动档。保留手动档。</p><button id="tryPrior" class="dark">用新经验在同岛开局</button></div>',
    [['返回']])
  const dialog=$('dialog'),panel=$('training')
  const busy=on=>{for(const id of ['train','merge','share'])$(id).disabled=on}
  const stop=()=>{pool?.stop();pool=null}
  dialog.addEventListener('close',stop,{once:true})
  $('share').onclick=()=>{
    try{download(packet(g))}
    catch(e){panel.textContent=e.message;$('offer').hidden=true}
  }
  const run=async updates=>{
    busy(true);$('offer').hidden=true
    try{
      if(updates)candidate=mergePackets(base,village,updates)
      pool=workers()
      const seeds=Array.from({length:8},(_,i)=>42000+base.round%10000*16+i)
      if(!updates){
        const rows=await pool.run(seeds.map(seed=>({seed,base,village})),n=>panel.textContent='积累经验 · '+n+'/8')
        candidate=mergePackets(base,village,rows.map(r=>r.update))
      }
      const jobs=seeds.flatMap(n=>[base,candidate].map(p=>({seed:n+8,base:p,village})))
      const checks=await pool.run(jobs,n=>panel.textContent='同岛复核 · '+n+'/16')
      const [a,b]=[0,1].map(i=>totals(checks.filter((_,j)=>j%2===i)))
      panel.innerHTML='<b>第 '+candidate.round+' 轮 · 8 岛三年合计</b><p>年末在世　'+a.alive+' → '+b.alive+
        '<br>吃上饭　'+a.fed+' → '+b.fed+' 人餐<br>漏餐　'+a.missed+' → '+b.missed+' 人餐</p>小样本，结果可能变差。主动开局才会采用。'
      $('offer').hidden=false
    }catch(e){panel.textContent='未应用 · '+e.message}
    finally{stop();if(panel.isConnected)busy(false)}
  }
  $('train').onclick=()=>run()
  $('merge').onclick=()=>$('updates').click()
  $('updates').onchange=async e=>{
    const files=[...e.target.files]
    e.target.value=''
    if(!files.length)return
    $('offer').hidden=true
    try{
      if(files.length>32||files.some(f=>f.size>8192))throw Error('文件数量或长度超限')
      const rows=await Promise.all(files.map(async f=>JSON.parse(await f.text())))
      if(panel.isConnected&&dialog.open)await run(rows)
    }catch{panel.textContent='请选择同一起点的有效经验文件'}
  }
  $('tryPrior').onclick=()=>{
    if(!candidate)return
    const state=openIsland(g.seed,candidate,village)
    dialog.close();reset(state)
  }
}
