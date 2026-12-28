import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { AppShell } from "@/components/app/AppShell";
import type { AdminUserRow } from "@/lib/admin";
import { adminUsers, isAdmin, isAdminAccount } from "@/lib/server/admin";
import { currentUser } from "@/lib/server/auth";
import styles from "@/components/app/app.module.css";
import { AccountAccess } from "./AccountAccess";
import local from "./admin.module.css";

/*
  Every account and how many sessions it has run. Rendered on the server for each request.
  Anyone who is not an admin gets the same "not found" page as an address that does not exist.
*/

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "Not yet";

export async function AdminView() {
  await connection();
  const caller = await currentUser();
  if (!caller) redirect("/sign-in?ended=1&next=/admin");
  if (!isAdmin(caller)) notFound();

  let users: AdminUserRow[] | null = null;
  try {
    users = await adminUsers(caller);
  } catch (err) {
    console.error("admin page failed", err);
  }

  return (
    <AppShell>
      <div className={styles.head}>
        <h1 className={styles.title}>
          People and <em>sessions</em>.
        </h1>
      </div>
      {users ? <Users users={users} /> : (
        <section className={styles.card} role="alert">
          <b>We could not load the list.</b>
          <p className={styles.muted} style={{ marginBottom: 0 }}>
            Refresh the page to try again.
          </p>
        </section>
      )}
    </AppShell>
  );
}

function Users({ users }: { users: AdminUserRow[] }) {
  const total = (pick: (u: AdminUserRow) => number) => users.reduce((n, u) => n + pick(u), 0);
  const waiting = users.filter((u) => u.requestedAt).length;
  const stats = [
    { label: "Users", value: users.length },
    { label: "Users with a session", value: users.filter((u) => u.sessions > 0).length },
    { label: "Sessions", value: total((u) => u.sessions) },
    { label: "Last 30 days", value: total((u) => u.sessions30d) },
  ];

  return (
    <div className={styles.stack}>
      <dl className={local.stats}>
        {stats.map((s) => (
          <div key={s.label} className={`${styles.card} ${styles.cardMist}`}>
            <dt className={`${styles.small} ${styles.muted}`}>{s.label}</dt>
            <dd className={styles.mono}>{s.value}</dd>
          </div>
        ))}
      </dl>
      {waiting > 0 && (
        <p className={styles.notice} style={{ margin: 0 }}>
          {waiting === 1 ? "1 person has" : `${waiting} people have`} asked to be activated again. They are at the top of the list.
        </p>
      )}
      <section className={styles.card}>
        <table className={local.table}>
          <caption className="sr-only">Users: activation requests first, then most sessions</caption>
          <thead>
            <tr>
              <th scope="col">User</th>
              <th scope="col" className={local.wide}>Joined</th>
              <th scope="col" className={local.wide}>Last session</th>
              <th scope="col" className={`${local.num} ${local.wide}`}>30 days</th>
              <th scope="col" className={`${local.num} ${local.wide}`}>Completed</th>
              <th scope="col" className={local.num}>Sessions</th>
              <th scope="col" className={`${local.num} ${local.wide}`}>Access</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const access = isAdminAccount(u.email) ? (
                <span className={styles.pill}>Admin</span>
              ) : (
                <AccountAccess id={u.id} name={u.name || u.email} active={u.active} />
              );
              return (
                <tr key={u.id}>
                  <th scope="row">
                    <span className={styles.itemMain}>
                      <b>{u.name || u.email}</b>
                      <span className={`${styles.small} ${styles.muted} ${local.email}`}>{u.email}</span>
                      {!u.active && <span><span className={`${styles.pill} ${styles.pillPink}`}>Deactivated</span></span>}
                      {u.requestedAt && <span className={styles.small}>Asked to be activated: {fmtDate(u.requestedAt)}</span>}
                      {!u.emailVerified && <span className={`${styles.small} ${styles.muted}`}>Email not verified</span>}
                      <span className={`${styles.small} ${styles.muted} ${local.narrow}`}>
                        Last session: {fmtDate(u.lastSessionAt)}
                      </span>
                      <span className={local.narrow}>{access}</span>
                    </span>
                  </th>
                  <td className={local.wide}>{fmtDate(u.joinedAt)}</td>
                  <td className={local.wide}>{fmtDate(u.lastSessionAt)}</td>
                  <td className={`${local.num} ${local.wide}`}>{u.sessions30d}</td>
                  <td className={`${local.num} ${local.wide}`}>{u.completed}</td>
                  <td className={local.num}>{u.sessions}</td>
                  <td className={`${local.num} ${local.wide}`}>{access}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <p className={`${styles.small} ${styles.muted}`} style={{ margin: 0 }}>
        Sessions counts every live rehearsal a person started. Completed counts the ones that reached a score.
      </p>
    </div>
  );
}
