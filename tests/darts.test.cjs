const assert = require('node:assert/strict')
const source = require('node:fs').readFileSync('static/darts/darts.js','utf8')
const {routes,possible,replay} = Function(source+'\nreturn {routes,possible,replay}')()
const chart = routes(true)
assert.equal(chart.get(170),'T20 → T20 → Bull')
assert.equal(chart.get(32),'D16')
assert.equal(routes(false).get(180),'T20 → T20 → T20')
for(const n of [169,168,166,165,163,162,159]) assert(!chart.has(n))
assert(!possible.has(179))
assert(possible.has(0))
const game={names:['A','B'],goal:2,start:301,doubleOut:true,visits:[180,0,120,0,121]}
assert.equal(replay(game).rows[2].score,'Bust')
assert.equal(replay(game).turn,1)
assert.equal(replay(game).leg,2)
game.visits.pop()
assert.deepEqual(replay(game).left,[121,301])
const killer=(...visits)=>replay({killer:true,names:['Matt','Shannon','Guest'],visits})
assert.equal(killer(180,0).won,false)
assert.equal(killer(180,0,60).turn,0)
assert.deepEqual(killer(60,26,60).players,[0,2])
assert.equal(killer(60,26,60,0).turn,2)
assert.equal(killer(60,26,60,0,0).leg,3)
assert.equal(killer(60,26,60,0,0,1,2).turn,2)
assert.equal(killer(60,26,60,0,0,1,2).won,true)
const lives=(...visits)=>replay({names:['Matt','Shannon'],lives:3,killer:true,visits})
assert.deepEqual(lives(0).remaining,[3,3])
assert.deepEqual(lives(60,60,61,26).remaining,[3,1])
assert.equal(lives(60,60,61,26).target,26)
assert.equal(lives(60,60,61,26,45,0).won,true)
assert.equal(lives(60,60,61,26,45,0).turn,0)
assert.equal(lives(60,60,61,26,45).won,false)
assert.equal(replay({names:['A','B','C'],lives:1,visits:[50,20,30,40]}).turn,2)
const correct=Function(source+'\nreturn correctedVisits')()
const match={names:['A','B'],lives:1,killer:true,visits:[20,30,10]}
assert.deepEqual(correct(match,replay(match).rows,0,40),[40,30])
assert.deepEqual(correct(match,replay(match).rows,2,60),[20,30,60])
const classic={names:['A','B'],start:301,doubleOut:true,goal:1,visits:[180,0,121]}
assert.deepEqual(correct(classic,replay(classic).rows,2,-1,chart),[180,0,-1])

// Dart by dart
const {dartValue,play,undoLast,playerStats}=Function(source+'\nreturn {dartValue,play,undoLast,playerStats}')()
assert.deepEqual(['S20','D16','T19','25','Bull','Miss'].map(dartValue),[20,32,57,25,50,0])
const x01={doubleOut:true}
assert.deepEqual(play(['T20','T20','Bull'],170,x01),{over:'finish',total:170,left:0,used:3})
assert.equal(play(['D16'],32,x01).over,'finish')
assert.equal(play(['S16','S16'],32,x01).over,'bust') // Not a double
assert.equal(play(['S16','S16'],32,{doubleOut:false}).over,'finish')
assert.equal(play(['S19'],20,x01).over,'bust') // Leaves one
assert.equal(play(['T20'],40,x01).left,40)
assert.equal(play(['T20'],501,x01).over,null)
assert.equal(play(['Miss','Miss','Miss'],501,x01).over,'done')
assert.equal(play(['T20','T20','T20'],null,{killer:true}).total,180)
const legs={names:['A','B'],start:301,doubleOut:true,goal:1,visits:[180,60,121],
  darts:[['T20','T20','T20'],null,['T20','T11','D14']],pending:[]}
assert.equal(replay(legs).won,true)
const undone=undoLast(legs)
assert.deepEqual([undone.visits,undone.pending],[[180,60],['T20','T11']])
assert.deepEqual(undoLast(undone).pending,['T20'])
const total=undoLast({...legs,visits:[180,60],darts:legs.darts.slice(0,2)})
assert.deepEqual([total.visits,total.darts.length,total.pending],[[180],1,[]])
const [a,b]=playerStats(legs,replay(legs).rows)
assert.deepEqual([a.average,a.thrown,a.maximums,a.highFinish,a.chances,a.finishes,a.trebles],[150.5,6,1,121,1,1,5])
assert.deepEqual([b.average,b.tracked],[60,0])
// Correcting a turn replays later turns from their own darts
const fix=(game,index,darts)=>correct(game,replay(game).rows,index,null,chart,darts)
assert.deepEqual(fix(legs,0,['T20','T20','S20']),[140,60,121])
const busted={...legs,visits:[180,60,-1],darts:[['T20','T20','T20'],null,['T20','T11','S14','S14'].slice(0,3)]}
busted.visits[2]=107
assert.deepEqual(fix(busted,0,['T20','T20','S20']),[140,60,107])
const single={...legs,start:101,visits:[60,0,-1,0],darts:[['S20','S20','S20'],null,['S20','S1','S20'],null]}
assert.deepEqual(fix(single,0,['S20','S20','S18']),[58,0,41,0])
