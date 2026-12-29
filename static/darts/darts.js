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
function replay(game){
  if(game.lives)return killerLives(game)
  if(game.killer)return shootout(game)
  const {names,start,goal,doubleOut,visits}=game
  const wins = names.map(()=>0)
  let left = names.map(()=>start), turn=0, leg=1, won=false
  const rows = visits.map(score=>{
    const remaining = left[turn]-score
    const bust = score<0 || remaining<0 || (doubleOut && remaining===1)
    if(!bust) left[turn]=remaining
    const row={player:turn,leg,name:names[turn],score:bust?'Bust':score,left:left[turn]}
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

// A tied round starts a fresh shootout for just the highest scorers.
function shootout({names,visits}){
  let players=names.map((_,i)=>i), turn=0, leg=1, won=false
  const left=names.map(()=>null)
  const rows=visits.map(score=>{
    left[turn]=score
    const row={player:turn,leg,name:names[turn],score}
    const next=players[players.indexOf(turn)+1]
    if(next!==undefined) turn=next
    else {
      const high=Math.max(...players.map(i=>left[i]))
      players=players.filter(i=>left[i]===high)
      turn=players[0]
      won=players.length===1
      if(!won){
        leg++
        players.forEach(i=>left[i]=null)
      }
    }
    return row
  })
  const scores=players.map(i=>left[i]).filter(n=>n!==null)
  return {players,turn,leg,won,left,rows,high:scores.length?Math.max(...scores):null}
}

function killerLives({names,lives,visits}){
  const remaining=names.map(()=>lives)
  const left=names.map(()=>null)
  let turn=0, target=null
  const rows=visits.map((score,index)=>{
    const lost=target!==null && score<=target
    if(lost)remaining[turn]--
    left[turn]=target=score
    const row={player:turn,leg:index+1,name:names[turn],score,lost,lives:remaining[turn]}
    do {turn=(turn+1)%names.length} while(!remaining[turn])
    return row
  })
  return {remaining,left,turn,target,rows,won:remaining.filter(Boolean).length===1}
}

// Re-evaluate one turn at a time. Never move a saved throw to another player.
// Turns scored dart by dart are worked out again from their darts.
function correctedVisits(game,rows,index,score,chart,darts){
  const visits=game.visits.slice(0,index)
  for(let i=index;i<rows.length;i++){
    const before=replay({...game,visits})
    if(before.won || before.turn!==rows[i].player)break
    const thrown=i===index?darts:game.darts?.[i]
    if(thrown){
      const turn=play(thrown,before.left[before.turn],game)
      if(!turn.over || turn.over==='finish' && turn.used<thrown.length)break
      visits.push(turn.over==='bust'?-1:turn.total)
      continue
    }
    const value=i===index?score:game.visits[i]
    if(!game.killer && game.doubleOut && value===before.left[before.turn]){
      if(!chart.has(value))visits.push(-1)
      else if(i!==index && rows[i].left!==0)break // Unconfirmed finishing double
      else visits.push(value)
    }else visits.push(value)
  }
  return visits
}

// Darts are saved as S20, D16, T19, 25, Bull and Miss.
function dartValue(dart){
  if(dart==='Miss')return 0
  if(dart==='Bull')return 50
  if(dart==='25')return 25
  return +dart.slice(1)*{S:1,D:2,T:3}[dart[0]]
}

// Play one turn. over is null until the turn is a bust, a finish or done.
function play(darts,start,{killer,doubleOut}){
  let left=killer?null:start, total=0, used=0
  for(const dart of darts){
    const value=dartValue(dart)
    used++
    total+=value
    if(killer)continue
    left-=value
    const double=dart==='Bull' || dart[0]==='D'
    if(left<0 || doubleOut && (left===1 || left===0 && !double))return {over:'bust',total,left:start,used}
    if(left===0)return {over:'finish',total,left,used}
  }
  return {over:used>=3?'done':null,total,left,used}
}

// Undo one dart, or a whole turn if it was entered as a total.
function undoLast(game){
  if(game.pending.length)return {...game,pending:game.pending.slice(0,-1)}
  const darts=game.darts.at(-1)
  return {...game,visits:game.visits.slice(0,-1),darts:game.darts.slice(0,-1),pending:darts?darts.slice(0,-1):[]}
}

// A turn entered as a total counts as three darts.
function playerStats(game,rows){
  const stats=game.names.map(()=>({points:0,thrown:0,best:0,tons:0,maximums:0,trebles:0,doubles:0,tracked:0,chances:0,finishes:0,highFinish:0,beds:{}}))
  rows.forEach((row,i)=>{
    const s=stats[row.player], darts=game.darts?.[i], points=row.score==='Bust'?0:row.score
    s.points+=points
    s.thrown+=darts?darts.length:3
    s.best=Math.max(s.best,points)
    if(points>=100)s.tons++
    if(points===180)s.maximums++
    if(!game.killer && row.left===0)s.highFinish=Math.max(s.highFinish,points)
    if(!darts)return
    let left=game.killer?null:row.left+points
    for(const dart of darts){
      const double=dart==='Bull' || dart[0]==='D'
      s.tracked++
      s.beds[dart]=(s.beds[dart]||0)+1
      if(dart[0]==='T')s.trebles++
      if(double)s.doubles++
      if(left===null)continue
      // The usual rule: any dart thrown with a one dart double finish left.
      if(game.doubleOut && (left===50 || left<=40 && left>1 && left%2===0)){
        s.chances++
        if(double && dartValue(dart)===left)s.finishes++
      }
      left-=dartValue(dart)
    }
  })
  return stats.map(s=>({...s,average:s.thrown?s.points/s.thrown*3:0}))
}
