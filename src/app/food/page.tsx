"use client";
import { useEffect, useRef, useState } from "react";
import { Feedback, Heading, History } from "@/components/JournalUI";
import { nutrients, record, time, useJournal, type Food } from "@/lib/journal";
import { command, parseMeal } from "./parse";
import { NutritionLookup, NutritionValues } from "./NutritionLookup";

type FoodDraft = Food & { draftId: string };
const makeDraft = (item: Food): FoodDraft => ({ ...item, draftId: crypto.randomUUID() });

type Speech = {
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
};
type SpeechWindow = Window & { SpeechRecognition?: new () => Speech; webkitSpeechRecognition?: new () => Speech };

export default function FoodPage() {
  const { meals } = useJournal();
  const [input, setInput] = useState("");
  const [draft, setDraft] = useState<FoodDraft[]>([]);
  const [original, setOriginal] = useState("");
  const [messages, setMessages] = useState<{ who: "user" | "bot"; text: string }[]>([]);
  const [feedback, setFeedback] = useState("");
  const [listening, setListening] = useState(false);
  const [saving, setSaving] = useState(false);
  const speech = useRef<Speech | null>(null);
  useEffect(() => () => {
    if (speech.current) {
      speech.current.onend = null;
      speech.current.onresult = null;
      speech.current.onerror = null;
      speech.current.abort();
    }
  }, []);

  const bot = (text: string) => setMessages((previous) => [...previous, { who: "bot", text }]);

  async function confirm() {
    if (saving || !draft.length || draft.some((item) => !item.name.trim())) return;
    setSaving(true);
    try {
      const items = draft.map(({ name, quantity, nutrition, preparation, nutritionSource }) =>
        ({ name: name.trim(), quantity: quantity.trim(), nutrition, preparation, nutritionSource }));
      await record("meals", { original, items });
      setDraft([]);
      setOriginal("");
      bot("음식을 기록했어요. 또 무엇을 먹었나요?");
    } catch { setFeedback("음식을 저장하지 못했어요."); }
    finally { setSaving(false); }
  }

  function handle(text: string) {
    const value = text.trim();
    if (!value || saving) return;
    setInput("");
    setFeedback("");
    setMessages((previous) => [...previous, { who: "user", text: value }]);
    const action = command(value);
    if (action === "confirm") {
      if (draft.length) void confirm();
      else bot("먼저 먹은 음식을 알려 주세요.");
      return;
    }
    if (action === "retry") {
      setDraft([]);
      setOriginal("");
      bot("무엇을 먹었나요? 음식과 수량을 다시 알려 주세요.");
      return;
    }
    setOriginal(value);
    setDraft(parseMeal(value).map(makeDraft));
    bot("아래 음식과 수량이 맞나요? 수정하거나 다시 말할 수 있어요.");
  }

  function listen() {
    if (speech.current || saving) return;
    const browser = window as SpeechWindow;
    const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Recognition) {
      setFeedback("이 브라우저에서는 음성 입력을 지원하지 않아요. 아래에 입력해 주세요.");
      return;
    }
    const instance = new Recognition();
    instance.lang = "ko-KR";
    instance.onresult = (event) => handle(event.results[0]?.[0]?.transcript ?? "");
    instance.onerror = (event) => {
      if (event.error !== "aborted") setFeedback("음성을 인식하지 못했어요. 마이크 권한을 확인하거나 글로 입력해 주세요.");
    };
    instance.onend = () => { speech.current = null; setListening(false); };
    setFeedback("");
    try {
      instance.start();
      speech.current = instance;
      setListening(true);
    } catch { setFeedback("마이크를 시작하지 못했어요."); }
  }

  function update(index: number, fields: Partial<Food>) {
    setDraft((previous) => previous.map((item, i) => i === index ? { ...item, ...fields } : item));
  }

  return <>
    <Heading title="음식 기록">음식은 띄어 말해도 항목별로 나눠요. 여러 단어로 된 이름은 쉼표로 구분하거나 큰따옴표로 묶어 입력할 수 있어요.</Heading>
    <section className="card">
      <div className="chat" role="log" aria-label="음식 기록 대화">
        <p className="bot">무엇을 먹었나요?</p>
        {messages.map((item, i) => <p className={item.who} key={i}>{item.text}</p>)}
      </div>
      {!!draft.length && <fieldset disabled={saving || listening} className="draft"><legend>음식과 수량 확인</legend>
        {draft.map((item, i) => <div className="food-row" key={item.draftId}>
          <div className="field-grid"><label>음식 {i + 1}<input value={item.name} onChange={(event) => update(i, { name: event.target.value, nutritionSource: undefined })} /></label><label>수량<input value={item.quantity} placeholder="미입력" onChange={(event) => update(i, { quantity: event.target.value, nutritionSource: undefined })} /></label></div>
          <NutritionLookup key={item.name} name={item.name} quantity={item.quantity} selection={item.nutritionSource} onChange={(nutritionSource) => update(i, { nutritionSource })} />
          <details><summary>영양성분 직접 입력 · 조리 형태 (선택)</summary><div className="field-grid">
            {Object.entries(nutrients).map(([rawKey, label]) => {
              const key = rawKey as keyof typeof nutrients;
              const max = key === "lactose" || key === "sweetener" ? 1 : key === "fodmap" || key === "spice" ? 3 : undefined;
              return <label key={key}>{label}<input type="number" min="0" max={max} step={max === undefined ? "any" : "1"} value={item.nutrition?.[key] ?? ""} onChange={(event) => {
                const value = event.target.valueAsNumber;
                update(i, { nutrition: { ...item.nutrition, [key]: event.target.validity.valid && Number.isFinite(value) ? value : undefined } });
              }} /></label>;
            })}
            <label>조리 형태<select value={item.preparation ?? ""} onChange={(event) => update(i, { preparation: event.target.value || undefined })}><option value="">선택 안 함</option>{["생식", "튀김", "삶음·찜", "구이", "가공식품", "기타"].map((label) => <option key={label}>{label}</option>)}</select></label>
          </div></details><button type="button" onClick={() => setDraft((previous) => previous.filter((_, index) => index !== i))}>음식 {i + 1} 삭제</button>
        </div>)}
        <div className="actions"><button onClick={() => setDraft((previous) => [...previous, makeDraft({ name: "", quantity: "" })])}>음식 추가</button><button onClick={() => handle("다시")}>다시 말하기</button><button className="primary" disabled={draft.some((item) => !item.name.trim())} onClick={() => void confirm()}>맞아요 · 저장</button></div>
      </fieldset>}
      <form className="composer" onSubmit={(event) => { event.preventDefault(); handle(input); }}>
        <label>음식 또는 확인 답변<input value={input} disabled={listening || saving} onChange={(event) => setInput(event.target.value)} placeholder="카레 물 도너츠 또는 카레 150g, 물 200mL" /></label>
        <button type="button" disabled={saving} onClick={listening ? () => speech.current?.abort() : listen}>{listening ? "음성 입력 중지" : "음성 입력"}</button>
        <button className="primary" disabled={!input.trim() || listening || saving}>보내기</button>
      </form>
      <Feedback message={feedback} />
    </section>
    <History empty={!meals.length}>{meals.slice(0, 20).map((meal) => <li key={meal.id}><span>{meal.items.map((item) => [item.name, item.quantity].filter(Boolean).join(" ")).join(", ")}</span><time dateTime={meal.at}>{time(meal.at)}</time>
      {meal.items.some((item) => item.nutritionSource) && <details className="saved-nutrition"><summary>연결한 식품과 영양성분</summary>
        {meal.items.flatMap((item, i) => item.nutritionSource ? [<div key={i}>
          <p><strong>{item.nutritionSource.food.name}</strong> · 섭취량 {item.nutritionSource.consumed.amount}{item.nutritionSource.consumed.unit}</p>
          <NutritionValues selection={item.nutritionSource} />
        </div>] : [])}
      </details>}</li>)}</History>
  </>;
}
