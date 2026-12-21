import {
  defaultLevelModel,
  getModelId,
  type LevelCombination,
  type LevelModel,
} from "@/features/levels";

const easedCurveLevels = [
  5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 95, 98,
];

const logCurveLevels = [
  1, 3, 5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 98,
];

const recommendedLevelsByCombination: Record<LevelCombination, number[]> = {
  "Y-eased": easedCurveLevels,
  "L-eased": easedCurveLevels,
  "Y-log": logCurveLevels,
  "L-log": logCurveLevels,
};

/** The levels that suit `model` best. */
export const recommendedLevels = (model: LevelModel) =>
  recommendedLevelsByCombination[getModelId(model)];

export const defaultLevels = recommendedLevels(defaultLevelModel);
