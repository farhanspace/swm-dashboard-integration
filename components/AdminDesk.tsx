"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { passwordIssue } from "@/lib/password-policy";
import { ROLE_LABEL } from "@/lib/labels";
import { shiftKey } from "@/lib/shifts";
import { ROLES, type PublicUser, type Role } from "@/lib/types";
import { useI18n } from "./Providers";
import { useSession } from "./Shell";
import { ErrorLine, Field, PasswordInput, StatusMark } from "./ui";

type Draft = {
  id: string | null;
  name: string;
  email: string;
  password: string;
  role: Role;
  shiftAssignment: number | null;
  station: string;
  hospitalName: string;
  active: boolean;
};

const blank = (): Draft => ({
  id: null,
  name: "",
  email: "",
  password: "",
  role: "operator",
  shiftAssignment: 1,
  station: "",
  hospitalName: "",
  active: true,
});

export function AdminDesk() {
  const session = useSession();
  const { t } = useI18n();
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [arm, setArm] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  async function load() {
    setLoading(true);
    try {
      const result = await api<{ users: PublicUser[] }>("/api/users");
      setUsers(result.users);
      setError(null);
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    document.title = `${t("admin.title")} · SWM`;
    void load();
  }, [t]);

  function edit(user: PublicUser) {
    setSaved(false);
    setError(null);
    setDraft({
      id: user.id,
      name: user.name,
      email: user.email,
      password: "",
      role: user.role,
      shiftAssignment: user.shiftAssignment,
      station: user.station ?? "",
      hospitalName: user.hospitalName ?? "",
      active: user.active,
    });
  }

  async function save() {
    if (!draft) return;
    if (draft.role === "operator" && draft.shiftAssignment !== 1 && draft.shiftAssignment !== 2 && draft.shiftAssignment !== 3) {
      setError("SHIFT_REQUIRED");
      return;
    }
    if (draft.role === "hospital_management" && draft.hospitalName.trim().length < 2) {
      setError("HOSPITAL_REQUIRED");
      return;
    }
    if (!draft.id || draft.password) {
      const issue = passwordIssue(draft.password);
      if (issue) {
        setError(issue);
        return;
      }
    }
    setPending(true);
    setError(null);
    try {
      const payload = {
        name: draft.name,
        email: draft.email,
        password: draft.password,
        role: draft.role,
        shiftAssignment: draft.role === "operator" ? draft.shiftAssignment : null,
        station: draft.station.trim() || null,
        hospitalName: draft.role === "hospital_management" ? draft.hospitalName.trim() : null,
        active: draft.active,
      };
      if (draft.id) {
        await api(`/api/users/${draft.id}`, { method: "PATCH", body: JSON.stringify(payload) });
      } else {
        await api("/api/users", { method: "POST", body: JSON.stringify(payload) });
      }
      setSaved(true);
      setDraft(null);
      await load();
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  async function toggleActive(user: PublicUser) {
    setPending(true);
    setError(null);
    try {
      await api(`/api/users/${user.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: user.name,
          email: user.email,
          password: "",
          role: user.role,
          shiftAssignment: user.shiftAssignment,
          station: user.station,
          hospitalName: user.hospitalName,
          active: !user.active,
        }),
      });
      setArm(null);
      await load();
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  const visible = users.filter((user) => {
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return `${user.name} ${user.email} ${user.role}`.toLowerCase().includes(needle);
  });

  return (
    <div className="stack">
      <div className="spread">
        <div>
          <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("admin.title")}</h1>
          <p className="muted" style={{ marginTop: 6 }}>{t("admin.intro")}</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setDraft(blank());
            setSaved(false);
            setError(null);
          }}
        >
          {t("action.create")}
        </button>
      </div>

      {saved ? <p role="status">{t("admin.saved")}</p> : null}
      <ErrorLine code={error} />

      {draft ? (
        <form
          className="panel stack"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <h2 style={{ fontSize: 18, fontWeight: 500 }}>{draft.id ? t("admin.editUser") : t("admin.newUser")}</h2>
          <div className="form-grid">
            <Field label={t("admin.name")}>
              <input className="field" value={draft.name} required onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            </Field>
            <Field label={t("admin.email")}>
              <input className="field" type="email" value={draft.email} required onChange={(event) => setDraft({ ...draft, email: event.target.value })} />
            </Field>
            <Field label={t("admin.password")} hint={draft.id ? t("admin.passwordOptional") : undefined}>
              <PasswordInput autoComplete="new-password" required={!draft.id} value={draft.password} onChange={(password) => setDraft({ ...draft, password })} />
            </Field>
            <Field label={t("admin.role")}>
              <select className="field" value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value as Role })}>
                {ROLES.map((role) => (
                  <option key={role} value={role}>
                    {t(ROLE_LABEL[role])}
                  </option>
                ))}
              </select>
            </Field>
            {draft.role === "operator" ? (
              <Field label={t("admin.shift")}>
                <select
                  className="field"
                  value={draft.shiftAssignment ?? ""}
                  onChange={(event) => setDraft({ ...draft, shiftAssignment: Number(event.target.value) })}
                >
                  <option value="1">{t("shift.1")}</option>
                  <option value="2">{t("shift.2")}</option>
                  <option value="3">{t("shift.3")}</option>
                </select>
              </Field>
            ) : null}
            {draft.role === "hospital_management" ? (
              <Field label={t("admin.hospital")}>
                <input className="field" value={draft.hospitalName} onChange={(event) => setDraft({ ...draft, hospitalName: event.target.value })} />
              </Field>
            ) : (
              <Field label={t("admin.station")} hint={t("common.optional")}>
                <input className="field" value={draft.station} onChange={(event) => setDraft({ ...draft, station: event.target.value })} />
              </Field>
            )}
            <label className="check wide">
              <input
                type="checkbox"
                checked={draft.active}
                disabled={draft.id === session.id}
                onChange={(event) => setDraft({ ...draft, active: event.target.checked })}
              />
              <span>{t("admin.active")}</span>
            </label>
          </div>
          <div className="row">
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? t("action.saving") : t("action.save")}
            </button>
            <button type="button" className="btn" onClick={() => setDraft(null)}>
              {t("action.cancel")}
            </button>
          </div>
        </form>
      ) : null}

      <label className="field-block" style={{ maxWidth: 320 }}>
        <span className="field-label">{t("admin.search")}</span>
        <input className="field" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>

      <div className="table-wrap panel">
        {loading && users.length === 0 ? <p>{t("common.loading")}</p> : null}
        <table className="data">
          <thead>
            <tr>
              <th>{t("admin.name")}</th>
              <th>{t("admin.email")}</th>
              <th>{t("admin.role")}</th>
              <th>{t("admin.shift")}</th>
              <th>{t("admin.station")}</th>
              <th>{t("company.col.status")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={7}>{t("admin.empty")}</td>
              </tr>
            ) : (
              visible.map((user) => (
                <tr key={user.id}>
                  <td>
                    {user.name}
                    {user.id === session.id ? <span className="muted"> · {t("admin.you")}</span> : null}
                  </td>
                  <td className="mono">{user.email}</td>
                  <td>{t(ROLE_LABEL[user.role])}</td>
                  <td>{user.shiftAssignment === 1 || user.shiftAssignment === 2 || user.shiftAssignment === 3 ? t(shiftKey(user.shiftAssignment)) : t("shift.none")}</td>
                  <td>{user.hospitalName || user.station || "—"}</td>
                  <td>
                    <StatusMark tone={user.active ? "ok" : "neutral"}>{user.active ? t("status.active") : t("status.inactive")}</StatusMark>
                  </td>
                  <td>
                    <div className="row">
                      <button type="button" className="btn" onClick={() => edit(user)}>
                        {t("action.edit")}
                      </button>
                      <button
                        type="button"
                        className={user.active ? "btn btn-danger" : "btn"}
                        disabled={pending || (user.active && user.id === session.id)}
                        onClick={() => {
                          if (user.active && arm !== user.id) {
                            setArm(user.id);
                            return;
                          }
                          void toggleActive(user);
                        }}
                      >
                        {user.active ? (arm === user.id ? t("action.confirmDeactivate") : t("action.deactivate")) : t("action.restore")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
