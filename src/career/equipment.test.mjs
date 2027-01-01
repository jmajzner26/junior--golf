import {test} from 'node:test'
import assert from 'node:assert/strict'
import {byId,catalog,positions,stock,ironSlots,isIronSet,shopItems,product} from '../data/clubs.ts'
import {advancedBag} from '../gameplay/bag.ts'
import {golfer,course} from '../engine/demo/fixture.ts'
import {createGame} from '../engine/game.ts'
import {advance,enter,nextStage,start,toGolfer} from './season.ts'
import {startEvent,step,skip,isOver} from './circuit.ts'
import {readCareers,upgrade} from './storage.ts'
import {purse,wallet,fitItem,fitted,tune,bagBonus,owned,equipped} from './equipment.ts'

const fresh=()=>start({first:'Sam',last:'Grant',town:'Rye',state:'NY',age:14,graduation:2031,
  hand:'left',height:66,skin:1,shirt:0,family:'Comfortable',handicap:6,strength:'Putting',
  weakness:'Bunker play',potential:95})
function win(s,manual=18){
  enter(s,0)
  startEvent(s,'Every shot')
  const live=s.tour.live
  for(let i=0;i<manual;i++)step(s,live,1)
  skip(s,live,true)
  assert.ok(isOver(live))
  advance(s)
}
test('prizes decline through fifth, distinguish played holes and scale by level and length',()=>{
  assert.deepEqual([1,2,3,4,5,6].map(p=>purse(0,18,p,18).total),[80,52,36,24,16,0])
  assert.equal(purse(0,18,1,0).total,12)
  assert.equal(purse(0,18,1,9).total,46)
  assert.equal(purse(0,18,1,22).total,80)
  assert.equal(purse(0,9,1,9).total,50)
  assert.equal(purse(6,54,1,54,true).total,0)
  for(let tier=0;tier<9;tier++)for(const holes of [9,18,36,54,72]){
    for(let n=0;n<=holes;n++){
      let last=Infinity
      for(let rank=1;rank<=5;rank++){
        const a=purse(tier,holes,rank,n)
        assert.ok(a.total>0&&a.total<last)
        assert.equal(a.total,a.base+a.field+a.length-a.discount)
        last=a.total
      }
    }
  }
})
test('every model fits its own position, has bounded ratings and a valid calibrated range',()=>{
  assert.equal(byId.size,catalog.length)
  assert.equal(positions.length,14)
  const bag=advancedBag(60)
  for(const slot of positions){
    const models=catalog.filter(c=>c.slot===slot&&c.price)
    assert.ok(models.length>=12)
    assert.equal(new Set(models.map(m=>m.level)).size,5)
    for(const m of models){
      assert.ok(Object.values(m.ratings).every(v=>v>=1&&v<=100))
      const club=bag.find(c=>c.id===slot)
      const fitted=tune(club,m)
      assert.ok(fitted.range>0&&Number.isFinite(fitted.range))
      assert.ok(fitted.forgiveness>club.forgiveness&&fitted.dispersion<club.dispersion)
      assert.equal(fitted.id,slot)
      assert.equal(fitted.kind==='putter',slot==='P')
      assert.ok(fitted.kind==='putter'?fitted.spinRate===0:fitted.spinRate>0)
    }
  }
  const best=byId.get('D-qi4d')
  assert.equal(Math.max(...catalog.filter(c=>c.slot==='D').map(c=>c.overall)),best.overall)
  assert.equal(best.price,15*purse(0,18,1,18).total)
})
test('only a posted event pays, once, according to actual play rather than mode',()=>{
  const s=fresh()
  win(s,9)
  assert.equal(s.results[0].place,1)
  assert.equal(wallet(s).balance,46)
  assert.equal(s.results[0].reward.manual,9)
  advance(s)
  assert.equal(wallet(s).balance,46)
  const sim=fresh()
  enter(sim,0)
  startEvent(sim,'Every shot')
  const live=sim.tour.live
  skip(sim,live,true)
  assert.equal(wallet(sim).balance,0)
  advance(sim)
  const r=sim.results[0]
  assert.deepEqual(r.reward,purse(0,18,r.place,0,r.cut))
  assert.ok(wallet(sim).balance<=12)
  const practice=fresh()
  enter(practice,0)
  startEvent(practice,'Every shot',[],true)
  skip(practice,practice.tour.practice,true)
  assert.equal(wallet(practice).balance,0)
})
function fund(s){
  // A posted 72-hole win covers the first iron set.
  Object.assign(s.results[0],{tier:8,holes:72,reward:purse(8,72,1,72)})
}

