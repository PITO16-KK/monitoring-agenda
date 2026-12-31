import { redirect } from 'next/navigation';
import AdminDashboard from '@/components/AdminDashboard';
import { authenticateWithDirectory } from '@/lib/auth-session';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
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

  // Strictly block non-admin users on the server
  if (!auth.isAdmin) {
    redirect('/');
  }

  return (
    <AdminDashboard
      initialUser={auth.employee}
      initialSnapshot={auth.snapshot}
    />
  );
}
