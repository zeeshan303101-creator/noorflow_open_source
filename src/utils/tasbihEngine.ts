export interface TasbihItemSpec<K extends string = string> {
  key: K;
  target: number;
}

export interface TasbihTapStep<K extends string = string> {
  didIncrement: boolean;
  incrementedKey: K | null;
  nextKey: K;
  nextCounts: Record<K, number>;
  milestone: boolean;
  allComplete: boolean;
}

/** Synchronously computes one Tasbih tap transition using latest counts so rapid bursts never drop taps. */
export function advanceTasbihTap<K extends string>(
  items: readonly TasbihItemSpec<K>[],
  currentCounts: Record<K, number>,
  currentKey: K
): TasbihTapStep<K> {
  const currentItem = items.find((i) => i.key === currentKey) || items[0];
  const currVal = currentCounts[currentItem.key] || 0;

  if (currVal >= currentItem.target) {
    const nextIncomplete = items.find((d) => (currentCounts[d.key] || 0) < d.target);
    if (nextIncomplete) {
      // Immediately advance AND count this tap onto the next incomplete Tasbih set
      const rolledVal = (currentCounts[nextIncomplete.key] || 0) + 1;
      const nextCounts = { ...currentCounts, [nextIncomplete.key]: rolledVal };
      const finishedRolled = rolledVal >= nextIncomplete.target;
      const afterRolled = finishedRolled
        ? items.find((d) => (nextCounts[d.key] || 0) < d.target)
        : nextIncomplete;
      const allComplete = items.every((d) => (nextCounts[d.key] || 0) >= d.target);
      return {
        didIncrement: true,
        incrementedKey: nextIncomplete.key,
        nextKey: afterRolled ? afterRolled.key : nextIncomplete.key,
        nextCounts,
        milestone: finishedRolled || allComplete,
        allComplete,
      };
    }
    return {
      didIncrement: false,
      incrementedKey: null,
      nextKey: currentKey,
      nextCounts: currentCounts,
      milestone: false,
      allComplete: true,
    };
  }

  const nextVal = currVal + 1;
  const nextCounts = { ...currentCounts, [currentItem.key]: nextVal };
  const finishedThis = nextVal >= currentItem.target;
  const allComplete = items.every((d) => (nextCounts[d.key] || 0) >= d.target);
  const nextIncomplete = finishedThis
    ? items.find((d) => (nextCounts[d.key] || 0) < d.target)
    : currentItem;

  return {
    didIncrement: true,
    incrementedKey: currentItem.key,
    nextKey: nextIncomplete ? nextIncomplete.key : currentItem.key,
    nextCounts,
    milestone: finishedThis || allComplete,
    allComplete,
  };
}
