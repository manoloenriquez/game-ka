"use client";
import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { ToastProvider } from "./toast";

export const Providers = ({ children }: { children: ReactNode }) => (
  <MotionConfig reducedMotion="user">
    <ToastProvider>{children}</ToastProvider>
  </MotionConfig>
);
