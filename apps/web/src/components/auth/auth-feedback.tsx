"use client";

import { FeedbackToast } from "@/components/ui/toast";
import type { ReactNode } from "react";

export function AuthFeedback({
  message,
  tone = "error",
  children,
}: {
  message?: string;
  tone?: "error" | "success";
  children?: ReactNode;
}) {
  return (
    <FeedbackToast message={message} tone={tone}>
      {children}
    </FeedbackToast>
  );
}
