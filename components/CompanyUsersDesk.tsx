"use client";

import { useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import { passwordIssue } from "@/lib/password-policy";
import { ROLE_LABEL } from "@/lib/labels";
import { ROLES, type PublicUser, type Role } from "@/lib/types";
import { useI18n } from "./Providers";
import { useSession } from "./Shell";
import { ErrorLine, Field, StatusMark } from "./ui";

type Draft = {
  id: string | null;
  name: string;
  username: string;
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
  username: "",
  email: "",
  password: "",
  role: "operator",
  shiftAssignment: 1,
  station: "",
  hospitalName: "",
  active: true,
});

export function CompanyUsersDesk() {
  const session = useSession();
  const { t } = useI18n();
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [armed, setArmed] = useState<string | null>(null);

  useEffect(() => {
    document.title = `${t("users.title")} · SWM`;
  }, [t]);

  async function load() {
    const result = await api<{ users: PublicUser[] }>("/api/users");
    setUsers(result.users);
  }

  useEffect(() => {
    void load().catch((err: unknown) => setError(err instanceof ClientError ? err.code : "SERVER"));
  }, []);

  function edit(user: PublicUser) {
    setError(null);
    setArmed(null);
    setDraft({
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      password: "",
      role: user.role,
      shiftAssignment: user.shiftAssignment,
      station: user.station ?? "",
      hospitalName: user.hospitalName ?? "",
      active: user.active,
    });
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft) return;
    if (!draft.id || draft.password) {
      const issue = passwordIssue(draft.password);
      if (issue) {
        setError(issue);
        return;
      }
    }
    setPending(true);
    setError(null);
    const email = draft.id ? draft.email : `${draft.username.trim().toLowerCase()}@swm.local`;
    const body = {
      name: draft.name.trim(),
      username: draft.username.trim().toLowerCase(),
      email,
      password: draft.password,
      role: draft.role,
      shiftAssignment: draft.role === "operator" ? draft.shiftAssignment : null,
      station: draft.station.trim() || null,
      hospitalName: draft.role === "hospital_management" ? draft.hospitalName.trim() : null,
      active: draft.active,
    };
    try {
      if (draft.id) {
        await api(`/api/users/${draft.id}`, { method: "PATCH", body: JSON.stringify(body) });
      } else {
        await api("/api/users", { method: "POST", body: JSON.stringify(body) });
      }
      setDraft(null);
      await load();
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setPending(false);
    }
  }

  async function remove(id: string) {
    if (armed !== id) {
      setArmed(id);
      return;
    }
    setPending(true);
    setError(null);
    try {
      await api(`/api/users/${id}`, { method: "DELETE" });
      setArmed(null);
      if (draft?.id === id) setDraft(null);
      await load();
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
      setArmed(null);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="stack">
      <div className="spread">
        <div>
          <h1 style={{ fontSize: 32, letterSpacing: "-0.02em", fontWeight: 500 }}>{t("users.title")}</h1>
          <p className="muted">{t("users.intro")}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => { setError(null); setDraft(blank()); }}>
          {t("action.create")}
        </button>
      </div>
      <ErrorLine code={error} />
      {draft ? (
        <form className="stack" onSubmit={(event) => void save(event)}>
          <div className="form-grid">
            <Field label={t("admin.name")}>
              <input className="field" required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            </Field>
            <Field label={t("users.username")}>
              <input className="field mono" required minLength={3} value={draft.username} onChange={(event) => setDraft({ ...draft, username: event.target.value })} />
            </Field>
            <Field label={t("admin.password")} hint={draft.id ? t("users.passwordHint") : t("users.passwordNew")}>
              <input className="field" type="password" autoComplete="new-password" minLength={draft.id ? undefined : 10} required={!draft.id} value={draft.password} onChange={(event) => setDraft({ ...draft, password: event.target.value })} />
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
              <Field label={t("common.shift")}>
                <select className="field" value={String(draft.shiftAssignment ?? 1)} onChange={(event) => setDraft({ ...draft, shiftAssignment: Number(event.target.value) as 1 | 2 })}>
                  <option value="1">{t("shift.1")}</option>
                  <option value="2">{t("shift.2")}</option>
                </select>
              </Field>
            ) : null}
            {draft.role === "hospital_management" ? (
              <Field label={t("admin.hospital")}>
                <input className="field" required value={draft.hospitalName} onChange={(event) => setDraft({ ...draft, hospitalName: event.target.value })} />
              </Field>
            ) : null}
          </div>
          <div className="row">
            <button className="btn btn-primary" type="submit" disabled={pending}>
              {pending ? t("action.saving") : t("action.save")}
            </button>
            <button className="btn" type="button" onClick={() => setDraft(null)}>
              {t("action.cancel")}
            </button>
          </div>
        </form>
      ) : null}
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>{t("admin.name")}</th>
              <th>{t("users.username")}</th>
              <th>{t("admin.role")}</th>
              <th>{t("company.col.status")}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td>{user.name}</td>
                <td className="mono">{user.username}</td>
                <td>{t(ROLE_LABEL[user.role])}</td>
                <td>
                  <StatusMark tone={user.active ? "ok" : "neutral"}>{user.active ? t("status.active") : t("status.inactive")}</StatusMark>
                </td>
                <td>
                  <div className="row">
                    <button type="button" className="btn" onClick={() => edit(user)}>
                      {t("action.edit")}
                    </button>
                    <button type="button" className="btn" disabled={pending || user.id === session.id} onClick={() => void remove(user.id)}>
                      {armed === user.id ? t("users.confirmDelete") : t("users.delete")}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
