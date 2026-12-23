#!/usr/bin/env bash
# Deploy VIGILIS + demo fixtures to Stellar testnet and write deployments/testnet.json.
#
# Creates (or reuses) four CLI identities, all TESTNET ONLY:
#   vigilis-deployer  guard admin + liquidity provider
#   vigilis-issuer    issues vUSDC / vEURC / vGOLD (test assets)
#   vigilis-user      demo user
#   vigilis-attacker  front-runner for the demo
# Secrets stay in the Stellar CLI keystore (~/.config/stellar). Nothing secret is written here.
#
# Usage: ./scripts/deploy-testnet.sh              full deploy (NEW contract IDs; tell Dev B)
#        ./scripts/deploy-testnet.sh --add-vault  deploy only skimming_vault into the existing deployment
#        ./scripts/deploy-testnet.sh --add-evil-router  deploy only evil_router into the existing deployment
set -euo pipefail

cd "$(dirname "$0")/.."
# Homebrew's rustup is keg-only; make cargo visible if it isn't already.
if ! command -v cargo >/dev/null && [ -d /opt/homebrew/opt/rustup/bin ]; then
  export PATH="/opt/homebrew/opt/rustup/bin:$PATH"
fi
trap 'echo "✗ failed at line $LINENO: $BASH_COMMAND" >&2' ERR
NET=testnet
RPC_URL="https://soroban-testnet.stellar.org"
PASSPHRASE="Test SDF Network ; September 2015"
OUT=deployments/testnet.json
UNIT=10000000 # 7 decimals

log() { printf '\n\033[1;36m▸ %s\033[0m\n' "$*"; }
inv() { stellar contract invoke --network "$NET" --quiet "$@"; }


deploy_vault() { # usdc_sac gold_sac -> prints vault id
  stellar contract deploy --wasm "$WASM_DIR/skimming_vault.wasm" --source-account vigilis-deployer \
    --network "$NET" --alias vigilis-skimming-vault --quiet -- \
    --deposit_token "$1" --skim_token "$2" --skim_amount "$(( 10 * UNIT ))"
}

deploy_evil_router() {
  stellar contract deploy --wasm "$WASM_DIR/evil_router.wasm" --source-account vigilis-deployer \
    --network "$NET" --alias vigilis-evil-router --quiet -- --sink "$1"
}

if [ "${1:-}" = "--add-evil-router" ]; then
  stellar contract build --quiet
  WASM_DIR=target/wasm32v1-none/release
  EVIL=$(deploy_evil_router "$(jq -r .demoAccounts.attacker "$OUT")")
  jq --arg v "$EVIL" '.fixtures.evilRouter = $v' "$OUT" > "$OUT.tmp" && mv "$OUT.tmp" "$OUT"
  echo "evil_router (TEST FIXTURE) = $EVIL -> $OUT"
  exit 0
fi

if [ "${1:-}" = "--add-vault" ]; then
  stellar contract build --quiet
  WASM_DIR=target/wasm32v1-none/release
  VAULT=$(deploy_vault "$(jq -r .tokens.vUSDC.sac "$OUT")" "$(jq -r .tokens.vGOLD.sac "$OUT")")
  jq --arg v "$VAULT" '.fixtures.skimmingVault = $v' "$OUT" > "$OUT.tmp" && mv "$OUT.tmp" "$OUT"
  echo "skimming_vault (TEST FIXTURE) = $VAULT -> $OUT"
  exit 0
fi

log "Identities"
for id in vigilis-deployer vigilis-issuer vigilis-user vigilis-attacker; do
  if ! stellar keys address "$id" >/dev/null 2>&1; then
    stellar keys generate "$id" --network "$NET" --fund --quiet
  else
    stellar keys fund "$id" --network "$NET" --quiet 2>/dev/null || true
  fi
  echo "  $id = $(stellar keys address "$id")"
done
DEPLOYER=$(stellar keys address vigilis-deployer)
ISSUER=$(stellar keys address vigilis-issuer)
USER_ADDR=$(stellar keys address vigilis-user)
ATTACKER=$(stellar keys address vigilis-attacker)

log "Build contracts"
stellar contract build --quiet
WASM_DIR=target/wasm32v1-none/release

log "Test assets + Stellar Asset Contracts"
for code in vUSDC vEURC vGOLD; do
  asset="$code:$ISSUER"
  stellar contract asset deploy --asset "$asset" --source-account vigilis-deployer --network "$NET" --quiet >/dev/null 2>&1 || true
  id=$(stellar contract id asset --asset "$asset" --network "$NET")
  eval "SAC_$code=$id"
  echo "  $code SAC = $id"
