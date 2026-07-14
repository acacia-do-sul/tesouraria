import "server-only";
import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import { env } from "@/env";

export type SessionData = {
  authenticated: boolean;
  email?: string;
};

const sessionOptions: SessionOptions = {
  password: env.SESSION_SECRET,
  cookieName: "acacia_session",
  cookieOptions: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  },
};

/** Sessão iron-session (cookie assinado/cifrado). Ler/gravar só no servidor. */
export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions);
}
