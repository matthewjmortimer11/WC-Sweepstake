// Prefer short routes, comfortable doubles and single setup darts.
const numbers = Array.from({length:20}, (_,i)=>20-i)
const doubles = [20,16,18,12,10,8,14,6,4,2,1,19,17,15,13,11,9,7,5,3].map(n=>['D'+n,n*2])
const singles = numbers.map(n=>['S'+n,n])
const targets = [...singles,...numbers.map(n=>['T'+n,n*3]),['25',25],...doubles,['Bull',50]]
const possible = new Set([0])
for(let i=0;i<3;i++){
  for(const score of [...possible]) for(const [,value] of targets) possible.add(score+value)
}

function routes(doubleOut){
  const finishes = doubleOut ? [...doubles,['Bull',50]] : targets
  const chart = new Map()
  for(const [label,value] of finishes) chart.set(value,label)
  for(const count of [2,3]){
    const shorter = [...chart]
    for(const [label,value] of targets){
      for(const [rest,path] of shorter){
        if(!chart.has(value+rest)) chart.set(value+rest,label+' → '+path)
      }
    }
  }
  return chart
}

// Replay visits so undo also restores a previous leg or match.
function replay({names,start,goal,doubleOut,visits}){
  const wins = names.map(()=>0)
  let left = names.map(()=>start), turn=0, leg=1, won=false
  const rows = visits.map(score=>{
    const remaining = left[turn]-score
    const bust = score<0 || remaining<0 || (doubleOut && remaining===1)
    if(!bust) left[turn]=remaining
    const row={leg,name:names[turn],score:bust?'Bust':score,left:left[turn]}
    if(!left[turn]){
      won = ++wins[turn]===goal
      if(!won){
        left.fill(start)
        turn=leg++ % names.length
      }
    }else turn=(turn+1)%names.length
    return row
  })
  return {wins,left,turn,leg,won,rows}
}
