import { useAtomValue } from "jotai";

import { atomLevelModel } from "./userdata";

/** What a level means; pass it whole to anything that needs lightness. */
export const useLevelModel = () => useAtomValue(atomLevelModel);
