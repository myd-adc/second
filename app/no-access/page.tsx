import { signOut } from "./actions";

export default function NoAccessPage() {
  return (
    <main className="page narrow">
      <p className="brand">Завози в секондах</p>
      <h1>Немає доступу</h1>
      <p className="lead">Тебе немає в списку доступу. Попроси того, хто веде застосунок, додати твою пошту.</p>
      <form action={signOut} className="stack">
        <button type="submit" className="btn">
          Вийти
        </button>
      </form>
    </main>
  );
}
