# Handoff: start here

You're one of two builders on **Vigilis** for Stellar Hacks: Full Orbit. Submission closes **29 Dec 2026, 20:00 UTC**. We submit at **12:00 UTC**.

## Read in this order (20 min)
1. `README.md`: what it is
2. `docs/REFINEMENT.md`: why it's shaped this way
3. `docs/INTERFACES.md`: **the only contract between us**
4. Your section below + your rows in `docs/TEAM_SPLIT.md`
5. `docs/PLAN.md`: today's row

## The one-sentence product
Wrap any Soroban call in user-signed balance bounds that the chain checks after the call, in the same transaction. Break a bound and the whole thing reverts.

## The one risk that matters
**Day 2 gate (G1):** a guarded call on testnet where the target pulls tokens from the user via nested `require_auth`, signed only by the user, succeeds, and a violation reverts. If this works, everything else is engineering. If not, we swarm.

---

## Dev A: Chain (contracts, deploy, attacker, bench)

**Your first 3 hours**
1. Install Rust stable, the wasm target, `stellar` CLI (latest stable; pin it in README). `stellar keys generate --global vigilis-deployer --network testnet --fund`.
2. `stellar contract init contracts/vigilis` (or workspace by hand). Pin `soroban-sdk` to the latest stable version and use the same version everywhere.
3. Write `Bound`, `execute` per ARCHITECTURE.md. Unit test T1/T2 with `env.register_stellar_asset_contract_v2` tokens and a tiny inline target.

**Key APIs**
- `user.require_auth()` with flat args so the whole call is in the auth payload
- `env.invoke_contract::<Val>(&target, &func, args)`. Never `try_` (we want propagation)
- `token::TokenClient::new(&env, &t).balance(&subject)`
- `panic_with_error!(&env, Error::from_contract_error(1000 + i))`
- Tests: `env.mock_auths(&[MockAuth { address, invoke: &MockAuthInvoke { contract, fn_name, args, sub_invokes: &[...] } }])` to state the exact tree

**Gotchas**
- Test tokens: issue classic assets (`vUSDC` etc.) from an issuer account, then `stellar contract asset deploy --asset vUSDC:G...` for the SAC. Users need trustlines.
- TTL: extend persistent allowlist entries on write; the guard instance TTL too.
- Fixture AMM must pull with `token.transfer(&user, &env.current_contract_address(), &amount)` after `user.require_auth()`, which is the nested auth we're testing.
- Soroswap (A7): look up the current testnet router ID in Soroswap's docs/GitHub (`soroswap/core`, deployments). Create or locate a pair with our test tokens or use their test tokens. Timebox: **6 hours**.

**You hand B:** `deployments/testnet.json`, generated TS bindings in `packages/sdk/src/generated/`, a recorded simulation JSON for each scenario (`stellar contract invoke ... --sim-only` output or RPC response) in `packages/sdk/test/fixtures/`.

---

## Dev B: Product (SDK, demo, CI, story)

**Your first 3 hours**
1. pnpm workspace: `packages/sdk` (TS, tsup, Vitest), `apps/demo` (Next.js App Router, Tailwind). GitHub Actions: `cargo test`, `pnpm -r test`, `pnpm -r build`.
2. Install `@stellar/stellar-sdk` and `@stellar/varial-sdk` (Varial, formerly Freighter).
3. Implement amount conversion + `Bound` → `ScVal` (`nativeToScVal` with `{type: {...}}` map for struct, `i128` typed) and unit-test it.

**Key APIs**
- `rpc.Server(rpcUrl).simulateTransaction(tx)` → `result.auth` (array of `SorobanAuthorizationEntry`) → walk `rootInvocation().subInvocations()` recursively
- `rpc.assembleTransaction(tx, sim)` → sign → `sendTransaction` → poll `getTransaction(hash)`
- Error decode: failed tx `resultMetaXdr` / diagnostic events → `ScError` contract code
- Varial: `isConnected`, `isAllowed`, `requestAccess`, `getAddress`, `getNetwork`, `disconnect`, `signTransaction(xdr, { address, networkPassphrase })`

**Auto-bounds algorithm**
For each node in the auth tree: if `contract ∈ deployments.tokens[*].sac` and `fn ∈ {transfer, burn, approve, transfer_from}` and `args[0] == user` → record the token and amount. Any recorded token without a bound whose `subject == user` → `missingBounds`.

**Design**
Serious security product: dark neutral UI, one accent colour, monospace for hashes and amounts. Plain copy. The signing view is the hero. It must render bounds **from the args being signed**, not from app state.

**Faucet route** (`/api/faucet`): server holds the *testnet* issuer secret in env (never committed). It sends vUSDC/vGOLD to a new address once the user has added trustlines (prompt Varial to sign the changeTrust tx).

**You hand A:** bug reports on the ABI as GitHub issues tagged `interface`, plus the attacker-console API contract (`POST /api/attack {scenario}`) that A's `attacker.ts` implements.

---

## Working agreement
- Branch per task (`a/A3-auth-spike`); PRs to `main`; reviewer = the other person.
- Interface changes: PR touching `docs/INTERFACES.md` + ping. No silent ABI changes.
- Daily 15-min sync; log a line in PLAN.md.
- If blocked > 2 h, say so in chat immediately.
- Secrets: testnet-only keys in `.env` (git-ignored). Never paste a secret into an issue, PR or AI chat.
- No claimed number without a tx hash or bench file.

## Open decisions (resolve on Day 1)
- [ ] Who is A, who is B (fill in TEAM_SPLIT.md)
- [ ] License (MIT proposed)
- [ ] Hosting account for demo (Vercel proposed)
- [ ] Repo visibility: public from day 1 (required at submission anyway)
