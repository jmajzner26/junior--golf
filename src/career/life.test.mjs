import test from 'node:test'
import assert from 'node:assert/strict'
import {styles} from '../data/playStyles.ts'
import {skills,annualBudget} from '../data/career.ts'
import {random} from '../data/fields.ts'
import {advance,overall,previewGolfer,start,trainToEvent,toGolfer} from './season.ts'
import {upgrade,readCareers} from './storage.ts'
import {updateLife} from './life.ts'
import {wallet} from './equipment.ts'
import {golfer} from '../engine/demo/fixture.ts'

const fresh=(archetype='Bomber',seed=2)=>start({
  first:'Kevin',last:'Lane',town:'Rye',state:'NY',age:14,graduation:2031,
  hand:'left',height:66,skin:1,shirt:0,handicap:18,archetype
},seed)
test('six equally weighted styles give only positive bonuses and affect engine attributes',()=>{
  const base=74-18*1.65
  for(const style of styles){
    const s=fresh(style.name)
    assert.equal(s.cash,annualBudget)
    assert.equal(s.handicap,18)
    assert.equal(overall(s),previewGolfer(s.profile).overall)
    for(const k of skills){
      const extra=k===style.primary?12:k===style.secondary?6:0
      assert.equal(s.ratings[k],base+extra)
    }
  }
  const b=toGolfer(fresh(),golfer),m=toGolfer(fresh('Magician'),golfer)
  assert.ok(b.attributes.power>m.attributes.power)
  assert.ok(m.attributes.shortGame>b.attributes.shortGame)
})
test('style training is faster and an old potential ceiling cannot block progress',()=>{
  const a=fresh('Closer'),b=fresh('Magician')
  for(const s of [a,b]){
    s.ratings.Putting=95
    s.profile.potential=85
    advance(s)
  }
  assert.ok(a.ratings.Putting>b.ratings.Putting&&b.ratings.Putting>95)
  assert.ok(Math.abs((a.ratings.Putting-95)/(b.ratings.Putting-95)-1.15)<1e-8)
})
test('older saves retain spendable balances, scores and ratings without old profile fields',()=>{
  const s=fresh()
  delete s.profile.archetype
  Object.assign(s.profile,{family:'Limited',potential:85,strength:'Bunker play',weakness:'Long irons'})
  delete s.life
  s.cash=731
  s.handicap=9.5
  const ratings={...s.ratings}
  const slot=upgrade({id:1,version:3,season:s,updated:456})
  assert.equal(s.profile.archetype,'Magician')
  for(const field of ['family','strength','weakness','potential'])assert.ok(!(field in s.profile))
  assert.deepEqual(s.ratings,ratings)
  assert.equal(s.cash,731)
  assert.equal(s.handicap,9.5)
  assert.deepEqual(upgrade(structuredClone(slot)),slot)
  s.life.version=999
  assert.deepEqual(readCareers([slot]).reserved,[1])
})
test('job loss protects planned costs, job recovery follows and no reload rerolls events',()=>{
  const s=fresh()
  s.cash=425
  s.week=s.life.next=5
  let seed=1
  while(random(seed,10)>=.04)seed++
  s.life.seed=seed
  const copy=structuredClone(s)
  updateLife(s,130)
  updateLife(copy,130)
  assert.deepEqual(copy.life,s.life)
  assert.equal(s.life.jobSearch,true)
  assert.equal(s.cash,230)
  assert.equal(s.ledger[0].amount,-195)
  assert.match(s.inbox[0].body,/Kevin/)
  updateLife(s,130)
  assert.equal(s.cash,230)
  s.week=s.life.next
  updateLife(s,130)
  assert.equal(s.life.jobSearch,false)
  assert.match(s.life.last.title,/new job/)
  assert.equal(s.cash,680)
  assert.equal(wallet(s).balance,0)
})
test('a family lottery win adds to golf funds once and leaves tournament coins alone',()=>{
  const s=fresh()
  s.week=s.life.next=4
  let seed=1
  while(random(seed,8)<.052||random(seed,8)>.067)seed++
  s.life.seed=seed
  updateLife(s,0)
  assert.ok(s.life.lotteryWon)
  assert.equal(s.cash,annualBudget+1500)
  assert.equal(wallet(s).balance,0)
  for(let w=5;w<450;w++){s.week=w;updateLife(s,0)}
  assert.equal(s.ledger.filter(e=>e.detail.includes('lottery')).length,1)
})
test('training skips stop for news and respect annual budget resets',()=>{
  const s=fresh()
  s.week=1
  s.life.next=2
  trainToEvent(s)
  assert.equal(s.week,2)
  assert.equal(s.life.last.week,2)
  s.week=51
  s.life.next=52
  advance(s)
  assert.equal(s.cash,annualBudget)
  advance(s)
  assert.equal(s.life.last.week,53)
})
