import {
  combinationOf,
  defaultLevelModel,
  type LevelCombination,
  type LevelModel,
} from "@/features/levels";

/** The eased curve spreads light levels out, so it can afford more of them. */
const easedCurveLevels = [
  5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 95, 98,
];

/** The log curve's light levels are far apart, so 2 fills the gap to white. */
const logCurveLevels = [2, 5, 10, 15, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99];

const recommendedLevelsByCombination: Record<LevelCombination, number[]> = {
  "Y-eased": easedCurveLevels,
  "L-eased": easedCurveLevels,
  "Y-log": logCurveLevels,
  "L-log": logCurveLevels,
};

/** The levels that suit `model` best. */
export const recommendedLevels = (model: LevelModel) =>
  recommendedLevelsByCombination[combinationOf(model)];

export const defaultLevels = recommendedLevels(defaultLevelModel);
