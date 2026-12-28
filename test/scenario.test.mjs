import test from 'node:test'
import assert from 'node:assert/strict'
import {assertConserved} from './accounting.mjs'
import {sample,command,editReading} from '../public/model.mjs'
import {execute} from '../src/engine.mjs'

test('late arrival, one damaged lot, arbitration and alternate remedies',async()=>{
  const order=sample()
  const r=await execute(order)
  assertConserved(r)
  assert.equal(r.deposits,4800000n)
  assert.equal(r.carrier,3200000n)
  assert.equal(r.escrow,1600000n)
  assert.deepEqual(r.lots.map(l=>l.status),['Accepted','Disputed','Accepted'])
  assert.equal(r.events[1].toCarrier,960000n)
  assert.equal(r.events[2].action,'Delayed arrival')
  assert.equal(r.deadline,66n)
  assert.equal(r.events[4].peak,86n)
  assert.ok(r.events.every(e=>e.status==='success'&&e.gas>0n))
  for(const remedy of ['refund','replace']){
    const settled=await execute({...order,steps:[...order.steps,command('Arbitrator','resolve',2,remedy)]})
    assertConserved(settled)
    assert.equal(settled.escrow,0n)
    assert.equal(settled.buyer,remedy==='refund'?640000n:0n)
    assert.equal(settled.carrier,remedy==='refund'?4160000n:4800000n)
  }
})
test('wrong caller and duplicate scan revert',async()=>{
  const o=sample()
  for(const [s,message] of [[command('Carrier','resolve',2,'refund'),/Wrong role/],[command('Inspector','inspect',1),/Duplicate scan/]]){
    await assert.rejects(execute({...o,steps:[...o.steps,s]}),message)
  }
})
test('a changed reading affects only the selected lot',async()=>{
  const o=sample()
  const [a,b]=await Promise.all([execute(o),execute(editReading(o,1,8,65,22))])
  assert.deepEqual(a.lots.slice(1),b.lots.slice(1))
  assert.equal(b.lots[0].status,'Held')
  assertConserved(b)
})
