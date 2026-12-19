#![no_std]
//! VIGILIS guard: user-signed balance postconditions around any Soroban call.
//!
//! `execute` snapshots allowlisted SAC balances, invokes an arbitrary target,
//! re-reads the balances and panics if any signed bound is violated. The panic
//! rolls back every state change made by the target in the same transaction.
//!
//! Design: docs/ARCHITECTURE.md · ABI and error codes: docs/INTERFACES.md

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, token,
    Address, Env, Error, Symbol, Val, Vec,
};

pub const VERSION: u32 = 1;
pub const MAX_BOUNDS: u32 = 8;
/// A violated bound at index `i` fails with contract error `VIOLATION_BASE + i`.
pub const VIOLATION_BASE: u32 = 1000;

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 7 * DAY_IN_LEDGERS;
const TTL_EXTEND_TO: u32 = 30 * DAY_IN_LEDGERS;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum GuardError {
    Expired = 1,
    EmptyBounds = 2,
    TooManyBounds = 3,
    DuplicateBound = 4,
    InvalidRange = 5,
    TokenNotAllowed = 6,
    Overflow = 7,
    NotInitialized = 8,
}

/// Net balance change of `subject` on `token` must satisfy
/// `min_delta <= after - before <= max_delta` (both inclusive).
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Bound {
    pub token: Address,
    pub subject: Address,
    pub min_delta: i128,
    pub max_delta: i128,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Admin,
    Token(Address),
}

/// Emitted only when every bound held. Rolled back with the tx otherwise.
#[contractevent(topics = ["vigilis", "ok"], data_format = "map")]
pub struct Guarded {
    pub user: Address,
    pub target: Address,
    pub func: Symbol,
    pub deltas: Vec<i128>,
}

#[contract]
pub struct Vigilis;

#[contractimpl]
impl Vigilis {
    pub fn __constructor(env: Env, admin: Address) {
        env.storage().instance().set(&DataKey::Admin, &admin);
        bump_instance(&env);
    }

    /// Invoke `target.func(args)` on behalf of `user` and enforce `bounds`.
    ///
    /// Parameters are flat so `user.require_auth()` binds every one of them.
    pub fn execute(
        env: Env,
        user: Address,
        target: Address,
        func: Symbol,
        args: Vec<Val>,
        bounds: Vec<Bound>,
        expires_ledger: u32,
    ) -> Val {
        user.require_auth();

        if env.ledger().sequence() > expires_ledger {
            panic_with_error!(&env, GuardError::Expired);
        }
        validate_bounds(&env, &bounds);
        bump_instance(&env);

        let mut before: Vec<i128> = Vec::new(&env);
        for b in bounds.iter() {
            before.push_back(token::TokenClient::new(&env, &b.token).balance(&b.subject));
        }

        // A failing target panics here and the whole invocation fails with it.
        // The return value is passed through but never trusted.
        let ret: Val = env.invoke_contract(&target, &func, args);

        let mut deltas: Vec<i128> = Vec::new(&env);
        for (i, b) in bounds.iter().enumerate() {
            let after = token::TokenClient::new(&env, &b.token).balance(&b.subject);
            let delta = match after.checked_sub(before.get_unchecked(i as u32)) {
                Some(d) => d,
                None => panic_with_error!(&env, GuardError::Overflow),
            };
            if delta < b.min_delta || delta > b.max_delta {
                panic_with_error!(&env, Error::from_contract_error(VIOLATION_BASE + i as u32));
            }
            deltas.push_back(delta);
        }

        Guarded { user, target, func, deltas }.publish(&env);
        ret
    }

    pub fn allow_token(env: Env, token: Address) {
        read_admin(&env).require_auth();
        let key = DataKey::Token(token);
        env.storage().persistent().set(&key, &true);
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
        bump_instance(&env);
    }

    pub fn disallow_token(env: Env, token: Address) {
        read_admin(&env).require_auth();
        env.storage().persistent().remove(&DataKey::Token(token));
        bump_instance(&env);
    }

    pub fn is_allowed(env: Env, token: Address) -> bool {
        is_allowed(&env, &token)
    }

    pub fn admin(env: Env) -> Address {
        read_admin(&env)
    }

    pub fn version(_env: Env) -> u32 {
        VERSION
    }
}

fn validate_bounds(env: &Env, bounds: &Vec<Bound>) {
    let n = bounds.len();
    if n == 0 {
        panic_with_error!(env, GuardError::EmptyBounds);
    }
    if n > MAX_BOUNDS {
        panic_with_error!(env, GuardError::TooManyBounds);
    }
    for i in 0..n {
        let b = bounds.get_unchecked(i);
        if b.min_delta > b.max_delta {
            panic_with_error!(env, GuardError::InvalidRange);
        }
        if !is_allowed(env, &b.token) {
            panic_with_error!(env, GuardError::TokenNotAllowed);
        }
        for j in (i + 1)..n {
            let o = bounds.get_unchecked(j);
            if o.token == b.token && o.subject == b.subject {
                panic_with_error!(env, GuardError::DuplicateBound);
            }
        }
    }
}

fn is_allowed(env: &Env, token: &Address) -> bool {
    let key = DataKey::Token(token.clone());
    let allowed = env.storage().persistent().get(&key).unwrap_or(false);
    if allowed {
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    }
    allowed
}

fn read_admin(env: &Env) -> Address {
    match env.storage().instance().get(&DataKey::Admin) {
        Some(a) => a,
        None => panic_with_error!(env, GuardError::NotInitialized),
    }
}

fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
}

#[cfg(test)]
mod test;
