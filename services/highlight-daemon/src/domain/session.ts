import { nanoid } from "nanoid";
import type { Session } from "@ghs/shared";

export function newSession(): Session {
  const now = new Date().toISOString();
  return {
    id: nanoid(),
    createdAt: now,
    updatedAt: now,
    status: "idle"
  };
}

export function touch(session: Session): Session {
  return { ...session, updatedAt: new Date().toISOString() };
}
