#![no_std]
//! Vigilis guard: user-signed balance postconditions around any Soroban call.
//! Design: docs/ARCHITECTURE.md · ABI: docs/INTERFACES.md

use soroban_sdk::{contract, contractimpl, Env};

pub const VERSION: u32 = 1;

#[contract]
pub struct Vigilis;

#[contractimpl]
impl Vigilis {
    pub fn version(_env: Env) -> u32 {
        VERSION
    }
}

#[cfg(test)]
mod test;
