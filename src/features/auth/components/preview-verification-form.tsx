"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { controlStyles } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";
import { idleState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import { verifyPreviewCodeAction } from "@/server/auth/preview-actions";

/**
 * Six-digit preview verification form (Stage 07, Part A).
 *
 * Six individual digit inputs with full keyboard support (arrows,
 * backspace-to-previous, Home/End), paste support for six-digit codes,
 * numeric-only input and a visible error state. Clearly identified as
 * PREVIEW verification — no email is involved in this environment, and
 * any six digits are accepted. Rendered only when the server reports
 * preview access enabled.
 */

const CODE_LENGTH = 6;

export function PreviewVerificationForm() {
  const [state, formAction] = useActionState<FormActionState, FormData>(
    verifyPreviewCodeAction,
    idleState
  );
  const [digits, setDigits] = useState<string[]>(() => Array(CODE_LENGTH).fill(""));
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const formRef = useRef<HTMLFormElement>(null);

  const code = digits.join("");

  // Keep the authoritative value in one hidden input so the server
  // action receives exactly what the user sees.
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const hidden = form.elements.namedItem("code");
    if (hidden instanceof HTMLInputElement) hidden.value = code;
  }, [code]);

  const focusInput = useCallback((index: number, selectEnd = true) => {
    const clamped = Math.max(0, Math.min(CODE_LENGTH - 1, index));
    const input = inputsRef.current[clamped];
    if (!input) return;
    input.focus();
    if (selectEnd) input.setSelectionRange(input.value.length, input.value.length);
  }, []);

  const setDigit = useCallback(
    (index: number, raw: string) => {
      const clean = raw.replace(/\D/g, "");
      if (!clean) {
        setDigits((prev) => {
          const next = [...prev];
          next[index] = "";
          return next;
        });
        return;
      }
      setDigits((prev) => {
        const next = [...prev];
        // Typing or pasting more than one character fills forward.
        const chars = clean.slice(0, CODE_LENGTH - index).split("");
        for (let offset = 0; offset < chars.length; offset += 1) {
          next[index + offset] = chars[offset];
        }
        return next;
      });
      focusInput(index + clean.length);
    },
    [focusInput]
  );

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusInput(index - 1);
    } else if (event.key === "ArrowRight" || event.key === "Enter") {
      if (event.key === "ArrowRight") event.preventDefault();
      focusInput(index + 1);
    } else if (event.key === "Backspace") {
      event.preventDefault();
      setDigits((prev) => {
        const next = [...prev];
        if (next[index]) {
          next[index] = "";
        } else if (index > 0) {
          next[index - 1] = "";
          focusInput(index - 1);
        }
        return next;
      });
    } else if (event.key === "Delete") {
      event.preventDefault();
      setDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
    } else if (event.key === "Home") {
      event.preventDefault();
      focusInput(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusInput(CODE_LENGTH - 1);
    }
  };

  const handlePaste = (index: number, event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData("text");
    const clean = pasted.replace(/\D/g, "");
    if (!clean) return;
    event.preventDefault();
    setDigits(() => {
      const next = Array(CODE_LENGTH).fill("");
      const chars = clean.slice(0, CODE_LENGTH).split("");
      for (let offset = 0; offset < chars.length; offset += 1) {
        next[index + offset] = chars[offset];
      }
      return next;
    });
    focusInput(index + clean.length);
  };

  const fieldError = state.fieldErrors?.code;
  const hasError = state.status === "error" && (Boolean(fieldError) || Boolean(state.message));

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="code" defaultValue="" />

      {state.status === "error" && state.message ? (
        <Alert variant="error" title={state.title ?? "Check the code"}>
          {state.message}
        </Alert>
      ) : null}

      <Field
        label="Enter the six digits"
        htmlFor="preview-code-0"
        hint="In this preview environment no email is sent and any six digits are accepted."
        error={fieldError}
      >
        <div
          role="group"
          aria-label="Six digit verification code"
          className="mt-1 flex gap-2 sm:gap-3"
        >
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(node) => {
                inputsRef.current[index] = node;
              }}
              id={index === 0 ? "preview-code-0" : undefined}
              name={`digit-${index}`}
              value={digit}
              onChange={(event) => setDigit(index, event.target.value)}
              onKeyDown={(event) => handleKeyDown(index, event)}
              onPaste={(event) => handlePaste(index, event)}
              onFocus={(event) => event.target.select()}
              inputMode="numeric"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              aria-label={`Digit ${index + 1} of ${CODE_LENGTH}`}
              maxLength={CODE_LENGTH}
              type="text"
              enterKeyHint="next"
              className={cn(
                controlStyles,
                "h-14 w-11 shrink-0 px-0 text-center font-display text-xl font-extrabold sm:h-16 sm:w-12 sm:text-2xl",
                hasError && "border-danger"
              )}
            />
          ))}
        </div>
      </Field>

      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton size="md" disabled={code.length !== CODE_LENGTH}>
          Continue into Yep
        </SubmitButton>
        <Badge variant="info">Preview verification — no email involved</Badge>
      </div>
    </form>
  );
}
