"use client";

import { useState } from "react";
import { CaretLeft, CaretRight, MagnifyingGlass } from "@phosphor-icons/react";
import { SORTS, viewUsers, type AdminUserRow, type Sort } from "@/lib/admin";
import styles from "@/components/app/app.module.css";
import { AccountAccess } from "./AccountAccess";
import local from "./admin.module.css";

/*
  The user list with search, order and pages. It works on the list the page already has, so it is
  instant, and the names and emails an admin searches for never go into a web address or a log.
*/

const PAGE_SIZE = 20;

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "Not yet";

export function UserTable({ users }: { users: (AdminUserRow & { admin: boolean })[] }) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("sessions");
  const [wanted, setPage] = useState(1);
  const { rows, found, page, pages, from } = viewUsers(users, { search, sort, page: wanted, size: PAGE_SIZE });

  return (
    <section className={styles.card}>
      <div className={local.tools}>
        <label className={local.search}>
          <MagnifyingGlass size={16} aria-hidden="true" />
          <span className="sr-only">Search users</span>
          <input
            type="search"
            placeholder="Search name or email"
            autoComplete="off"
            spellCheck={false}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label className={local.sort}>
          <span>Sort by</span>
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as Sort);
              setPage(1);
            }}
          >
            {Object.entries(SORTS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {rows.length === 0 ? (
        <p className={styles.muted} style={{ marginBottom: 0 }}>
          No user matches this search.
        </p>
      ) : (
        <table className={local.table}>
          <caption className="sr-only">Users. Activation requests come first.</caption>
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
            {rows.map((u) => {
              const access = u.admin ? (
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
      )}

      <div className={local.pager}>
        <span className={`${styles.small} ${styles.muted}`} role="status">
          {found === 0 ? "0 users" : `${from} to ${from + rows.length - 1} of ${found} ${found === 1 ? "user" : "users"}`}
        </span>
        {pages > 1 && (
          <nav className={styles.row} aria-label="Pages">
            <button type="button" className={`${styles.secondaryBtn} ${local.pageBtn}`} disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Previous page">
              <CaretLeft size={16} aria-hidden="true" />
            </button>
            <span className={styles.small}>
              Page {page} of {pages}
            </span>
            <button type="button" className={`${styles.secondaryBtn} ${local.pageBtn}`} disabled={page === pages} onClick={() => setPage(page + 1)} aria-label="Next page">
              <CaretRight size={16} aria-hidden="true" />
            </button>
          </nav>
        )}
      </div>
    </section>
  );
}
