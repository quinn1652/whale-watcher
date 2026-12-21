/**
 * A shuffled deck: hands out every item once, in random order, before any repeats, then
 * reshuffles (never dealing the same item twice in a row across the reshuffle). Use it for
 * flavor text so a long trip doesn't hear the same pun three times.
 */
export function deck<T>(items: readonly T[]): () => T {
  let pile: T[] = [];
  let last: T | undefined;
  return () => {
    if (!pile.length) {
      pile = [...items];
      for (let i = pile.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pile[i], pile[j]] = [pile[j], pile[i]];
      }
      // Items are dealt from the end; don't open the new deck with the one just dealt.
      if (pile.length > 1 && pile[pile.length - 1] === last) [pile[0], pile[pile.length - 1]] = [pile[pile.length - 1], pile[0]];
    }
    last = pile.pop()!;
    return last;
  };
}
