"use client";

import { useActionState } from "react";
import { Button, Input } from "@/components/ui";
import { login } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <label htmlFor="password" className="text-sm font-medium">
        סיסמה
      </label>
      <Input id="password" name="password" type="password" autoComplete="current-password" required autoFocus />
      {state?.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "נכנס..." : "כניסה"}
      </Button>
    </form>
  );
}
