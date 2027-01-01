"use client";
import { useState } from "react";
import { appFetch } from "../lib/app-fetch";
import { absenceSchema, type Absences } from "../lib/calendar-absence";
import { usePolling } from "./usePolling";

export function useDrawAbsences() {
  const [entries,setEntries] = useState<Absences>({});
  usePolling("draw-absences",async signal=>{
    const response = await appFetch("/api/results?view=absences",{signal});
    if (!response.ok) throw new Error("Calendario no disponible");
    const next = absenceSchema.parse(await response.json());
    if (!signal.aborted) setEntries(next);
  });
  return entries;
}
