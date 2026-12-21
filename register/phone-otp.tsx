"use client";

import { useEffect, useRef, useState } from "react";

import { initialValue, useSaved } from "@/lib/saved-answers";

import { OTP_VERIFIED_KEY } from "./intro-choice-sheet";

type Copy = {
  phoneTitle: string;
  phoneHint: string;
  phoneLabel: string;
  phoneRequired: string;
  phoneInvalid: string;
  otpTitle: string;
  otpSentTo: string; // "Enter the 4-digit code sent to {phone}"
  otpLabel: string;
  otpRequired: string;
  otpInvalid: string;
  otpResend: string;
  otpResent: string;
};

const PHONE = /^[6-9]\d{9}$/; // Indian mobile number, 10 digits
const OTP = /^\d{4}$/;

// Country codes: India only for now (10-digit Indian mobile numbers). To
// offer more, add them here; non-Indian codes accept 6-14 digits.
const COUNTRIES = [{ code: "+91", label: "India" }];
const validPhone = (cc: string, v: string) => (cc === "+91" ? PHONE.test(v) : /^\d{6,14}$/.test(v));

// First two questions of register/1: mobile number, then OTP.
// Demo only: no SMS is sent and any 4 digits are accepted. Neither value is
// sent to the backend (see lib/onboarding-payload.ts).
// Both are asked on one screen (data-wz-group="verify"); the OTP box appears
// once a valid number is entered.
export function PhoneOtp({ copy }: { copy: Copy }) {
  const saved = useSaved();
  const [phone, setPhone] = useState(initialValue(null, saved, "phone"));
  // The code is never restored: it is asked for every time.
  const [otp, setOtp] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [open, setOpen] = useState(false);
  // Show this screen only once its pictures are in, so it never builds up in pieces.
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        setLoaded(true);
      }
    };
    const srcs = ["/register/peach-bg.webp", "/vision-jodii-logo-full.png", "/register/couple-art.webp"];
    Promise.all(
      srcs.map(
        (src) =>
          new Promise<void>((resolve) => {
            const img = new window.Image();
            img.onload = img.onerror = () => resolve();
            img.src = src;
          }),
      ),
    ).then(finish);
    const fallback = setTimeout(finish, 2500); // never stay blank on a slow connection
    return () => clearTimeout(fallback);
  }, []);
  const openRef = useRef(false);
  openRef.current = open;
  const [seconds, setSeconds] = useState(30);
  const otpRef = useRef<HTMLInputElement>(null);
  const [cc, setCc] = useState("+91");
  const [ccOpen, setCcOpen] = useState(false);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const pickCountry = (code: string) => {
    setCc(code);
    setCcOpen(false);
    setOtp("");
    setPhoneError(null);
    phoneInputRef.current?.setCustomValidity("");
    phoneInputRef.current?.focus();
  };
  useEffect(() => {
    if (!ccOpen) return;
    const close = (e: Event) => {
      if (!(e.target as HTMLElement).closest?.(".po-menu, .po-cc")) setCcOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setCcOpen(false);
    document.addEventListener("pointerdown", close);
    window.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [ccOpen]);
  const phoneOk = validPhone(cc, phone);
  // Reload / coming Back: the number was already verified in this session, so keep
  // it verified (the code box is required, and would otherwise send the user back
  // to this screen). The code is never sent anywhere (demo).
  useEffect(() => {
    if (phoneOk && !otp && sessionStorage.getItem(OTP_VERIFIED_KEY) === "1") setOtp("0000");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phoneOk]);
  const verified = OTP.test(otp);
  const [submitted, setSubmitted] = useState(false);

  // Tells the wizard whether Next may be enabled (valid number entered).
  useEffect(() => {
    (window as unknown as { __jodiiPhoneOk?: boolean }).__jodiiPhoneOk = phoneOk;
    window.dispatchEvent(new CustomEvent("jodii:phone-ok", { detail: phoneOk }));
  }, [phoneOk]);

  // Popup opens once a full valid number is typed (and again if Next is pressed without a code).
  const openModal = () => {
    // Always start from an empty code: a full 4-digit code (maxLength 4) would
    // block typing and, being valid, would close the popup straight away.
    setOtp("");
    setOtpError(null);
    setSubmitted(false);
    setSeconds(30);
    setResent(false);
    setOpen(true);
  };
  // Wizard asks for the code each time Next is pressed on this step.
  useEffect(() => {
    const ask = () => {
      if (!openRef.current) openModal(); // already open: keep what was typed
    };
    window.addEventListener("jodii:ask-otp", ask);
    return () => window.removeEventListener("jodii:ask-otp", ask);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (open) otpRef.current?.focus();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  useEffect(() => {
    if (!open || seconds <= 0) return;
    const id = window.setTimeout(() => setSeconds((n) => n - 1), 1000);
    return () => window.clearTimeout(id);
  }, [open, seconds]);
  // Close shortly after the 4th digit so the "Verified" tick is seen.
  useEffect(() => {
    if (!open || !submitted) return;
    const id = window.setTimeout(() => {
      setOpen(false);
      // Code accepted: carry on to the next question.
      window.dispatchEvent(new CustomEvent("jodii:otp-verified"));
    }, 1600);
    return () => window.clearTimeout(id);
  }, [open, submitted]);

  const digits = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);
  const pretty = cc === "+91" && phone.length === 10 ? `+91 ${phone.slice(0, 5)} ${phone.slice(5)}` : `${cc} ${phone}`;

  return (
    <div className={`phone-otp${loaded ? " is-loaded" : ""}`} data-wz-group="verify">
      <div className="phone-step">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="po-orn po-logo" src="/vision-jodii-logo-full.png" alt="Vision Jodii" width={600} height={579} fetchPriority="high" />
        <p className="po-sub">Enter your mobile number to get started.</p>
        <div className={`po-input${phoneError ? " has-error" : ""}${phone ? " has-value" : ""}`}>
          <span className="po-label" aria-hidden="true">Mobile number</span>
          {/* Country code is fixed to +91 for now: the picker is turned off. */}
          <button type="button" className="po-cc is-fixed" aria-label={`Country code ${cc}`} disabled>
            {cc}
          </button>
          <input type="hidden" name="country_code" value={cc} />
          <input
            ref={phoneInputRef}
            name="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Enter mobile number"
            aria-label={copy.phoneLabel}
            required
            pattern={cc === "+91" ? "[6-9][0-9]{9}" : "[0-9]{6,14}"}
            maxLength={cc === "+91" ? 10 : 14}
            value={phone}
            onChange={(e) => {
              const v = digits(e.target.value, cc === "+91" ? 10 : 14);
              if (v !== phone) setOtp("");
              setPhone(v);
              e.target.setCustomValidity(v && !validPhone(cc, v) ? copy.phoneInvalid : "");
              if (validPhone(cc, v)) {
                setPhoneError(null);
              }
            }}
            onInvalid={(e) => {
              e.preventDefault();
              setPhoneError(phone ? copy.phoneInvalid : copy.phoneRequired);
            }}
          />
        </div>
        {ccOpen ? (
          <ul className="po-menu" role="listbox" aria-label="Country code">
            {COUNTRIES.map((c) => (
              <li key={c.code} role="option" aria-selected={c.code === cc}>
                <button type="button" className={c.code === cc ? "sel" : ""} onClick={() => pickCountry(c.code)}>
                  <span className="po-menu-label">{c.label}</span>
                  <span className="po-menu-code">{c.code}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {phoneError ? (
          <p role="alert" className="error-text po-error">
            {phoneError}
          </p>
        ) : null}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="po-couple" src="/register/couple-art.webp" alt="" width={900} height={565} />
        <h2 className="po-headline is-below">
          <span>Let&rsquo;s find your</span> <em>life partner</em>
        </h2>
      </div>

      {/* Stays in the form (just off screen) while closed, so Next still checks it. */}
      <div
        className={open ? "otp-backdrop" : "otp-offscreen"}
        hidden={!phoneOk}
        onClick={(e) => e.target === e.currentTarget && setOpen(false)}
      >
        <div
          className={open ? `otp-modal${submitted ? " success" : ""}` : undefined}
          role={open ? "dialog" : undefined}
          aria-modal={open ? true : undefined}
          aria-label={copy.otpTitle}
        >
          {open ? (
            <button type="button" className="otp-close" aria-label="Close" onClick={() => setOpen(false)}>
              ×
            </button>
          ) : null}
          {open && submitted ? (
            <div className="otp-success" role="status">
              <svg className="otp-check" viewBox="0 0 52 52" aria-hidden="true">
                <circle className="otp-check-circle" cx="26" cy="26" r="24" fill="none" />
                <path className="otp-check-mark" fill="none" d="M15 27l8 8 15-17" />
              </svg>
              <h2>Verified!</h2>
              <p>{pretty}</p>
            </div>
          ) : null}
          {open ? <h2 className="otp-title">{copy.otpTitle}</h2> : null}
          {open ? (
            <p className="otp-sub">
              {copy.otpSentTo.replace("{phone}", "").replace(/\s+\.?$/, "")}
              <button type="button" className="otp-number" onClick={() => setOpen(false)} aria-label={`Edit number ${pretty}`}>
                {pretty}
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z" />
                </svg>
              </button>
            </p>
          ) : null}
          <div className={`po-otp otp-boxes${otpError ? " has-error" : ""}${submitted ? " done" : ""}`}>
            {open
              ? [0, 1, 2, 3].map((i) => (
                  <span key={i} className={`otp-box${otp.length === i ? " active" : ""}${otp[i] ? " filled" : ""}`}>
                    {otp[i] ?? ""}
                  </span>
                ))
              : null}
            <input
              ref={otpRef}
              name="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-label={copy.otpLabel}
              required
              pattern="[0-9]{4}"
              maxLength={4}
              value={otp}
              onChange={(e) => {
                const v = digits(e.target.value, 4);
                setOtp(v);
                e.target.setCustomValidity(v && !OTP.test(v) ? copy.otpInvalid : "");
                if (OTP.test(v)) setOtpError(null);
              }}
              onKeyDown={(e) => {
                // Enter here means "Verify", not "Next" (which would reopen and clear the popup).
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.stopPropagation();
                  if (OTP.test(otp) && !submitted) setSubmitted(true);
                }
              }}
              onInvalid={(e) => {
                e.preventDefault();
                setOtpError(otp ? copy.otpInvalid : copy.otpRequired);
                if (!open) openModal();
              }}
            />
          </div>
          {open && otpError ? (
            <p role="alert" className="error-text otp-error">
              {otpError}
            </p>
          ) : null}
          {open ? (
            <button
              type="button"
              className="btn-primary otp-submit"
              disabled={!verified || submitted}
              onClick={() => setSubmitted(true)}
            >
              {submitted ? "Verified" : "Verify"}
            </button>
          ) : null}
          {open ? (
            <p className="otp-resend">
              {resent ? (
                copy.otpResent
              ) : seconds > 0 ? (
                <>Resend code in 0:{String(seconds).padStart(2, "0")}</>
              ) : (
                <button type="button" className="po-link" onClick={() => { setResent(true); setSeconds(30); }}>
                  {copy.otpResend}
                </button>
              )}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
