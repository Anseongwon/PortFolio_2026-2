import GuestbookBoard from "@/components/guestbook/GuestbookBoard";
import PageShell from "@/components/layout/PageShell";
import { getAdminSession } from "@/lib/admin-auth";

export default async function GuestbookPage() {
  const admin = await getAdminSession();
  return (
    <PageShell className="guestbook-page">
      <GuestbookBoard initialAdmin={Boolean(admin)} />
    </PageShell>
  );
}
