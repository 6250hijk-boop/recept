export const injectionSites = ["우상복", "좌상복", "우하복", "좌하복", "우허옆", "좌허옆", "우허앞", "좌허앞"] as const;
export type InjectionSite = (typeof injectionSites)[number];

export function nextInjectionSite(previous?: InjectionSite): InjectionSite {
  const index = previous === undefined ? -1 : injectionSites.indexOf(previous);
  return injectionSites[(index + 1) % injectionSites.length];
}
