// Remove a single observation→outcome transition. All other rows stay fixed,
// even if they refer to an adjacent meal. Break equal effects by earliest time.
function influence(pref,tape,day,exclude=-1,remove=null){
  const rows=pref.groups(tape,day,exclude)
  const full=pref.estimate(rows)
  const offset=Array(6).fill(0)
  let strongest=null,selected=full
  for(let i=0;i+1<Math.min(tape.length,day*2);i++){
    const event=pref.decode(tape[i])
    if(event.peer<0||event.peer===exclude)continue
    const stratum=2*Math.floor(i/12)+event.self,index=offset[stratum]++
    const rest=rows.slice()
    rest[stratum]=rows[stratum].filter((_,k)=>k!==index)
    const reduced=pref.estimate(rest)
    if(i===remove)selected=reduced
    const effect=Math.abs(full.score-reduced.score)
    if(effect>(strongest?.effect??0))
      strongest={i,effect,...event,next:pref.decode(tape[i+1]).self,reduced}
  }
  return {full,selected,strongest}
}
if(typeof module!=='undefined')module.exports=influence
