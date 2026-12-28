use crate::Letters;

pub struct Contexts<R, P, Z, D, T> {
    pub roster: R,
    pub planning: P,
    pub zones: Z,
    pub delivery: D,
    pub letters: Letters<T>,
}
