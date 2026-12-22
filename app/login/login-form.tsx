"use client";

import { useActionState, useState } from "react";
import { MIN_PASSWORD } from "@/lib/auth-form";
import { signInAction, signUpAction, type AuthState } from "./actions";

type Mode = "in" | "up";
const initial: AuthState = { error: null };
const TEXT = {
  in: { title: "Вхід", lead: "Введи пошту й пароль.", submit: "Увійти", busy: "Входимо…", other: "Ще немає акаунта? Зареєструватися" },
  up: { title: "Реєстрація", lead: "Вкажи пошту й придумай пароль. Листів не буде.", submit: "Зареєструватися", busy: "Реєструємо…", other: "Уже є акаунт? Увійти" },
};

type StepProps = {
  mode: Mode;
  email: string;
  onEmail: (v: string) => void;
  password: string;
  onPassword: (v: string) => void;
};

// Fields are controlled: React clears uncontrolled ones after a failed action.
function Step({ mode, email, onEmail, password, onPassword }: StepProps) {
  const [state, action, pending] = useActionState(mode === "in" ? signInAction : signUpAction, initial);
  const [shown, setShown] = useState(false);
  const t = TEXT[mode];
  return (
    <>
      <h1>{t.title}</h1>
      <p className="lead">{t.lead}</p>
      <form action={action} className="stack">
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email" value={email} onChange={(e) => onEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="password">Пароль</label>
          <input
            id="password"
            name="password"
            type={shown ? "text" : "password"}
            required
            minLength={MIN_PASSWORD}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            aria-describedby={mode === "up" ? "password-hint" : undefined}
            value={password}
            onChange={(e) => onPassword(e.target.value)}
          />
          {mode === "up" && (
            <p id="password-hint" className="hint">
              Щонайменше {MIN_PASSWORD} символів. Запам’ятай його: відновити листом не вийде.
            </p>
          )}
        </div>
        <label className="check">
          <input type="checkbox" checked={shown} onChange={(e) => setShown(e.target.checked)} />
          Показати пароль
        </label>
        {state.error && !pending && (
          <p role="alert" className="error-text">
            {state.error}
          </p>
        )}
        <button type="submit" className="btn btn-solid" disabled={pending} aria-busy={pending}>
          {pending ? t.busy : t.submit}
        </button>
      </form>
    </>
  );
}

export function LoginForm() {
  const [mode, setMode] = useState<Mode>("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  return (
    <>
      <Step key={mode} mode={mode} email={email} onEmail={setEmail} password={password} onPassword={setPassword} />
      <button type="button" className="text-btn centered" onClick={() => setMode(mode === "in" ? "up" : "in")}>
        {TEXT[mode].other}
      </button>
    </>
  );
}
