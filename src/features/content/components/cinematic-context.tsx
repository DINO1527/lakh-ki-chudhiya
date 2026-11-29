"use client";
import {
  createContext,
  useContext,
  type RefObject,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { CinematicPose } from "../domain/cinematic-pose";
export type CinematicContextValue = {
  pose: RefObject<CinematicPose>;
  layer: RefObject<HTMLDivElement | null>;
  ready: boolean;
  allowed: boolean;
  paused: boolean;
  setPaused: Dispatch<SetStateAction<boolean>>;
  setSequenceVisible: Dispatch<SetStateAction<boolean>>;
};
export const CinematicContext = createContext<CinematicContextValue | null>(null);
export function useCinematicScene() {
  const value = useContext(CinematicContext);
  if (!value) throw new Error("Cinematic content requires the storefront experience provider.");
  return value;
}
