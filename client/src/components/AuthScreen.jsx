import React, { useState } from "react";
import { supabase } from "../supabase.js";

const USERNAME_RE = /^[A-Za-z0-9_\u0590-\u05FF]{3,16}$/;

// Neutral on purpose: never reveal whether an email is registered.
const ERR = {
  invalid_credentials: "אימייל או סיסמה שגויים",
  email_not_confirmed: "צריך לאשר את כתובת האימייל. בדוק את תיבת הדואר.",
  over_request_rate_limit: "יותר מדי ניסיונות. נסה שוב בעוד כמה דקות.",
  weak_password: "הסיסמה חלשה מדי או שדלפה ברשת. בחר סיסמה אחרת.",
};
const errText = (e) => ERR[e?.code] || (e?.status === 429 ? ERR.over_request_rate_limit : "משהו השתבש. נסה שוב.");

export default function AuthScreen() {
  const [mode, setMode] = useState("login"); // login | signup | reset
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const switchMode = (m) => { setMode(m); setError(""); setInfo(""); };

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setInfo("");
    if (mode === "signup") {
      if (!USERNAME_RE.test(username)) return setError("שם משתמש: 3–16 תווים, אותיות, ספרות או _");
      if (password.length < 10) return setError("הסיסמה צריכה להיות באורך 10 תווים לפחות");
    }
    setBusy(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) setError(errText(error));
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { data: { username }, emailRedirectTo: window.location.origin + window.location.pathname },
        });
        if (error) setError(errText(error));
        else setInfo("שלחנו לך מייל. לחץ על הקישור שבו כדי להיכנס למשחק.");
      } else {
        await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + window.location.pathname });
        setInfo("אם הכתובת רשומה, שלחנו אליה קישור לאיפוס סיסמה.");
      }
    } catch { setError("אין חיבור. נסה שוב."); }
    setBusy(false);
  };

  const title = { login: "כניסה", signup: "הרשמה", reset: "איפוס סיסמה" }[mode];
  return (
    <div className="wrap auth">
      <h1 className="auth-title">שחקן מרגש</h1>
      <p className="auth-sub">כדי לשחק ולהופיע בטבלת האלופים צריך חשבון.</p>
      <form className="auth-card" onSubmit={submit} noValidate>
        <h2>{title}</h2>
        {mode === "signup" && (
          <label>שם משתמש (יוצג בטבלה)
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username"
              maxLength={16} required />
          </label>
        )}
        <label>אימייל
          <input type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)}
            autoComplete="email" required />
        </label>
        {mode !== "reset" && (
          <label>סיסמה
            <span className="pw">
              <input type={show ? "text" : "password"} dir="ltr" value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "login" ? "current-password" : "new-password"} required />
              <button type="button" className="link" onClick={() => setShow((s) => !s)}>{show ? "הסתר" : "הצג"}</button>
            </span>
            {mode === "signup" && <small>10 תווים לפחות. עדיף משפט ארוך שקל לזכור.</small>}
          </label>
        )}
        <div role="alert" aria-live="polite">
          {error && <p className="auth-err">{error}</p>}
          {info && <p className="auth-info">{info}</p>}
        </div>
        <button className="btn-go auth-go" disabled={busy}>{busy ? "רגע…" : title}</button>
        <div className="auth-links">
          {mode !== "login" && <button type="button" className="link" onClick={() => switchMode("login")}>כבר יש לי חשבון</button>}
          {mode !== "signup" && <button type="button" className="link" onClick={() => switchMode("signup")}>הרשמה</button>}
          {mode === "login" && <button type="button" className="link" onClick={() => switchMode("reset")}>שכחתי סיסמה</button>}
        </div>
      </form>
    </div>
  );
}
