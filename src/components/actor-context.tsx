"use client";

import { createContext, useContext, useEffect, useState } from "react";

type ActorCtx = { actor: string; setActor: (name: string) => void };

const Ctx = createContext<ActorCtx>({ actor: "Unknown", setActor: () => {} });

/**
 * Local stand-in for auth: the current user's name, persisted in localStorage
 * and sent as the x-actor header on every mutation for the audit trail.
 * Replaced by the Google session email once deployed.
 */
export function ActorProvider({ children }: { children: React.ReactNode }) {
  const [actor, setActorState] = useState("Unknown");

  useEffect(() => {
    const stored = localStorage.getItem("ct-actor");
    if (stored) setActorState(stored);
  }, []);

  const setActor = (name: string) => {
    const v = name.trim() || "Unknown";
    localStorage.setItem("ct-actor", v);
    setActorState(v);
  };

  return <Ctx.Provider value={{ actor, setActor }}>{children}</Ctx.Provider>;
}

export function useActor() {
  return useContext(Ctx);
}
