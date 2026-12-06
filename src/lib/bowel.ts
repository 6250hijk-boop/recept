import type { Bowel, BowelDetails, Status, Timed } from "./journal";

export const bristolLabels = [
  "단단한 알갱이", "울퉁불퉁한 덩어리", "표면에 갈라짐", "매끄럽고 부드러움",
  "부드러운 조각", "풀어진 묽은 조각", "물 같은 변",
];
export const amounts = ["적음", "보통", "많음"];
export const bowelFlags = { urgency: "긴박감", pain: "복통", blood: "혈변" };

type Observation = Timed & BowelDetails & { isEvent: boolean; legacy?: boolean };

export function bowelObservations(states: Status[], bowels: Bowel[]): Observation[] {
  const legacy = states.flatMap(({ id, at, bristol, amount, urgency, pain, blood }) => {
    if ([bristol, amount, urgency, pain, blood].every((value) => value === undefined)) return [];
    return [{ id, at, bristol, amount, urgency, pain, blood, legacy: true, isEvent: bristol !== undefined || amount !== undefined }];
  });
  return [...bowels.map((item) => ({ ...item, isEvent: true })), ...legacy]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
