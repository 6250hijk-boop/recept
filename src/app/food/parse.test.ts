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
  it("확인과 다시 말하기를 음식 이름과 구분한다", () => {
    expect(command("맞 아.")).toBe("confirm");
    expect(command("아니요!")).toBe("retry");
    expect(command("아니고 카레")).toBe("meal");
  });
});
