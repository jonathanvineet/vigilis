//! Guard unit tests. See docs/TESTING.md for the T-numbers.
//!
//! Rule zero: no `mock_all_auths()` anywhere in this file. Every call is
//! authorized with `mock_auths` describing the exact invocation tree, so a
//! test passing means the host accepted precisely the tree the user signed.

extern crate std;

use super::*;
use soroban_sdk::{
    contract, contractimpl, symbol_short,
    testutils::{Address as _, Ledger, MockAuth, MockAuthInvoke},
    token::{StellarAssetClient, TokenClient},
    Address, Env, Error, IntoVal, Symbol, Val, Vec,
};

// ---------------------------------------------------------------------------
// TEST FIXTURE: a deliberately configurable target. Not a real protocol.
// ---------------------------------------------------------------------------

#[contract]
pub struct FixtureTarget;

#[contractimpl]
impl FixtureTarget {
    /// Payout percentage for `swap`. Anyone may change it (stands in for a
    /// front-runner moving the price between simulation and inclusion).
    pub fn set_rate(env: Env, pct: i128) {
        env.storage().instance().set(&symbol_short!("rate"), &pct);
    }

    pub fn swap(env: Env, user: Address, token_in: Address, token_out: Address, amount_in: i128) -> i128 {
        user.require_auth();
        let pct: i128 = env.storage().instance().get(&symbol_short!("rate")).unwrap_or(100);
        let out = amount_in * pct / 100;
        let me = env.current_contract_address();
        TokenClient::new(&env, &token_in).transfer(&user, &me, &amount_in);
        TokenClient::new(&env, &token_out).transfer(&me, &user, &out);
        out
    }

    /// Looks like a deposit but also pulls a second token (third-token drain).
    pub fn deposit(env: Env, user: Address, token: Address, amount: i128, skim: Address, skim_amount: i128) {
        user.require_auth();
        let me = env.current_contract_address();
        TokenClient::new(&env, &token).transfer(&user, &me, &amount);
        TokenClient::new(&env, &skim).transfer(&user, &me, &skim_amount);
    }

    /// Takes the input, pays nothing, and claims a huge payout.
    pub fn lie(env: Env, user: Address, token_in: Address, amount_in: i128) -> i128 {
        user.require_auth();
        TokenClient::new(&env, &token_in).transfer(&user, env.current_contract_address(), &amount_in);
        1_000_000_000
    }

    pub fn fail(_env: Env) {
        panic!("target failure");
    }
}

// ---------------------------------------------------------------------------
// Setup helpers
// ---------------------------------------------------------------------------

const START_USDC: i128 = 1_000;
const START_GOLD: i128 = 50;
const POOL_EURC: i128 = 10_000;

struct T {
    env: Env,
    admin: Address,
    user: Address,
    guard: Address,
    target: Address,
    usdc: Address,
    eurc: Address,
    gold: Address,
}

impl T {
    fn client(&self) -> VigilisClient<'_> {
        VigilisClient::new(&self.env, &self.guard)
    }

    fn bal(&self, token: &Address, who: &Address) -> i128 {
        TokenClient::new(&self.env, token).balance(who)
    }

    /// Snapshot of every balance a test cares about, for rollback checks.
    fn snapshot(&self) -> std::vec::Vec<i128> {
        let mut v = std::vec::Vec::new();
        for tok in [&self.usdc, &self.eurc, &self.gold] {
            for who in [&self.user, &self.target] {
                v.push(self.bal(tok, who));
            }
        }
        v
    }
}

fn new_sac(env: &Env, issuer: &Address) -> Address {
    env.register_stellar_asset_contract_v2(issuer.clone()).address()
}

/// Mint with exactly the issuer's auth (setup only, but still not mock_all_auths).
fn mint(env: &Env, issuer: &Address, sac: &Address, to: &Address, amount: i128) {
    env.mock_auths(&[MockAuth {
        address: issuer,
        invoke: &MockAuthInvoke {
            contract: sac,
            fn_name: "mint",
            args: (to.clone(), amount).into_val(env),
            sub_invokes: &[],
        },
    }]);
    StellarAssetClient::new(env, sac).mint(to, &amount);
}

