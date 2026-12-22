"use client";

import { useActionState, useState } from "react";
import { signInWithEmail, verifyCodeAction, type LoginState, type VerifyState } from "./actions";

const initial: LoginState = { status: "idle" };
const initialVerify: VerifyState = { error: null };
const CODE_LENGTH = 6;

function CodeStep({ email, onOtherEmail }: { email: string; onOtherEmail: () => void }) {
  const [code, setCode] = useState("");
  const [state, action, pending] = useActionState(verifyCodeAction, initialVerify);
  const [resent, resend, resending] = useActionState(signInWithEmail, initial);
  return (
    <>
      <h1>Введи код</h1>
      <p className="lead" role="status">
        Надіслали 6 цифр на <span className="email">{email}</span>. Можна й просто відкрити посилання з листа.
      </p>
      <form action={action} className="stack">
        <input type="hidden" name="email" value={email} />
        <div className={state.error && !pending ? "code code-wrong" : "code"}>
          <label htmlFor="token" className="visually-hidden">
            Код з листа
          </label>
          {/* one real field, so that paste and autofill work; the cells only draw it */}
          <input
            id="token"
            name="token"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={CODE_LENGTH}
            required
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          />
          <div className="code-cells" aria-hidden="true">
            {Array.from({ length: CODE_LENGTH }, (_, i) => (
              <span key={i} className={i === Math.min(code.length, CODE_LENGTH - 1) ? "current" : undefined}>
                {code[i]}
              </span>
            ))}
          </div>
        </div>
        {state.error && !pending && (
          <p role="alert" className="error-text">
            {state.error}
          </p>
        )}
        <button type="submit" className="btn btn-solid" disabled={pending}>
          {pending ? "Перевіряємо…" : "Увійти"}
        </button>
      </form>
      <form action={resend} className="stack">
        <input type="hidden" name="email" value={email} />
        <button type="submit" className="btn" disabled={resending}>
          {resending ? "Надсилаємо…" : "Надіслати новий код"}
        </button>
        {!resending && resent.status === "sent" && (
          <p role="status" className="hint">
            Надіслали новий код, попередній більше не діє.
          </p>
        )}
        {!resending && resent.status === "error" && (
          <p role="alert" className="error-text">
            {resent.message}
          </p>
        )}
      </form>
      <button type="button" className="text-btn centered" onClick={onOtherEmail}>
        Інша адреса
      </button>
    </>
  );
}

function EmailStep({ linkFailed, onOtherEmail }: { linkFailed: boolean; onOtherEmail: () => void }) {
  const [state, action, pending] = useActionState(signInWithEmail, initial);
  if (state.status === "sent") return <CodeStep email={state.email} onOtherEmail={onOtherEmail} />;
  return (
    <>
      <h1>Вхід</h1>
      <p className="lead">Надішлемо код і посилання на пошту. Пароль не потрібен.</p>
      <form action={action} className="stack">
        {linkFailed && state.status === "idle" && (
          <p role="alert" className="error-text">
            Посилання не спрацювало. Надішли собі новий лист і введи код з нього.
          </p>
        )}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email" />
        </div>
        {state.status === "error" && !pending && (
          <p role="alert" className="error-text">
            {state.message}
          </p>
        )}
        <button type="submit" className="btn btn-solid" disabled={pending}>
          {pending ? "Надсилаємо…" : "Отримати код"}
        </button>
      </form>
    </>
  );
}

export function LoginForm({ linkFailed }: { linkFailed: boolean }) {
  const [attempt, setAttempt] = useState(0);
  return <EmailStep key={attempt} linkFailed={linkFailed && attempt === 0} onOtherEmail={() => setAttempt((n) => n + 1)} />;
}
