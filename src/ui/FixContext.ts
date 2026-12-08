// Hands the correction of typing errors (fixes.ts) to whatever shows a text of the game.
import { createContext, useContext } from "react";
import { unfixed, type Fix } from "./fixes";

export const FixContext = createContext<Fix>(unfixed);
export const useFix = (): Fix => useContext(FixContext);
