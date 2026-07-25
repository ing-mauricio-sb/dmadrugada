"use client";

import { useRef, useState } from "react";
import { useAuth } from "@/lib/auth/store";
import { DEMO_OTP } from "@/lib/auth/demo";
import { BottomSheet } from "@/components/ui/BottomSheet";

const PHONE_RE = /^9\d{8}$/;
const OTP_LENGTH = DEMO_OTP.length;

type Props = {
  open: boolean;
  onClose: () => void;
  returnFocusTo?: React.RefObject<HTMLElement | null>;
};

/**
 * One screen for both signing in and registering — with passwordless auth the
 * distinction is meaningless, and forcing the user to choose is pure friction.
 * Google is the one-tap path; the phone number + code is the fallback this
 * audience already knows from Yape.
 *
 * Everything is demo: Google signs straight into a fixture account and the
 * SMS code is printed on the screen.
 */
export function AuthSheet({ open, onClose, returnFocusTo }: Props) {
  const { signInWithGoogle, requestCode, verifyCode } = useAuth();
  const [step, setStep] = useState<"choose" | "code">("choose");
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState(false);
  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const digitRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Every close path (Escape, backdrop, success) funnels through here, and
  // the dialog closes instantly — so resetting the wizard in the handler is
  // invisible and the next open always starts fresh, no effect needed.
  function handleClose() {
    onClose();
    setStep("choose");
    setPhone("");
    setPhoneError(null);
    setCodeError(false);
    setDigits(Array(OTP_LENGTH).fill(""));
  }

  function submitPhone() {
    const clean = phone.trim();
    if (!PHONE_RE.test(clean)) {
      setPhoneError("Celular de 9 dígitos que empiece en 9");
      return;
    }
    requestCode(clean);
    // A fresh attempt gets fresh boxes — a stale half-code from a previous
    // visit to this step would read as a bug.
    setDigits(Array(OTP_LENGTH).fill(""));
    setCodeError(false);
    setStep("code");
    // Let the step render before moving focus into the first digit box.
    setTimeout(() => digitRefs.current[0]?.focus(), 50);
  }

  function submitCode(code: string) {
    if (verifyCode(phone.trim(), code)) {
      handleClose();
      return;
    }
    // Wrong code: clear the boxes and start over, like every OTP screen does.
    setCodeError(true);
    setDigits(Array(OTP_LENGTH).fill(""));
    digitRefs.current[0]?.focus();
  }

  function changeDigit(index: number, raw: string) {
    const digit = raw.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[index] = digit;
    setDigits(next);
    setCodeError(false);
    if (digit && index < OTP_LENGTH - 1) {
      digitRefs.current[index + 1]?.focus();
    }
    if (next.every(Boolean)) submitCode(next.join(""));
  }

  function onDigitKeyDown(index: number, e: React.KeyboardEvent) {
    // On an empty box, Backspace should step back to the previous one.
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      digitRefs.current[index - 1]?.focus();
    }
  }

  function onDigitPaste(e: React.ClipboardEvent) {
    e.preventDefault();
    const text = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH);
    if (!text) return;
    setDigits(Array.from({ length: OTP_LENGTH }, (_, i) => text[i] ?? ""));
    digitRefs.current[Math.min(text.length, OTP_LENGTH - 1)]?.focus();
    if (text.length === OTP_LENGTH) submitCode(text);
  }

  return (
    <BottomSheet
      open={open}
      onClose={handleClose}
      title={step === "choose" ? "Ingresa o crea tu cuenta" : "Ingresa el código"}
      returnFocusTo={returnFocusTo}
    >
      {step === "choose" ? (
        <div className="pb-2">
          <ul className="space-y-2 text-sm text-muted">
            <Benefit icon="pin">Guarda tus direcciones y pide en dos toques</Benefit>
            <Benefit icon="receipt">Mira el estado de tus pedidos</Benefit>
            <Benefit icon="bolt">Todo queda listo para la próxima madrugada</Benefit>
          </ul>

          <button
            type="button"
            onClick={() => {
              signInWithGoogle();
              handleClose();
            }}
            className="mt-4 flex h-12 w-full items-center justify-center gap-3 rounded-full border-2 border-hair bg-paper font-bold text-ink transition-colors hover:border-blue"
          >
            <GoogleLogo />
            Continuar con Google
          </button>

          <div className="my-4 flex items-center gap-3" aria-hidden="true">
            <span className="h-0.5 flex-1 bg-hair" />
            <span className="text-xs font-bold text-muted">o con tu celular</span>
            <span className="h-0.5 flex-1 bg-hair" />
          </div>

          <label htmlFor="auth-phone" className="sr-only">
            Tu celular
          </label>
          <input
            id="auth-phone"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setPhoneError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") submitPhone();
            }}
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="9XXXXXXXX"
            aria-invalid={phoneError ? true : undefined}
            aria-describedby={phoneError ? "auth-phone-error" : undefined}
            className={`min-h-12 w-full rounded-2xl border-2 px-3 outline-none transition-colors ${
              phoneError ? "border-danger" : "border-hair focus:border-blue"
            }`}
          />
          {phoneError && (
            <p
              id="auth-phone-error"
              role="alert"
              className="mt-1 text-sm font-bold text-danger"
            >
              {phoneError}
            </p>
          )}

          <button
            type="button"
            onClick={submitPhone}
            className="mt-3 h-12 w-full rounded-full bg-blue-deep font-extrabold text-paper"
          >
            Continuar
          </button>

          <p className="mt-3 text-center text-xs text-muted">
            Vista demo — sin conexión real todavía.
          </p>
        </div>
      ) : (
        <div className="pb-2">
          <p className="text-sm text-muted">
            Enviamos un código de {OTP_LENGTH} dígitos al{" "}
            <span className="font-bold text-ink">{phone}</span>
          </p>

          <div
            role="group"
            aria-label={`Código de verificación de ${OTP_LENGTH} dígitos`}
            className="mt-4 flex justify-center gap-2"
          >
            {digits.map((digit, i) => (
              <input
                key={i}
                ref={(el) => {
                  digitRefs.current[i] = el;
                }}
                value={digit}
                onChange={(e) => changeDigit(i, e.target.value)}
                onKeyDown={(e) => onDigitKeyDown(i, e)}
                onPaste={onDigitPaste}
                inputMode="numeric"
                autoComplete={i === 0 ? "one-time-code" : "off"}
                aria-label={`Dígito ${i + 1}`}
                aria-invalid={codeError ? true : undefined}
                className={`size-11 rounded-xl border-2 text-center font-display text-lg font-extrabold text-ink outline-none transition-colors ${
                  codeError ? "border-danger" : "border-hair focus:border-blue"
                }`}
              />
            ))}
          </div>

          {codeError && (
            <p role="alert" className="mt-2 text-center text-sm font-bold text-danger">
              Código incorrecto, inténtalo de nuevo
            </p>
          )}

          <p className="mt-3 text-center text-xs text-muted">
            Demo: el código es <span className="font-bold text-ink">{DEMO_OTP}</span>
          </p>

          <button
            type="button"
            onClick={() => setStep("choose")}
            className="mt-4 min-h-11 w-full text-sm font-bold text-blue-ink underline"
          >
            ← Cambiar número
          </button>
        </div>
      )}
    </BottomSheet>
  );
}