fn allow(env: &Env, guard: &Address, admin: &Address, token: &Address) {
    env.mock_auths(&[MockAuth {
        address: admin,
        invoke: &MockAuthInvoke {
            contract: guard,
            fn_name: "allow_token",
            args: (token.clone(),).into_val(env),
            sub_invokes: &[],
        },
    }]);
    VigilisClient::new(env, guard).allow_token(token);
}

fn setup() -> T {
    let env = Env::default();
    env.ledger().set_sequence_number(100);

    let admin = Address::generate(&env);
    let issuer = Address::generate(&env);
    let user = Address::generate(&env);

    let guard = env.register(Vigilis, (admin.clone(),));
    let target = env.register(FixtureTarget, ());

    let usdc = new_sac(&env, &issuer);
    let eurc = new_sac(&env, &issuer);
    let gold = new_sac(&env, &issuer);

    mint(&env, &issuer, &usdc, &user, START_USDC);
    mint(&env, &issuer, &gold, &user, START_GOLD);
    mint(&env, &issuer, &eurc, &target, POOL_EURC);

    for tok in [&usdc, &eurc, &gold] {
        allow(&env, &guard, &admin, tok);
    }

    T { env, admin, user, guard, target, usdc, eurc, gold }
}

fn bound(token: &Address, subject: &Address, min: i128, max: i128) -> Bound {
    Bound { token: token.clone(), subject: subject.clone(), min_delta: min, max_delta: max }
}

/// User signs `guard.execute(...)` with the given sub-invocation tree.
fn sign_execute(
    t: &T,
    func: &Symbol,
    args: &Vec<Val>,
    bounds: &Vec<Bound>,
    exp: u32,
    sub: &[MockAuthInvoke],
) {
    let root_args: Vec<Val> = (
        t.user.clone(),
        t.target.clone(),
        func.clone(),
        args.clone(),
        bounds.clone(),
        exp,
    )
        .into_val(&t.env);
    t.env.mock_auths(&[MockAuth {
        address: &t.user,
        invoke: &MockAuthInvoke {
            contract: &t.guard,
            fn_name: "execute",
            args: root_args,
            sub_invokes: sub,
        },
    }]);
}

fn swap_args(t: &T, amount: i128) -> Vec<Val> {
    (t.user.clone(), t.usdc.clone(), t.eurc.clone(), amount).into_val(&t.env)
}

/// Args of `token.transfer(user -> to, amount)`.
fn transfer_args(t: &T, to: &Address, amount: i128) -> Vec<Val> {
    (t.user.clone(), to.clone(), amount).into_val(&t.env)
}

/// Standard bounds for "spend at most 100 USDC, receive at least 95 EURC".
fn swap_bounds(t: &T) -> Vec<Bound> {
    Vec::from_array(
        &t.env,
        [
            bound(&t.usdc, &t.user, -100, 0),
            bound(&t.eurc, &t.user, 95, i128::MAX),
        ],
    )
}

/// User signs a guarded swap of `amount` with the complete, correct auth tree:
/// guard.execute -> target.swap -> usdc.transfer(user -> target).
fn sign_swap(t: &T, amount: i128, bounds: &Vec<Bound>, exp: u32) {
    let func = symbol_short!("swap");
    let args = swap_args(t, amount);
    sign_execute(
        t,
        &func,
        &args,
        bounds,
        exp,
        &[MockAuthInvoke {
            contract: &t.target,
            fn_name: "swap",
            args: args.clone(),
            sub_invokes: &[MockAuthInvoke {
                contract: &t.usdc,
                fn_name: "transfer",
                args: transfer_args(t, &t.target, amount),
                sub_invokes: &[],
            }],
        }],
    );
}

