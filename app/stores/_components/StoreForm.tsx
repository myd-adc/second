"use client";

import Link from "next/link";
import { startTransition, useActionState, useId, useState } from "react";
import GeoProvider from "@/app/_components/GeoProvider";
import Icon from "@/app/_components/Icon";
import type { ISODate } from "@/lib/schedule/types";
import { saveStoreAction, type ActionResult } from "../actions";
import DeleteStoreButton from "./DeleteStoreButton";
import { emptyFormState, newRuleState, toPayload, type FormState, type RuleState } from "./form-state";
import HoursEditor from "./HoursEditor";
import LocationPicker from "./LocationPicker";
import RuleEditor from "./RuleEditor";

const MAX_RULES = 10;

type Props = { title: string; back: string; today: ISODate; initial?: FormState; canDelete?: boolean };

export default function StoreForm({ title, back, today, initial, canDelete = false }: Props) {
  const [state, setState] = useState<FormState>(initial ?? emptyFormState());
  const [nextKey, setNextKey] = useState(0);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [result, action, pending] = useActionState<ActionResult | null, FormData>(saveStoreAction, null);
  const uid = useId();

  const patch = (p: Partial<FormState>) => setState((s) => ({ ...s, ...p }));
  const patchRule = (key: string, p: Partial<RuleState>) =>
    setState((s) => ({ ...s, rules: s.rules.map((r) => (r.key === key ? { ...r, ...p } : r)) }));

  function addRule() {
    setState((s) => ({ ...s, rules: [...s.rules, newRuleState(today, `n${nextKey}`)] }));
    setNextKey((k) => k + 1);
  }

  return (
    <main className="form-page">
      <div ref={setSlot} className="form-map" />
      <form
        className="panel form"
        // not `action={…}`: React resets such a form afterwards, and the selects would stop showing the state
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          startTransition(() => action(data));
        }}
      >
        <input type="hidden" name="payload" value={JSON.stringify(toPayload(state))} />
        <header className="form-head">
          <Link href={back} className="icon-btn" aria-label="Назад">
            <Icon name="back" />
          </Link>
          <h1>{title}</h1>
        </header>

        <div className="form-body">
          <div className="field">
            <label htmlFor={`${uid}-name`}>Назва</label>
            <input
              id={`${uid}-name`}
              type="text"
              required
              maxLength={120}
              value={state.name}
              onChange={(e) => patch({ name: e.target.value })}
            />
          </div>

          <GeoProvider>
            <LocationPicker
              address={state.address}
              onAddress={(address) => patch({ address })}
              coordinates={state.coordinates}
              onCoordinates={(coordinates) => patch({ coordinates })}
              slot={slot}
            />
          </GeoProvider>

          <section>
            <h2>Коли завіз</h2>
            {state.rules.length === 0 && <p className="hint">Не знаєш графіка? Лиши порожнім, дату підкажуть відмітки.</p>}
            {state.rules.map((r, i) => (
              <RuleEditor
                key={r.key}
                rule={r}
                number={state.rules.length > 1 ? i + 1 : null}
                today={today}
                onChange={(p) => patchRule(r.key, p)}
                onRemove={() => setState((s) => ({ ...s, rules: s.rules.filter((x) => x.key !== r.key) }))}
              />
            ))}
            {state.rules.length < MAX_RULES && (
              <button type="button" className="text-btn" onClick={addRule}>
                <Icon name="plus" size={18} /> {state.rules.length === 0 ? "Додати графік" : "Додати інший графік"}
              </button>
            )}
          </section>

          <section>
            <h2>Години роботи</h2>
            <HoursEditor hours={state.hours} onChange={(hours) => patch({ hours })} />
          </section>

          <div className="field">
            <label htmlFor={`${uid}-notes`}>Нотатки, необов’язково</label>
            <textarea
              id={`${uid}-notes`}
              rows={3}
              maxLength={1000}
              value={state.notes}
              onChange={(e) => patch({ notes: e.target.value })}
            />
          </div>

          {canDelete && state.id && <DeleteStoreButton id={state.id} name={initial?.name ?? state.name} />}
        </div>

        <div className="form-foot">
          {result && !result.ok && !pending && (
            <p role="alert" className="error-text">
              {result.error}
            </p>
          )}
          <button type="submit" className="btn btn-solid" disabled={pending} aria-busy={pending}>
            {pending ? "Зберігаємо…" : "Зберегти"}
          </button>
        </div>
      </form>
    </main>
  );
}