function Benefit({
  icon,
  children,
}: {
  icon: "pin" | "receipt" | "bolt";
  children: React.ReactNode;
}) {
  const paths = {
    pin: "M12 21s-7-5.3-7-11a7 7 0 1 1 14 0c0 5.7-7 11-7 11zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
    receipt:
      "M6 2h12v20l-3-2-3 2-3-2-3 2V2zm3 5h6M9 11h6",
    bolt: "M13 2L4 14h6l-1 8 9-12h-6l1-8z",
  } as const;
  return (
    <li className="flex items-center gap-2.5">
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-5 shrink-0 text-blue"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={paths[icon]} />
      </svg>
      {children}
    </li>
  );
}

/** Official Google "G" mark, brand colours included. */
function GoogleLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.3h6.5c-.1 1.1-.8 2.7-2.4 3.8l3.7 2.9c2.3-2.1 3.7-5.2 3.7-8.8z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.7-2.9c-1 .7-2.4 1.2-4.2 1.2-3.2 0-6-2.2-7-5.1l-3.9 3C3.2 21.3 7.3 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5 14.3c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3l-3.9-3C.4 8.3 0 10.1 0 12s.4 3.7 1.1 5.3l3.9-3z"
      />
      <path
        fill="#EA4335"
        d="M12 4.7c1.8 0 3 .8 3.7 1.4l3.3-3.2C17.9 1.1 15.2 0 12 0 7.3 0 3.2 2.7 1.1 6.7l3.9 3c1-2.9 3.8-5 7-5z"
      />
    </svg>
  );
}
