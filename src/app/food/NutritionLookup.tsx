"use client";

import { useEffect, useRef, useState } from "react";
import { formatNutrient, mfdsLabels, scaleNutrition, type MfdsFood, type MfdsSelection } from "@/lib/nutrition";

import { lookupPortion } from "./quantity";
import type { LookupNutrition } from "./automaticNutrition";

export function NutritionValues({ selection }: { selection: MfdsSelection }) {
  const values = scaleNutrition(selection);
  return <dl className="nutrition-values">{Object.entries(mfdsLabels).flatMap(([rawKey, name]) => {
    const value = values[rawKey as keyof typeof mfdsLabels];
    return value === undefined ? [] : [<div key={rawKey}><dt>{name}</dt><dd>{formatNutrient(value)}</dd></div>];
  })}</dl>;
}

export function NutritionLookup({ name, quantity, selection, lookup, autoOpen, onChange }: {
  name: string;
  quantity: string;
  selection?: MfdsSelection;
  lookup: LookupNutrition;
  autoOpen: boolean;
  onChange: (selection: MfdsSelection | undefined) => void;
}) {
  const [query, setQuery] = useState(name);
  const [results, setResults] = useState<MfdsFood[]>([]);
  const [searched, setSearched] = useState("");
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [candidate, setCandidate] = useState<MfdsFood>();
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const pending = useRef<AbortController | null>(null);
  const panel = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (autoOpen && panel.current) panel.current.open = true;
  }, [autoOpen]);

  useEffect(() => () => pending.current?.abort(), []);

  async function search(term: string, nextPage = 1) {
    term = term.trim();
    if (!term) return;
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setLoading(true);
    setFeedback("");
    setResults([]);
    setCandidate(undefined);
    setHasNext(false);
    try {
      const payload = await lookup(term, nextPage);
      if (request.signal.aborted) return;
      if (payload.error) {
        setFeedback(payload.error || "영양성분을 조회하지 못했어요.");
        setSearched("");
        return;
      }
      setResults(payload.results);
      setHasNext(payload.hasNext);
      setSearched(term);
      setPage(nextPage);
      setFeedback(payload.results.length ? "" : "이 페이지에 환산 가능한 식품이 없어요. 다른 식품명이나 다음 페이지를 확인해 주세요.");
    } catch {
      if (!request.signal.aborted) setFeedback("영양성분을 조회하지 못했어요.");
    } finally {
      if (pending.current === request && !request.signal.aborted) setLoading(false);
    }
  }

  function select(food: MfdsFood) {
    const portion = lookupPortion(quantity, food);
    setAmount(portion === undefined ? "" : String(portion));
    setCandidate(food);
  }

  const parsed = Number(amount);
  const preview = candidate && Number.isFinite(parsed) && parsed > 0 && parsed <= 100_000
    ? { food: candidate, consumed: { amount: parsed, unit: candidate.basis.unit } }
    : undefined;

  return <details ref={panel} className="nutrition-lookup" onToggle={(event) => {
    if (event.currentTarget.open && !selection && !searched && !feedback && !loading && !pending.current) void search(query);
  }}>
    <summary>식약처 영양성분 조회{selection ? " · 연결됨" : ""}</summary>
    {selection && <div className="nutrition-selection">
      <p><strong>{selection.food.name}</strong> · 섭취량 {selection.consumed.amount}{selection.consumed.unit}</p>
      <button type="button" onClick={() => onChange(undefined)}>영양성분 연결 지우기</button>
    </div>}
    <form className="composer" onSubmit={(event) => { event.preventDefault(); void search(query); }}>
      <label>식품명<input value={query} onChange={(event) => setQuery(event.target.value)} maxLength={80} required /></label>
      <button type="submit" disabled={loading || !query.trim()}>식품 검색</button>
    </form>
    {loading && <p role="status">식품을 찾는 중이에요.</p>}
    {feedback && <p role="status">{feedback}</p>}
    {!!results.length && <ul className="nutrition-results">
      {results.map((food, i) => <li key={food.code + "-" + i}><button type="button" aria-pressed={candidate === food} onClick={() => select(food)}>
        <strong>{food.name}</strong>
        <small>{[food.manufacturer, food.category, food.origin, food.basis.amount + food.basis.unit + " 기준"].filter(Boolean).join(" · ")}</small>
      </button></li>)}
    </ul>}
    {searched && !loading && (page > 1 || hasNext) && <div className="actions">
      {page > 1 && <button type="button" onClick={() => void search(searched, page - 1)}>이전 결과</button>}
      {hasNext && <button type="button" onClick={() => void search(searched, page + 1)}>다음 결과</button>}
    </div>}
    {candidate && <div className="nutrition-selection">
      <p><strong>{candidate.name}</strong> · {candidate.basis.amount}{candidate.basis.unit} 기준</p>
      {candidate.source && <p>출처 · {candidate.source}</p>}
      <label>실제 섭취량 ({candidate.basis.unit})<input value={amount} onChange={(event) => setAmount(event.target.value)} type="number" inputMode="decimal" min="0" max="100000" step="any" /></label>
      {candidate.reference?.unit === candidate.basis.unit && <button type="button" onClick={() => setAmount(String(candidate.reference?.amount))}>1회 참고량 {candidate.reference.amount}{candidate.reference.unit} 사용</button>}
      {preview && <NutritionValues selection={preview} />}
      <button type="button" className="primary" disabled={!preview} onClick={() => {
        if (!preview) return;
        onChange(preview);
        setCandidate(undefined);
        setResults([]);
        setSearched("");
        setHasNext(false);
        setFeedback("영양성분을 연결했어요. 음식 기록을 저장하면 분석에 반영돼요.");
      }}>섭취량 적용</button>
    </div>}
    <p><a href="https://www.data.go.kr/data/15127578/openapi.do" target="_blank" rel="noreferrer">자료 출처 · 식품의약품안전처 식품영양성분DB</a></p>
  </details>;
}
