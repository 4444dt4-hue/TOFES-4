/** An error whose message is meant to be shown to the user (in Hebrew). */
export class UserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserError";
  }
}

export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? { data?: undefined } : { data: T }))
  | { ok: false; error: string };

export function errorMessage(err: unknown): string {
  if (err instanceof UserError) return err.message;
  console.error(err);
  return "אירעה שגיאה. נסו שוב, ואם הבעיה חוזרת בדקו את ההגדרות.";
}
