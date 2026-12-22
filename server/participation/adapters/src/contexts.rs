use crate::Letters;

pub struct Contexts<R, P, D, T> {
    pub roster: R,
    pub planning: P,
    pub delivery: D,
    pub letters: Letters<T>,
}
