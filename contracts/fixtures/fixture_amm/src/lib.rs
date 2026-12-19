#![no_std]
//! TEST FIXTURE: a minimal constant-product pool (x * y = k, 0.3% fee) used to
//! demonstrate VIGILIS. It is NOT a real protocol and must never be presented
//! as one. Anyone can swap, so an "attacker" account can move the price
//! between a user's simulation and inclusion.
//!
//! The pool has its own `min_out` check, as real AMMs do. The demo shows that
//! a frontend passing `min_out = 0` disables it, while VIGILIS bounds still hold.

use soroban_sdk::{contract, contracterror, contractimpl, contracttype, panic_with_error, token, Address, Env};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum AmmError {
    UnknownToken = 1,
    NonPositiveAmount = 2,
    SlippageExceeded = 3,
    InsufficientLiquidity = 4,
    Overflow = 5,
}

#[contracttype]
#[derive(Clone)]
enum Key {
    TokenA,
    TokenB,
    ReserveA,
    ReserveB,
}

const FEE_NUM: i128 = 997;
const FEE_DEN: i128 = 1000;
const DAY_IN_LEDGERS: u32 = 17_280;

#[contract]
pub struct FixtureAmm;

#[contractimpl]
impl FixtureAmm {
    pub fn __constructor(env: Env, token_a: Address, token_b: Address) {
        let s = env.storage().instance();
        s.set(&Key::TokenA, &token_a);
        s.set(&Key::TokenB, &token_b);
        s.set(&Key::ReserveA, &0_i128);
        s.set(&Key::ReserveB, &0_i128);
        bump(&env);
    }

    pub fn add_liquidity(env: Env, from: Address, amount_a: i128, amount_b: i128) {
        from.require_auth();
        if amount_a <= 0 || amount_b <= 0 {
            panic_with_error!(&env, AmmError::NonPositiveAmount);
        }
        let (a, b) = tokens(&env);
        let me = env.current_contract_address();
        token::TokenClient::new(&env, &a).transfer(&from, &me, &amount_a);
        token::TokenClient::new(&env, &b).transfer(&from, &me, &amount_b);
        let (ra, rb) = Self::reserves(env.clone());
        set_reserves(&env, add(&env, ra, amount_a), add(&env, rb, amount_b));
    }

    /// Swap `amount_in` of `token_in` for the other token. Pays to `user`.
    pub fn swap(env: Env, user: Address, token_in: Address, amount_in: i128, min_out: i128) -> i128 {
        user.require_auth();
        let (a, b) = tokens(&env);
        let a_to_b = side(&env, &token_in, &a, &b);
        let out = Self::quote(env.clone(), token_in.clone(), amount_in);
        if out < min_out {
            panic_with_error!(&env, AmmError::SlippageExceeded);
        }
        let me = env.current_contract_address();
        let token_out = if a_to_b { &b } else { &a };
        token::TokenClient::new(&env, &token_in).transfer(&user, &me, &amount_in);
        token::TokenClient::new(&env, token_out).transfer(&me, &user, &out);

        let (ra, rb) = Self::reserves(env.clone());
        if a_to_b {
            set_reserves(&env, add(&env, ra, amount_in), sub(&env, rb, out));
        } else {
            set_reserves(&env, sub(&env, ra, out), add(&env, rb, amount_in));
        }
        out
    }

    pub fn quote(env: Env, token_in: Address, amount_in: i128) -> i128 {
        if amount_in <= 0 {
            panic_with_error!(&env, AmmError::NonPositiveAmount);
        }
        let (a, b) = tokens(&env);
        let (ra, rb) = Self::reserves(env.clone());
        let (r_in, r_out) = if side(&env, &token_in, &a, &b) { (ra, rb) } else { (rb, ra) };
        if r_in <= 0 || r_out <= 0 {
            panic_with_error!(&env, AmmError::InsufficientLiquidity);
        }
        let in_fee = mul(&env, amount_in, FEE_NUM);
        let num = mul(&env, in_fee, r_out);
        let den = add(&env, mul(&env, r_in, FEE_DEN), in_fee);
        num / den
    }

    pub fn reserves(env: Env) -> (i128, i128) {
        let s = env.storage().instance();
        (
            s.get(&Key::ReserveA).unwrap_or(0),
            s.get(&Key::ReserveB).unwrap_or(0),
        )
    }

    pub fn tokens(env: Env) -> (Address, Address) {
        tokens(&env)
    }
}

fn tokens(env: &Env) -> (Address, Address) {
    let s = env.storage().instance();
    (s.get(&Key::TokenA).unwrap(), s.get(&Key::TokenB).unwrap())
}

