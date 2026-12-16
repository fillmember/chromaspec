/*
 * A level is how far a colour is from white: 100 - OKLCH lightness %.
 */

export const lightnessOfLevel = (level: number) => (100 - level) / 100;

export const levelOfLightness = (l: number) => (1 - l) * 100;
