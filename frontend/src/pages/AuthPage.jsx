import { useState } from "react";
import { BookOpen, CheckCircle2, FileText, ShieldAlert, Zap } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";

export function AuthPage() {
  const { login, register, demoLogin } = useAuth();
  const { addToast } = useToast();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "", team: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      if (mode === "login") {
        await login({ email: form.email, password: form.password });
        addToast("Welcome back to IncidentLens.", "success");
      } else {
        await register({
          name: form.name,
          email: form.email,
          password: form.password,
          team: form.team || "Platform Reliability",
        });
        addToast("Workspace account created.", "success");
      }
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setError("");
    setSubmitting(true);
    try {
      await demoLogin();
      addToast("Signed in with Demo Engineer workspace.", "success");
    } catch (err) {
      setError(err.message || "Demo sign-in unavailable. Ensure seed script was executed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
            <div className="brand-mark">
              <ShieldAlert size={18} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>IncidentLens</div>
              <div style={{ fontSize: 11, color: "#93c5fd", fontFamily: "var(--font-mono)" }}>
                Cloud Incident &amp; Postmortem Hub
              </div>
            </div>
          </div>

          <h1>Turn chaotic outages into clear, blameless engineering records.</h1>
          <p style={{ color: "#cbd5e1", fontSize: 15, maxWidth: 460 }}>
            A lightweight MERN reliability workspace that connects service ownership, live incident
            timelines, executable runbooks, MTTR analytics, and one-click Markdown postmortems.
          </p>

          <div className="auth-feature-list">
            <div className="auth-feature">
              <Zap size={18} color="#60a5fa" />
              <span>Enforced incident lifecycle with automatic service health sync</span>
            </div>
            <div className="auth-feature">
              <BookOpen size={18} color="#60a5fa" />
              <span>Attachable troubleshooting runbooks with interactive step checklists</span>
            </div>
            <div className="auth-feature">
              <FileText size={18} color="#60a5fa" />
              <span>MongoDB aggregation MTTR dashboards &amp; Markdown postmortem exports</span>
            </div>
          </div>
        </div>

        <div style={{ fontSize: 12, color: "#94a3b8", display: "flex", alignItems: "center", gap: 8 }}>
          <CheckCircle2 size={14} color="#4ade80" />
          Built with MongoDB · Express.js · React.js · Node.js
        </div>
      </section>

      <section className="auth-form-side">
        <div className="auth-card">
          <div style={{ marginBottom: 22 }}>
            <h2 style={{ margin: "0 0 6px", fontSize: 22 }}>
              {mode === "login" ? "Sign in to workspace" : "Create engineer account"}
            </h2>
            <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 13 }}>
              {mode === "login"
                ? "Manage services, active incidents, and reliability reports."
                : "Start tracking incidents and runbooks for your team."}
            </p>
          </div>

          {error && <div className="form-error">{error}</div>}

          <button
            type="button"
            className="btn btn-secondary"
            style={{ width: "100%", height: 40, fontWeight: 600 }}
            onClick={handleDemo}
            disabled={submitting}
          >
            <Zap size={15} color="#2563eb" />
            Explore Demo Workspace (1-Click)
          </button>

          <div className="divider">or continue with email</div>

          <form onSubmit={handleSubmit}>
            {mode === "register" && (
              <>
                <div className="field">
                  <label htmlFor="auth-name">Full Name</label>
                  <input
                    id="auth-name"
                    className="input"
                    required
                    minLength={2}
                    placeholder="Priyanka S V"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="auth-team">Team (optional)</label>
                  <input
                    id="auth-team"
                    className="input"
                    placeholder="Platform Reliability"
                    value={form.team}
                    onChange={(e) => setForm({ ...form, team: e.target.value })}
                  />
                </div>
              </>
            )}

            <div className="field">
              <label htmlFor="auth-email">Work Email</label>
              <input
                id="auth-email"
                type="email"
                className="input"
                required
                placeholder="you@company.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                className="input"
                required
                minLength={mode === "register" ? 8 : 1}
                placeholder={mode === "register" ? "Minimum 8 characters" : "Enter password"}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: "100%", height: 40, marginTop: 4 }}
              disabled={submitting}
            >
              {submitting
                ? "Please wait..."
                : mode === "login"
                ? "Sign In"
                : "Create Account"}
            </button>
          </form>

          <p style={{ textAlign: "center", margin: "18px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
            {mode === "login" ? "New here? " : "Already have an account? "}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: "var(--brand)", padding: "0 4px" }}
              onClick={() => {
                setError("");
                setMode(mode === "login" ? "register" : "login");
              }}
            >
              {mode === "login" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </div>
      </section>
    </div>
  );
}