/// true if `token_in` is token A (swap A -> B).
fn side(env: &Env, token_in: &Address, a: &Address, b: &Address) -> bool {
    if token_in == a {
        true
    } else if token_in == b {
        false
    } else {
        panic_with_error!(env, AmmError::UnknownToken)
    }
}

fn set_reserves(env: &Env, ra: i128, rb: i128) {
    let s = env.storage().instance();
    s.set(&Key::ReserveA, &ra);
    s.set(&Key::ReserveB, &rb);
    bump(env);
}

fn bump(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(7 * DAY_IN_LEDGERS, 30 * DAY_IN_LEDGERS);
}

fn add(env: &Env, x: i128, y: i128) -> i128 {
    x.checked_add(y).unwrap_or_else(|| panic_with_error!(env, AmmError::Overflow))
}
fn sub(env: &Env, x: i128, y: i128) -> i128 {
    x.checked_sub(y).unwrap_or_else(|| panic_with_error!(env, AmmError::Overflow))
}
fn mul(env: &Env, x: i128, y: i128) -> i128 {
    x.checked_mul(y).unwrap_or_else(|| panic_with_error!(env, AmmError::Overflow))
}

#[cfg(test)]
mod test {
    extern crate std;
    use super::*;
    use soroban_sdk::{
        testutils::{Address as _, MockAuth, MockAuthInvoke},
        token::StellarAssetClient,
        IntoVal,
    };

    fn mint(env: &Env, issuer: &Address, sac: &Address, to: &Address, amt: i128) {
        env.mock_auths(&[MockAuth {
            address: issuer,
            invoke: &MockAuthInvoke { contract: sac, fn_name: "mint", args: (to.clone(), amt).into_val(env), sub_invokes: &[] },
        }]);
        StellarAssetClient::new(env, sac).mint(to, &amt);
    }

    fn swap_auth<'a>(env: &Env, user: &'a Address, amm: &'a Address, tin: &'a Address, amt: i128, min: i128) {
        env.mock_auths(&[MockAuth {
            address: user,
            invoke: &MockAuthInvoke {
                contract: amm,
                fn_name: "swap",
                args: (user.clone(), tin.clone(), amt, min).into_val(env),
                sub_invokes: &[MockAuthInvoke {
                    contract: tin,
                    fn_name: "transfer",
                    args: (user.clone(), amm.clone(), amt).into_val(env),
                    sub_invokes: &[],
                }],
            },
        }]);
    }

    #[test]
    fn quote_swap_and_slippage() {
        let env = Env::default();
        let issuer = Address::generate(&env);
        let lp = Address::generate(&env);
        let user = Address::generate(&env);
        let a = env.register_stellar_asset_contract_v2(issuer.clone()).address();
        let b = env.register_stellar_asset_contract_v2(issuer.clone()).address();
        let amm = env.register(FixtureAmm, (a.clone(), b.clone()));
        let c = FixtureAmmClient::new(&env, &amm);

        mint(&env, &issuer, &a, &lp, 10_000);
        mint(&env, &issuer, &b, &lp, 10_000);
        mint(&env, &issuer, &a, &user, 1_000);
        env.mock_auths(&[MockAuth {
            address: &lp,
            invoke: &MockAuthInvoke {
                contract: &amm,
                fn_name: "add_liquidity",
                args: (lp.clone(), 10_000_i128, 10_000_i128).into_val(&env),
                sub_invokes: &[
                    MockAuthInvoke { contract: &a, fn_name: "transfer", args: (lp.clone(), amm.clone(), 10_000_i128).into_val(&env), sub_invokes: &[] },
                    MockAuthInvoke { contract: &b, fn_name: "transfer", args: (lp.clone(), amm.clone(), 10_000_i128).into_val(&env), sub_invokes: &[] },
                ],
            },
        }]);
        c.add_liquidity(&lp, &10_000, &10_000);

        let q = c.quote(&a, &100);
        assert_eq!(q, 98); // 100*997*10000 / (10000*1000 + 99700) = 98.7 -> 98

        // Own min_out check rejects.
        swap_auth(&env, &user, &amm, &a, 100, q + 1);
        assert!(c.try_swap(&user, &a, &100, &(q + 1)).is_err());

        swap_auth(&env, &user, &amm, &a, 100, q);
        assert_eq!(c.swap(&user, &a, &100, &q), q);
        assert_eq!(c.reserves(), (10_100, 10_000 - q));
        assert_eq!(token::TokenClient::new(&env, &b).balance(&user), q);
    }
}
