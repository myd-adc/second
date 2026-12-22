import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="page narrow">
      <p className="brand">Завози в секондах</p>
      <LoginForm linkFailed={!!error} />
    </main>
  );
}
