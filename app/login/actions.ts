"use server";

import { redirect } from "next/navigation";
import { authErrorText, parseCredentials } from "@/lib/auth-form";
import { createServerClient } from "@/lib/supabase/server";

export type AuthState = { error: string | null };

export async function signInAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const input = parseCredentials(form);
  if (!input.ok) return { error: input.message };

  const supabase = await createServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email: input.email, password: input.password });
  if (error) {
    if (error.code !== "invalid_credentials") console.error("signInWithPassword failed:", error);
    return { error: authErrorText(error.code) };
  }
  redirect("/");
}

export async function signUpAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const input = parseCredentials(form);
  if (!input.ok) return { error: input.message };

  const supabase = await createServerClient();
  const { data, error } = await supabase.auth.signUp({ email: input.email, password: input.password });
  if (error) {
    if (error.code !== "user_already_exists") console.error("signUp failed:", error);
    return { error: authErrorText(error.code) };
  }
  if (!data.session) {
    // only when «Confirm email» is on in the Supabase dashboard; this app needs it off
    console.error("signUp returned no session: turn off «Confirm email» in Supabase");
    return { error: authErrorText(undefined) };
  }
  redirect("/");
}
