import { castDraft, produce } from "immer";

export function setItemAtIndex<T>(
  array: T[],
  index: number,
  partialData: Partial<T>,
) {
  return produce<T[]>(array, (draftState) => {
    draftState[index] = {
      ...draftState[index],
      ...partialData,
    };
  });
}

export function deleteItemAtIndex<T>(array: T[], index: number) {
  return produce<T[]>(array, (draftState) => {
    draftState.splice(index, 1);
  });
}

export function insertItemAtIndex<T>(array: T[], index: number, item: T) {
  return produce<T[]>(array, (draftState) => {
    draftState.splice(index, 0, castDraft(item));
  });
}

/** Move the item at `from` so that it ends up at index `to`. */
export function moveItem<T>(array: T[], from: number, to: number) {
  return produce<T[]>(array, (draftState) => {
    const [item] = draftState.splice(from, 1);
    draftState.splice(to, 0, item);
  });
}
