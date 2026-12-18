use super::*;

#[test]
fn version_is_one() {
    let env = Env::default();
    let id = env.register(Vigilis, ());
    let client = VigilisClient::new(&env, &id);
    assert_eq!(client.version(), 1);
}