test('the shop sells each iron family once and keeps the hybrid independent',()=>{
  const sets=shopItems.filter(isIronSet)
  assert.deepEqual(ironSlots,['4I','5I','6I','7I','8I','9I','PW'])
  assert.equal(sets.length,new Set(catalog.filter(isIronSet).map(c=>c.code)).size)
  assert.equal(new Set(shopItems.map(c=>c.sku)).size,shopItems.length)
  for(const item of catalog){
    assert.equal(product(item.sku).price,item.price)
    assert.equal(product(item.id).sku,item.sku)
  }
  const s=fresh()
  win(s)
  fitItem(s,'5I-x2')
  assert.equal(wallet(s).balance,80)
  assert.deepEqual(s.locker.fitted,{})
  fund(s)
  fitItem(s,'4I-hy-m2')
  assert.equal(fitted(s,'4I').hybrid,true)
  assert.equal(fitted(s,'5I'),stock('5I'))
  s.results.push({...s.results[0],week:1})
  fitItem(s,'irons-x2')
  const {balance}=wallet(s)
  assert.ok(equipped(s,product('irons-x2')))
  fitItem(s,'4I-hy-m2')
  assert.equal(fitted(s,'4I').hybrid,true)
  assert.equal(fitted(s,'5I').code,'x2')
  assert.equal(equipped(s,product('irons-x2')),false)
  fitItem(s,'PW-x2')
  assert.ok(equipped(s,product('irons-x2')))
  assert.equal(wallet(s).balance,balance)
  assert.equal(s.locker.purchases.length,2)
})

test('individual iron receipts keep their old price and unlock the rest of the matching set',()=>{
  const s=fresh()
  win(s)
  s.locker.purchases=['5I','7I'].map(k=>({id:k+'-x2',price:40,week:0}))
  s.locker.fitted={'7I':'7I-x2'}
  const saved=upgrade(structuredClone({id:1,version:3,updated:1,season:s})).season
  assert.equal(fitted(saved,'4I'),stock('4I'))
  assert.ok(owned(saved,product('irons-x2')))
  fitItem(saved,'irons-x2')
  assert.deepEqual(saved.locker.purchases,s.locker.purchases)
  assert.equal(wallet(saved).balance,0)
  assert.ok(equipped(saved,product('irons-x2')))
})

test('a player must earn coins, can refit without paying twice, and keeps the bag after reload',()=>{
  const s=fresh()
  const id='D-qi4d'
  fitItem(s,id)
  assert.equal(fitted(s,'D'),stock('D'))
  win(s)
  fund(s)
  const cash=s.cash,prior=toGolfer(s,golfer)
  fitItem(s,'irons-x2')
  assert.equal(s.cash,cash)
  assert.equal(s.locker.purchases[0].id,'irons-x2')
  assert.equal(wallet(s).spent,product('irons-x2').price)
  assert.equal(s.locker.purchases.length,1)
  const balance=wallet(s).balance
  fitItem(s,'7I-stock')
  assert.deepEqual(toGolfer(s,golfer),prior)
  fitItem(s,'7I-x2')
  assert.equal(wallet(s).balance,balance)
  assert.equal(s.locker.purchases.length,1)
  const after=toGolfer(s,golfer)
  for(const [i,club] of after.clubs.entries()){
    if(ironSlots.includes(club.id)){
      assert.ok(club.range>prior.clubs[i].range)
      assert.equal(club.modelCode,'x2')
    }else assert.deepEqual(club,prior.clubs[i])
  }
  assert.ok(bagBonus(s,'Short irons')>0)
  const slot=upgrade(structuredClone({id:1,version:3,updated:1,season:s}))
  assert.deepEqual(slot.season.locker,s.locker)
  assert.deepEqual(wallet(slot.season),wallet(s))
  assert.deepEqual(createGame(course,after).store.getState().golfer.clubs,after.clubs)
  s.week=51
  advance(s)
  assert.equal(wallet(s).balance,balance)
  enter(s,0)
  startEvent(s,'Every shot')
  fitItem(s,'7I-stock')
  assert.equal(fitted(s,'7I').id,'7I-x2')
})
test('legacy saves get an empty locker without replaying payouts, bad locker data is reserved',()=>{
  const s=fresh()
  win(s)
  delete s.results[0].reward
  delete s.locker
  s.gear.push(0)
  const slot=upgrade({id:1,version:3,season:s,updated:1})
  assert.equal(wallet(slot.season).balance,0)
  assert.deepEqual(slot.season.gear,[0])
  slot.season.locker.fitted.D='D-qi4d'
  assert.deepEqual(readCareers([slot]).reserved,[1])
})

test('coins and equipped clubs carry from junior golf into college and professional events',()=>{
  const s=fresh()
  win(s)
  fund(s)
  s.signed=0
  nextStage(s)
  assert.equal(s.stage,'College')
  fitItem(s,'7I-x2')
  const starting=wallet(s).balance
  assert.equal(starting,purse(8,72,1,72).total-product('irons-x2').price)
  for(const [stage,id,holes] of [['College',5,54],['PGA Tour',8,72]]){
    s.stage=stage
    s.week=Math.ceil(s.week/52)*52
    const before=wallet(s).balance
    enter(s,id)
    startEvent(s,'Every shot')
    while(!isOver(s.tour.live))step(s,s.tour.live,1)
    advance(s)
    assert.equal(wallet(s).balance-before,purse(id,holes,1,holes).total)
    assert.equal(fitted(s,'7I').id,'7I-x2')
  }
})
