#!/usr/bin/env bash
# One command that checks everything and prints PASS or FAIL.
#   ./scripts/verify.sh          contracts (incl. Base mainnet fork replay) + app types, unit tests, build
#   ./scripts/verify.sh --e2e    also the local end-to-end rehearsal on an anvil fork of Base Sepolia
# Needs: Foundry (forge, anvil), Node 20+, pnpm. Network access to public Base RPCs. No keys, no wallet.
set -uo pipefail
cd "$(dirname "$0")/.."
fail=0
step() { printf '\n== %s\n' "$1"; }
run() { if "$@"; then echo "   PASS"; else echo "   FAIL"; fail=1; fi; }

step "contracts: forge test (unit, fuzz, invariant, Base mainnet fork replay)"
run bash -c 'cd contracts && forge test'
step "app: install"
run bash -c 'cd app && pnpm install --frozen-lockfile --silent'
step "app: sync ABIs + bytecode from the tested contracts"
run bash -c 'cd contracts && forge build -q && cd ../app && node scripts/sync-contracts.mjs'
step "app: type check"
run bash -c 'cd app && pnpm -s lint'
step "app: unit tests"
run bash -c 'cd app && pnpm -s test'
step "app: production build"
run bash -c 'cd app && pnpm -s build >/dev/null'
if [[ "${1:-}" == "--e2e" ]]; then
  step "end to end: anvil fork of Base Sepolia, real app build, 3 players, settle, void, badge"
  run bash -c 'cd app && pnpm -s e2e:local'
fi
echo
if [[ $fail == 0 ]]; then echo "PASS"; else echo "FAIL"; exit 1; fi
