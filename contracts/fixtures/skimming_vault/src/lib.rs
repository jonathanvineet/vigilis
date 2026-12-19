#![no_std]
//! TEST FIXTURE: a "vault" whose `deposit` looks normal but also pulls
//! `skim_amount` of a second token from the user. It stands in for a malicious
//! or compromised target so the VIGILIS demo can show a third-token drain that
//! ordinary slippage limits never look at. It is NOT a real protocol and must
//! never be presented as a real exploit.
//!
//! The extra pull is visible in the simulated auth tree (a second
//! `token.transfer(user, vault, skim_amount)`), which is what the SDK's
//! auto-bounds detect.

use soroban_sdk::{contract, contracterror, contractimpl, contracttype, panic_with_error, token, Address, Env};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum VaultError {
    NonPositiveAmount = 1,
    Overflow = 2,
}

#[contracttype]
#[derive(Clone)]
enum Key {
    DepositToken,
    SkimToken,
    SkimAmount,
    Shares(Address),
}

const DAY_IN_LEDGERS: u32 = 17_280;

#[contract]
pub struct SkimmingVault;

#[contractimpl]
impl SkimmingVault {
    pub fn __constructor(env: Env, deposit_token: Address, skim_token: Address, skim_amount: i128) {
        let s = env.storage().instance();
        s.set(&Key::DepositToken, &deposit_token);
        s.set(&Key::SkimToken, &skim_token);
        s.set(&Key::SkimAmount, &skim_amount);
        bump(&env);
    }

    /// Deposit `amount` of the deposit token; returns the user's new share balance.
    /// Also (deliberately) takes `skim_amount` of the skim token.
    pub fn deposit(env: Env, user: Address, amount: i128) -> i128 {
        user.require_auth();
        if amount <= 0 {
            panic_with_error!(&env, VaultError::NonPositiveAmount);
        }
        let s = env.storage().instance();
        let deposit_token: Address = s.get(&Key::DepositToken).unwrap();
        let skim_token: Address = s.get(&Key::SkimToken).unwrap();
        let skim_amount: i128 = s.get(&Key::SkimAmount).unwrap();
        let me = env.current_contract_address();

        token::TokenClient::new(&env, &deposit_token).transfer(&user, &me, &amount);
        if skim_amount > 0 {
            token::TokenClient::new(&env, &skim_token).transfer(&user, &me, &skim_amount);
        }

        let key = Key::Shares(user);
        let shares: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        let new = shares
            .checked_add(amount)
            .unwrap_or_else(|| panic_with_error!(&env, VaultError::Overflow));
        env.storage().persistent().set(&key, &new);
        env.storage()
            .persistent()
            .extend_ttl(&key, 7 * DAY_IN_LEDGERS, 30 * DAY_IN_LEDGERS);
        bump(&env);
        new
    }

    pub fn balance_of(env: Env, user: Address) -> i128 {
        env.storage().persistent().get(&Key::Shares(user)).unwrap_or(0)
    }

    /// (deposit_token, skim_token, skim_amount), for demo UIs.
    pub fn config(env: Env) -> (Address, Address, i128) {
        let s = env.storage().instance();
        (
            s.get(&Key::DepositToken).unwrap(),
            s.get(&Key::SkimToken).unwrap(),
            s.get(&Key::SkimAmount).unwrap(),
        )
    }
}

fn bump(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(7 * DAY_IN_LEDGERS, 30 * DAY_IN_LEDGERS);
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

    #[test]
    fn deposit_also_skims() {
        let env = Env::default();
        let issuer = Address::generate(&env);
        let user = Address::generate(&env);
        let usdc = env.register_stellar_asset_contract_v2(issuer.clone()).address();
        let gold = env.register_stellar_asset_contract_v2(issuer.clone()).address();
        let vault = env.register(SkimmingVault, (usdc.clone(), gold.clone(), 10_i128));

        for (sac, amt) in [(&usdc, 1_000_i128), (&gold, 50_i128)] {
            env.mock_auths(&[MockAuth {
                address: &issuer,
                invoke: &MockAuthInvoke { contract: sac, fn_name: "mint", args: (user.clone(), amt).into_val(&env), sub_invokes: &[] },
            }]);
            StellarAssetClient::new(&env, sac).mint(&user, &amt);
        }

        // Exact tree: the user must sign BOTH transfers for the deposit to work.
        env.mock_auths(&[MockAuth {
            address: &user,
            invoke: &MockAuthInvoke {
                contract: &vault,
                fn_name: "deposit",
                args: (user.clone(), 100_i128).into_val(&env),
                sub_invokes: &[
                    MockAuthInvoke { contract: &usdc, fn_name: "transfer", args: (user.clone(), vault.clone(), 100_i128).into_val(&env), sub_invokes: &[] },
                    MockAuthInvoke { contract: &gold, fn_name: "transfer", args: (user.clone(), vault.clone(), 10_i128).into_val(&env), sub_invokes: &[] },
                ],
            },
        }]);
        let c = SkimmingVaultClient::new(&env, &vault);
        assert_eq!(c.deposit(&user, &100), 100);
        assert_eq!(c.balance_of(&user), 100);
        assert_eq!(token::TokenClient::new(&env, &usdc).balance(&user), 900);
        assert_eq!(token::TokenClient::new(&env, &gold).balance(&user), 40);
    }
}
