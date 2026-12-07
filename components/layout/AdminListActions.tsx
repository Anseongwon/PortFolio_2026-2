'use client'

import Link from 'next/link'
import { useAdminStatus } from './AdminStatus'
import styles from './admin-list-actions.module.css'

export function AdminAddLink({ href, label }: { href: string; label: string }) {
  return (
    <Link aria-label={label} className={`${styles.icon} glass-control`} href={href} title={label}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M12 5v14M5 12h14" />
      </svg>
    </Link>
  )
}

export function AdminEditLink({ href, label }: { href: string; label: string }) {
  const { session } = useAdminStatus()
  if (session === null) return null

  return (
    <Link aria-label={label} className={`${styles.icon} glass-control`} href={href} title={label}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="m14 7 3 3M5 19l.8-4.2L16 4.6a2 2 0 0 1 2.8 2.8L8.7 17.6 5 19Z" />
      </svg>
    </Link>
  )
}

export default function AdminListActions({ manageHref, addLabel, manageLabel }: {
  manageHref: string
  addLabel: string
  manageLabel: string
}) {
  const { session } = useAdminStatus()
  if (session === null) return null

  return (
    <div className={styles.actions}>
      <AdminAddLink href={`${manageHref}/new`} label={addLabel} />
      <AdminEditLink href={manageHref} label={manageLabel} />
    </div>
  )
}
