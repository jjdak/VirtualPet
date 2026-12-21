import {state,advance} from '../../choice_outcomes/src/trial.mjs'
import {YEAR} from '../../../game/core/residents.mjs'
import {runClock,notebook} from './clock.mjs'

export function outcome(w){
  const sum=k=>w.residents.reduce((n,p)=>n+Number(p[k]),0)
  return {alive:sum('alive'),missed:sum('missed'),fed:sum('meals'),picked:sum('picked'),given:sum('given')}
}
export function total(rows){
  const sum=k=>rows.reduce((n,x)=>n+x[k],0)
  const counts=Object.fromEntries(Object.keys(rows[0]).map(k=>[k,sum(k)]))
  return {...counts,missRate:+(counts.missed/(counts.fed+counts.missed)).toFixed(6)}
}

export function plain(seed,policy){
  const s=state(seed)
  if(policy==='base')advance(s,YEAR)
  else runClock({s,plans:[],gate:0,mem:s.people.map(notebook)},YEAR,policy)
  return s
}
export function study(){
  const arms=['base','fixed','learn']
  const data=Array.from({length:40},(_,i)=>{
    const seed=3701+i
    return {seed,...Object.fromEntries(arms.map(key=>[key,outcome(plain(seed,key).w)]))}
  })
  const totals=Object.fromEntries(arms.map(k=>[k,total(data.map(x=>x[k]))]))
  const wins=(k,ref,direction)=>({
    better:data.filter(x=>(x.learn[k]-x[ref][k])*direction>0).length,
    worse:data.filter(x=>(x.learn[k]-x[ref][k])*direction<0).length,
    equal:data.filter(x=>x.learn[k]===x[ref][k]).length
  })
  const vs=ref=>({alive:wins('alive',ref,1),missed:wins('missed',ref,-1)})
  return {totals,vsFixed:vs('fixed'),vsBase:vs('base'),data}
}