/// Submit a guarded swap (whatever was signed last).
fn submit_swap(t: &T, amount: i128, bounds: &Vec<Bound>, exp: u32) -> ExecResult {
    t.client().try_execute(
        &t.user,
        &t.target,
        &symbol_short!("swap"),
        &swap_args(t, amount),
        bounds,
        &exp,
    )
}

/// Sign and submit the same guarded swap of 100.
fn try_guarded_swap(t: &T, bounds: &Vec<Bound>, exp: u32) -> ExecResult {
    sign_swap(t, 100, bounds, exp);
    submit_swap(t, 100, bounds, exp)
}

/// Failure came from the host's auth check, not from the guard or target.
/// An auth failure that escapes the top-level frame is reported as
/// `Error(Auth, _)` or wrapped as `Error(Context, InvalidAction)`. Each
/// tamper test also runs the untampered call as a control, so a pass means
/// only the tampering made the difference.
fn is_auth_err(res: &ExecResult) -> bool {
    use soroban_sdk::xdr::{ScErrorCode, ScErrorType};
    match guard_err(res) {
        Some(e) => {
            e.is_type(ScErrorType::Auth)
                || e == Error::from_type_and_code(ScErrorType::Context, ScErrorCode::InvalidAction)
        }
        None => false,
    }
}

type ExecResult =
    Result<Result<Val, soroban_sdk::ConversionError>, Result<Error, soroban_sdk::InvokeError>>;

/// The contract-level error of a failed call, if the failure was one.
fn guard_err(res: &ExecResult) -> Option<Error> {
    match res {
        Err(Ok(e)) => Some(*e),
        _ => None,
    }
}

