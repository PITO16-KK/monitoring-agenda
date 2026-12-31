import { redirect } from 'next/navigation';
import CalendarApp from '@/components/CalendarApp';
import { authenticateWithDirectory } from '@/lib/auth-session';
import { formatNowTimestampID } from '@/lib/mock-data';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const auth = await authenticateWithDirectory();

  if (!auth.ok) {
    if (auth.reason === 'expired') {
      redirect('/login?expired=1');
    }
    if (auth.reason === 'denied') {
      redirect(`/login?denied=1&email=${encodeURIComponent(auth.email || '')}`);
    }
    redirect('/login');
  }

  return (
    <CalendarApp
      initialUser={auth.employee}
      initialIsAdmin={auth.isAdmin}
      initialSnapshot={auth.snapshot}
      initialTodayIso={formatNowTimestampID().isoDate}
    />
  );
}
