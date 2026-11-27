import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Boxes, ArrowRight, ShieldCheck, Layers } from "lucide-react";
import { useAuth } from "../context/Auth";
import { Button } from "../components/ui/button";
import { ErrorNotice } from "../components/ui/common";
export function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (user)
    return (
      <Navigate
        to={user.role === "AUDITOR" ? "/dashboard" : "/warehouse"}
        replace
      />
    );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const data = new FormData(event.currentTarget);
    try {
      const current = await login(
        String(data.get("username")),
        String(data.get("password")),
      );
      navigate(current.role === "AUDITOR" ? "/dashboard" : "/warehouse");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sign in failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login-page">
      <section className="login-story">
        <div className="brand">
          <div className="brand-icon">
            <Boxes />
          </div>
          <div>
            stockroom<span>WAREHOUSE MANAGEMENT</span>
          </div>
        </div>
        <div>
          <span className="login-kicker">
            <span />
            YOUR OPERATIONS, CONNECTED
          </span>
          <h1>
            A clear view.
            <br />A smarter warehouse.
          </h1>
          <p>
            One workspace to manage inventory, monitor capacity, and keep your
            warehouse moving.
          </p>
          <div className="story-grid">
            {Array.from({ length: 25 }, (_, i) => (
              <div
                key={i}
                className={i % 7 === 0 ? "story-cell filled" : "story-cell"}
              >
                <Layers size={22} />
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-slate-400">
          Built for precision. Designed for your team.
        </p>
      </section>
      <section className="login-panel">
        <form onSubmit={submit} className="login-form">
          <div className="mb-8 text-blue-600">
            <ShieldCheck size={34} />
          </div>
          <p className="eyebrow">WELCOME BACK</p>
          <h2 className="text-3xl font-bold mt-3">Sign in to your workspace</h2>
          <p className="text-slate-500 mt-3 mb-8 text-sm">
            Enter your credentials to access warehouse operations.
          </p>
          <ErrorNotice message={error} />
          <label>
            Username
            <input
              name="username"
              autoComplete="username"
              required
              placeholder="Enter your username"
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="Enter your password"
            />
          </label>
          <Button className="w-full mt-3" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
            <ArrowRight size={17} />
          </Button>
          <p className="text-xs text-center text-slate-400 mt-7">
            Access is restricted to authorized warehouse personnel.
            <br />
            Contact your administrator for account assistance.
          </p>
        </form>
      </section>
    </div>
  );
}