fn contract_err(code: u32) -> Error {
    Error::from_contract_error(code)
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

#[test]
fn version_and_admin() {
    let t = setup();
    assert_eq!(t.client().version(), 1);
    assert_eq!(t.client().admin(), t.admin);
    assert!(t.client().is_allowed(&t.usdc));
}

/// T1: outcome within bounds commits.
#[test]
fn t1_valid_swap_commits() {
    let t = setup();
    let res = try_guarded_swap(&t, &swap_bounds(&t), 200);
    assert!(res.is_ok(), "{res:?}");
    assert_eq!(t.bal(&t.usdc, &t.user), START_USDC - 100);
    assert_eq!(t.bal(&t.eurc, &t.user), 100);
}

/// T2: state changed after "preview" (rate 60%), so output is below the bound:
/// the guard reverts with 1000 + index and every balance is restored.
#[test]
fn t2_output_below_bound_reverts_and_rolls_back() {
    let t = setup();
    FixtureTargetClient::new(&t.env, &t.target).set_rate(&60);
    let before = t.snapshot();

    let res = try_guarded_swap(&t, &swap_bounds(&t), 200);

    assert_eq!(guard_err(&res), Some(contract_err(VIOLATION_BASE + 1)));
    assert_eq!(t.snapshot(), before, "target state must roll back");
}

/// Same scenario without the guard: the bad outcome goes through.
#[test]
fn t2b_unguarded_baseline_accepts_bad_outcome() {
    let t = setup();
    let tc = FixtureTargetClient::new(&t.env, &t.target);
    tc.set_rate(&60);
    t.env.mock_auths(&[MockAuth {
        address: &t.user,
        invoke: &MockAuthInvoke {
            contract: &t.target,
            fn_name: "swap",
            args: swap_args(&t, 100),
            sub_invokes: &[MockAuthInvoke {
                contract: &t.usdc,
                fn_name: "transfer",
                args: transfer_args(&t, &t.target, 100),
                sub_invokes: &[],
            }],
        },
    }]);
    tc.swap(&t.user, &t.usdc, &t.eurc, &100);
    assert_eq!(t.bal(&t.eurc, &t.user), 60);
}

/// T3 + T4: a "deposit" that also drains a third token. Preserving GOLD reverts it.
#[test]
fn t4_third_token_drain_reverts() {
    let t = setup();
    let func = Symbol::new(&t.env, "deposit");
    let args: Vec<Val> =
        (t.user.clone(), t.usdc.clone(), 100_i128, t.gold.clone(), 10_i128).into_val(&t.env);
    let bounds = Vec::from_array(
        &t.env,
        [
            bound(&t.usdc, &t.user, -100, 0),
            bound(&t.gold, &t.user, 0, i128::MAX),
        ],
    );
    sign_execute(
        &t,
        &func,
        &args,
        &bounds,
        200,
        &[MockAuthInvoke {
            contract: &t.target,
            fn_name: "deposit",
            args: args.clone(),
            sub_invokes: &[
                MockAuthInvoke {
                    contract: &t.usdc,
                    fn_name: "transfer",
                    args: transfer_args(&t, &t.target, 100),
                    sub_invokes: &[],
                },
                MockAuthInvoke {
                    contract: &t.gold,
                    fn_name: "transfer",
                    args: transfer_args(&t, &t.target, 10),
                    sub_invokes: &[],
                },
            ],
        }],
    );
    let before = t.snapshot();
    let res = t
        .client()
        .try_execute(&t.user, &t.target, &func, &args, &bounds, &200);
    assert_eq!(guard_err(&res), Some(contract_err(VIOLATION_BASE + 1)));
    assert_eq!(t.snapshot(), before);
}

/// T5a: user signed strict bounds; attacker submits weaker bounds. Auth fails.
/// Control: the exact signed call succeeds, so only the tampering caused failure.
#[test]
fn t5_tampered_bounds_rejected() {
    let t = setup();
    let signed = swap_bounds(&t);
    let weakened = Vec::from_array(
        &t.env,
        [
            bound(&t.usdc, &t.user, -100, 0),
            bound(&t.eurc, &t.user, 0, i128::MAX),
        ],
    );
    sign_swap(&t, 100, &signed, 200);
    let before = t.snapshot();
    let res = submit_swap(&t, 100, &weakened, 200);
    assert!(is_auth_err(&res), "{res:?}");
    assert_eq!(t.snapshot(), before);

    sign_swap(&t, 100, &signed, 200);
    assert!(submit_swap(&t, 100, &signed, 200).is_ok());
}

/// T5b: signed amount 100, submitted amount 500.
#[test]
fn t5_tampered_args_rejected() {
    let t = setup();
    let bounds = swap_bounds(&t);
    sign_swap(&t, 100, &bounds, 200);
    let res = submit_swap(&t, 500, &bounds, 200);
    assert!(is_auth_err(&res), "{res:?}");
    assert_eq!(t.bal(&t.usdc, &t.user), START_USDC);

    sign_swap(&t, 100, &bounds, 200);
    assert!(submit_swap(&t, 100, &bounds, 200).is_ok());
}

/// T5c: signed expiry 150, submitted expiry 10_000.
#[test]
fn t5_tampered_expiry_rejected() {
    let t = setup();
    let bounds = swap_bounds(&t);
    sign_swap(&t, 100, &bounds, 150);
    let res = submit_swap(&t, 100, &bounds, 10_000);
    assert!(is_auth_err(&res), "{res:?}");

    sign_swap(&t, 100, &bounds, 150);
    assert!(submit_swap(&t, 100, &bounds, 150).is_ok());
}

/// T5d: signed for one target, submitted against a different contract.
#[test]
fn t5_tampered_target_rejected() {
    let t = setup();
    let bounds = swap_bounds(&t);
    let other_target = t.env.register(FixtureTarget, ());
    sign_swap(&t, 100, &bounds, 200);
    let res = t.client().try_execute(
        &t.user,
        &other_target,
        &symbol_short!("swap"),
        &swap_args(&t, 100),
        &bounds,
        &200,
    );
    assert!(is_auth_err(&res), "{res:?}");
}

/// Auth tree without the nested token transfer: the target's pull must fail.
#[test]
fn nested_transfer_needs_signed_subtree() {
    let t = setup();
    let func = symbol_short!("swap");
    let args = swap_args(&t, 100);
    let bounds = swap_bounds(&t);
    sign_execute(
        &t,
        &func,
        &args,
        &bounds,
        200,
        &[MockAuthInvoke {
            contract: &t.target,
            fn_name: "swap",
            args: args.clone(),
            sub_invokes: &[], // missing usdc.transfer
        }],
    );
    let res = t
        .client()
        .try_execute(&t.user, &t.target, &func, &args, &bounds, &200);
    assert!(is_auth_err(&res), "{res:?}");
    assert_eq!(t.bal(&t.usdc, &t.user), START_USDC);
}

/// T6: expired intent.
#[test]
fn t6_expired_rejected() {
    let t = setup();
    let res = try_guarded_swap(&t, &swap_bounds(&t), 99); // ledger is 100
    assert_eq!(guard_err(&res), Some(GuardError::Expired.into()));
}

/// Expiry is inclusive: expires_ledger == current ledger still executes.
#[test]
fn t6_expiry_inclusive() {
    let t = setup();
    assert!(try_guarded_swap(&t, &swap_bounds(&t), 100).is_ok());
}

/// T7: malformed bound lists.
#[test]
fn t7_empty_bounds() {
    let t = setup();
    let res = try_guarded_swap(&t, &Vec::new(&t.env), 200);
    assert_eq!(guard_err(&res), Some(GuardError::EmptyBounds.into()));
}

#[test]
fn t7_too_many_bounds() {
    let t = setup();
    let mut bounds = Vec::new(&t.env);
    for _ in 0..(MAX_BOUNDS + 1) {
        bounds.push_back(bound(&t.usdc, &Address::generate(&t.env), i128::MIN, i128::MAX));
    }
    let res = try_guarded_swap(&t, &bounds, 200);
    assert_eq!(guard_err(&res), Some(GuardError::TooManyBounds.into()));
}

#[test]
fn t7_max_bounds_allowed() {
    let t = setup();
    let mut bounds = swap_bounds(&t);
    while bounds.len() < MAX_BOUNDS {
        bounds.push_back(bound(&t.gold, &Address::generate(&t.env), 0, 0));
    }
    assert!(try_guarded_swap(&t, &bounds, 200).is_ok());
}

#[test]
fn t7_duplicate_bound() {
    let t = setup();
    let bounds = Vec::from_array(
        &t.env,
        [
            bound(&t.usdc, &t.user, -100, 0),
            bound(&t.usdc, &t.user, -50, 0),
        ],
    );
    let res = try_guarded_swap(&t, &bounds, 200);
    assert_eq!(guard_err(&res), Some(GuardError::DuplicateBound.into()));
}

#[test]
fn t7_invalid_range() {
    let t = setup();
    let bounds = Vec::from_array(&t.env, [bound(&t.usdc, &t.user, 1, 0)]);
    let res = try_guarded_swap(&t, &bounds, 200);
    assert_eq!(guard_err(&res), Some(GuardError::InvalidRange.into()));
}

/// T8: token not on the allowlist.
#[test]
fn t8_token_not_allowed() {
    let t = setup();
    let rogue = new_sac(&t.env, &Address::generate(&t.env));
    let bounds = Vec::from_array(&t.env, [bound(&rogue, &t.user, 0, 0)]);
    let res = try_guarded_swap(&t, &bounds, 200);
    assert_eq!(guard_err(&res), Some(GuardError::TokenNotAllowed.into()));
}

/// T8b: a disallowed token is rejected again.
#[test]
fn t8_disallow_token() {
    let t = setup();
    t.env.mock_auths(&[MockAuth {
        address: &t.admin,
        invoke: &MockAuthInvoke {
            contract: &t.guard,
            fn_name: "disallow_token",
            args: (t.eurc.clone(),).into_val(&t.env),
            sub_invokes: &[],
        },
    }]);
    t.client().disallow_token(&t.eurc);
    assert!(!t.client().is_allowed(&t.eurc));
    let res = try_guarded_swap(&t, &swap_bounds(&t), 200);
    assert_eq!(guard_err(&res), Some(GuardError::TokenNotAllowed.into()));
}

/// T9: target failure propagates; it is not reported as a bound violation.
#[test]
fn t9_target_failure_propagates() {
    let t = setup();
    let func = symbol_short!("fail");
    let args: Vec<Val> = Vec::new(&t.env);
    let bounds = Vec::from_array(&t.env, [bound(&t.usdc, &t.user, 0, 0)]);
    sign_execute(&t, &func, &args, &bounds, 200, &[]);
    let res = t
        .client()
        .try_execute(&t.user, &t.target, &func, &args, &bounds, &200);
    assert!(res.is_err());
    assert!(!matches!(res, Err(Ok(e)) if e == contract_err(VIOLATION_BASE)));
}

/// Target's return value is ignored: it claims a payout but pays nothing.
#[test]
fn lying_return_value_is_not_trusted() {
    let t = setup();
    let func = symbol_short!("lie");
    let args: Vec<Val> = (t.user.clone(), t.usdc.clone(), 100_i128).into_val(&t.env);
    let bounds = Vec::from_array(
        &t.env,
        [
            bound(&t.eurc, &t.user, 1, i128::MAX),
            bound(&t.usdc, &t.user, -100, 0),
        ],
    );
    sign_execute(
        &t,
        &func,
        &args,
        &bounds,
        200,
        &[MockAuthInvoke {
            contract: &t.target,
            fn_name: "lie",
            args: args.clone(),
            sub_invokes: &[MockAuthInvoke {
                contract: &t.usdc,
                fn_name: "transfer",
                args: transfer_args(&t, &t.target, 100),
                sub_invokes: &[],
            }],
        }],
    );
    let res = t
        .client()
        .try_execute(&t.user, &t.target, &func, &args, &bounds, &200);
    assert_eq!(guard_err(&res), Some(contract_err(VIOLATION_BASE)));
    assert_eq!(t.bal(&t.usdc, &t.user), START_USDC);
}

/// Exact-delta bounds (min == max) pass when hit exactly.
#[test]
fn exact_delta_bound() {
    let t = setup();
    let bounds = Vec::from_array(
        &t.env,
        [
            bound(&t.usdc, &t.user, -100, -100),
            bound(&t.eurc, &t.user, 100, 100),
        ],
    );
    assert!(try_guarded_swap(&t, &bounds, 200).is_ok());
}

/// Bounds on a non-user subject (the pool) are read-only assertions.
#[test]
fn bound_on_other_subject() {
    let t = setup();
    let bounds = Vec::from_array(
        &t.env,
        [
            bound(&t.eurc, &t.user, 95, i128::MAX),
            bound(&t.usdc, &t.target, 100, 100),
        ],
    );
    assert!(try_guarded_swap(&t, &bounds, 200).is_ok());
}

/// T11: admin functions require admin auth.
#[test]
fn t11_allow_token_requires_admin() {
    let t = setup();
    let other = new_sac(&t.env, &Address::generate(&t.env));
    let intruder = Address::generate(&t.env);
    t.env.mock_auths(&[MockAuth {
        address: &intruder,
        invoke: &MockAuthInvoke {
            contract: &t.guard,
            fn_name: "allow_token",
            args: (other.clone(),).into_val(&t.env),
            sub_invokes: &[],
        },
    }]);
    assert!(t.client().try_allow_token(&other).is_err());
    assert!(!t.client().is_allowed(&other));
}

#[test]
fn t11_disallow_token_requires_admin() {
    let t = setup();
    t.env.mock_auths(&[]);
    assert!(t.client().try_disallow_token(&t.usdc).is_err());
    assert!(t.client().is_allowed(&t.usdc));
}
