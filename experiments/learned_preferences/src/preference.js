// Shared by the offline replay and the Node experiment. A token records a single
// meal: peer index + 1 (zero if alone), self fed, peer fed. Death ends the tape.
const Preference = (()=>{
  function encode(self,id=-1,other=false){
    return (4*(id+1)+2*Number(self)+Number(other)).toString(36)
  }
  function decode(token){
    const n=parseInt(token,36)
    return {peer:(n>>2)-1,self:(n>>1)&1,other:n&1}
  }
  function groups(tape,day=18,exclude=-1,recent=false){
    const out=Array.from({length:6},()=>[])
    const limit=Math.min(day*2,tape.length)
    for(let i=recent?Math.max(0,day*2-12):0;i+1<limit;i++){
      const {peer,self,other}=decode(tape[i])
      if(peer<0 || peer===exclude)continue
      out[2*Math.floor(i/12)+self].push([other,decode(tape[i+1]).self])
    }
    return out
  }
  function estimate(rows,random=null){
    let dot=0,weight=0,seen=0,matched=0
    for(const group of rows){
      const n=group.length
      seen+=n
      if(n<2)continue
      const next=group.map(r=>r[1])
      if(random)for(let i=n-1;i>0;i--){
        const j=Math.floor(random()*(i+1))
        ;[next[i],next[j]]=[next[j],next[i]]
      }
      let seenFed=0,selfFed=0,both=0
      for(let i=0;i<n;i++){
        seenFed+=group[i][0];selfFed+=next[i];both+=group[i][0]*next[i]
      }
      if(!seenFed || seenFed===n)continue
      matched+=n
      // h*(r1-r0), computed without separate small denominators.
      dot+=both-seenFed*selfFed/n
      weight+=seenFed*(n-seenFed)/n
    }
    const value=50*dot/(4+weight)
    const score=Math.sign(value)*Math.round(Math.abs(value)+1e-10)||0
    return {score,seen,matched}
  }
  const learn=(...args)=>estimate(groups(...args))
  const threshold=(score,miss=0,bonds=0)=>50+score+20*miss+Math.min(25,bonds*8)
  const willingness=(score,miss=0,bonds=0)=>Math.min(130,threshold(score,miss,bonds)+1)
  return {encode,decode,groups,estimate,learn,threshold,willingness}
})()
if(typeof module!=='undefined')module.exports=Preference
