import { describe, expect, it } from "vitest";
import { command, parseMeal } from "./parse";

describe("음식 확인", () => {
  it("붙여 쓴 한글 수량을 분리하고 생략된 수량을 비워 둔다", () => {
    expect(parseMeal("커피한잔, 오믈렛하나, 김치, 카레")).toEqual([
      { name: "커피", quantity: "1잔" },
      { name: "오믈렛", quantity: "1개" },
      { name: "김치", quantity: "" },
      { name: "카레", quantity: "" },
    ]);
  });
  it("쉼표 없이 이어 말한 수량을 인식한다", () => {
    expect(parseMeal("커피한잔 오믈렛하나 먹었어")).toEqual([
      { name: "커피", quantity: "1잔" },
      { name: "오믈렛", quantity: "1개" },
    ]);
  });
  it("공백으로 이어 말한 음식은 나누고 수량은 바로 앞 음식에 붙인다", () => {
    expect(parseMeal("카레 물 도너츠")).toEqual([
      { name: "카레", quantity: "" },
      { name: "물", quantity: "" },
      { name: "도너츠", quantity: "" },
    ]);
    expect(parseMeal("카레 물 200mL 도너츠 두 개")).toEqual([
      { name: "카레", quantity: "" },
      { name: "물", quantity: "200mL" },
      { name: "도너츠", quantity: "2개" },
    ]);
  });
  it("쉼표로 구분했거나 큰따옴표로 묶은 여러 단어의 음식 이름을 유지한다", () => {
    expect(parseMeal("치킨 카레 150g, 플레인 도너츠 하나")).toEqual([
      { name: "치킨 카레", quantity: "150g" }, { name: "플레인 도너츠", quantity: "1개" },
    ]);
    expect(parseMeal('“치킨 카레” 150g 물 "크림 도너츠"')).toEqual([
      { name: "치킨 카레", quantity: "150g" }, { name: "물", quantity: "" }, { name: "크림 도너츠", quantity: "" },
    ]);
  });
  it("확인과 다시 말하기를 음식 이름과 구분한다", () => {
    expect(command("맞 아.")).toBe("confirm");
    expect(command("아니요!")).toBe("retry");
    expect(command("아니고 카레")).toBe("meal");
  });
});
