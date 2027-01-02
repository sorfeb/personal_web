import data from '../src/data/cardsList';

/** The front cards as the menu lists them, so moving a card does not break unrelated tests. */
export const HOME = data.home.map(({ title, route }) => ({ title, route }));

/** What the stack says when the nth card of Home is at the front. */
export const homePosition = (n: number) => `${n} of ${HOME.length}`;

/** The front card of each blade, in menu order. */
export const FRONT_CARDS = Object.values(data).map(([{ title, route }]) => ({ title, route }));
