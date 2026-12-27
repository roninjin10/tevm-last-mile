# Last Mile

Run an international shipment through programmable escrow from loading dock to dispute.

**In development.** This initial commit contains the product brief and an executable [Tevm](https://github.com/evmts/tevm) smoke test. The experience described below is the build target.

## The first minute

A refrigerated shipment is delayed at sea. Replay the signed-off milestones as simulated actors, inspect the temperature record and decide whether a partial refund or a replacement is due.

## Run the engine check

Use Node.js 24 and npm 11 in a fresh checkout. Installing dependencies requires network access. The test runs locally without a wallet, RPC endpoint, login or API key.

```sh
npm ci --ignore-scripts
npm test
```

Expect one passing test. In one Tevm client a contract returns 42. A second client has no contract at that address. Replacing the first contract with reverting bytecode must make the call reject. See [the runnable example](test/baseline.test.mjs).

Keep the lockfile and the pinned Tevm, EthereumJS and viem versions together. If an import fails after dependencies change, restore the committed manifests and run a clean `npm ci --ignore-scripts`. Removing `node_modules` cleans up the install. This initial check saves no user state.

## Product scope

Build contract-backed purchase orders, staged releases, modeled attestations and a dispute window. Provide connected buyer, carrier, inspector and arbitrator workspaces. Use Tevm logs as the shipment record and a local event generator for telemetry. Handle late evidence, partial lots, attachments by reference and printable settlements.

## Interaction design

A harbor operations map and physical manifest with a scrubber that connects sensor readings to the exact settlement event.

## Acceptance scenarios

Run a multi-container order with one damaged lot. Prove payouts plus remaining escrow equal deposits. Test duplicate scans, late arrivals, wrong roles, partial refunds and a reload during arbitration. Changing a temperature reading must change only the affected lot.

Read the [engineering brief](BUILD.md) for milestones and release criteria. This is a simulated environment for local fixtures. Never supply keys, personal data or funds.