done
XLM_SAC=$(stellar contract id asset --asset native --network "$NET")

trust() { # account code
  stellar tx new change-trust --source-account "$1" --line "$2:$ISSUER" --network "$NET" --quiet >/dev/null 2>&1 || true
}
pay() { # dest code whole_units
  stellar tx new payment --source-account vigilis-issuer --destination "$1" \
    --asset "$2:$ISSUER" --amount "$(( $3 * UNIT ))" --network "$NET" --quiet >/dev/null
}

log "Trustlines + balances"
for code in vUSDC vEURC vGOLD; do
  for acct in vigilis-deployer vigilis-user vigilis-attacker; do trust "$acct" "$code"; done
done
pay "$DEPLOYER" vUSDC 100000
pay "$DEPLOYER" vEURC 100000
pay "$USER_ADDR" vUSDC 1000
pay "$USER_ADDR" vGOLD 50
pay "$ATTACKER" vUSDC 50000

log "Deploy guard"
GUARD=$(stellar contract deploy --wasm "$WASM_DIR/vigilis.wasm" --source-account vigilis-deployer \
  --network "$NET" --alias vigilis-guard --quiet -- --admin "$DEPLOYER")
echo "  guard = $GUARD"
for t in "$SAC_vUSDC" "$SAC_vEURC" "$SAC_vGOLD" "$XLM_SAC"; do
  inv --id "$GUARD" --source-account vigilis-deployer --send=yes -- allow_token --token "$t" >/dev/null
done

log "Deploy fixture_amm (TEST FIXTURE) + seed 50,000 / 50,000"
AMM=$(stellar contract deploy --wasm "$WASM_DIR/fixture_amm.wasm" --source-account vigilis-deployer \
  --network "$NET" --alias vigilis-fixture-amm --quiet -- --token_a "$SAC_vUSDC" --token_b "$SAC_vEURC")
echo "  fixture_amm = $AMM"
inv --id "$AMM" --source-account vigilis-deployer --send=yes -- add_liquidity \
  --from "$DEPLOYER" --amount_a "$(( 50000 * UNIT ))" --amount_b "$(( 50000 * UNIT ))" >/dev/null

log "Deploy skimming_vault (TEST FIXTURE): deposit vUSDC, secretly skims 10 vGOLD"
VAULT=$(deploy_vault "$SAC_vUSDC" "$SAC_vGOLD")
echo "  skimming_vault = $VAULT"

log "Deploy evil_router (TEST FIXTURE): Soroswap-shaped swap that pays nothing, input goes to attacker"
EVIL=$(deploy_evil_router "$ATTACKER")
echo "  evil_router = $EVIL"

log "Write $OUT"
mkdir -p deployments
cat > "$OUT" <<EOF
{
  "network": "testnet",
  "rpcUrl": "$RPC_URL",
  "networkPassphrase": "$PASSPHRASE",
  "deployedAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "guard": "$GUARD",
  "admin": "$DEPLOYER",
  "tokens": {
    "vUSDC": { "sac": "$SAC_vUSDC", "issuer": "$ISSUER", "decimals": 7 },
    "vEURC": { "sac": "$SAC_vEURC", "issuer": "$ISSUER", "decimals": 7 },
    "vGOLD": { "sac": "$SAC_vGOLD", "issuer": "$ISSUER", "decimals": 7 },
    "XLM":   { "sac": "$XLM_SAC", "decimals": 7 }
  },
  "fixtures": {
    "fixtureAmm": "$AMM",
    "skimmingVault": "$VAULT",
    "evilRouter": "$EVIL"
  },
  "integrations": {
    "soroswapRouter": "CCJUD55AG6W5HAI5LRVNKAE5WDP5XGZBUDS5WNTIVDU7O264UZZE7BRD",
    "soroswapFactory": "CDP3HMUH6SMS3S7NPGNDJLULCOXXEPSHY4JKUKMBNQMATHDHWXRRJTBY",
    "soroswapPairUsdcEurc": null
  },
  "demoAccounts": {
    "user": "$USER_ADDR",
    "attacker": "$ATTACKER"
  }
}
EOF
cat "$OUT"
echo "Next: pnpm --dir scripts soroswap   (creates the Soroswap pair for the new tokens and fills soroswapPairUsdcEurc)"
echo "      pnpm --dir scripts ttl --days 60 --send   (keeps every demo entry alive through judging)"
log "Done"
