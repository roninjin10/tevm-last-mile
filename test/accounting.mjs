import assert from 'node:assert/strict'

// Independent conservation check, using only integer settlement units.
export function assertConserved({deposits, carrier, buyer, escrow}) {
  for (const x of [deposits, carrier, buyer, escrow]) {
    assert.equal(typeof x, 'bigint')
    assert.ok(x >= 0n)
  }
  assert.equal(deposits, carrier + buyer + escrow)
}
