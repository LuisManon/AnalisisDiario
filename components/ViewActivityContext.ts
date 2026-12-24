"use client";
import { createContext } from "react";

/** Mounted panels preserve state, but only the visible panel performs background reads. */
export const ViewActivityContext = createContext(true);
