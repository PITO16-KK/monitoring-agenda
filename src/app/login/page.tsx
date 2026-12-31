import { redirect } from 'next/navigation';
import { authenticateWithDirectory } from '@/lib/auth-session';
import { isDevEmailLoginAllowed, isGoogleOAuthConfigured } from '@/lib/google-oauth';
import LoginPortal from '@/components/LoginPortal';

export const dynamic = 'force-dynamic';

interface LoginPageProps {
  searchParams: Promise<{
    denied?: string;
    reason?: string;
    email?: string;
    expired?: string;
    error?: string;
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const auth = await authenticateWithDirectory();

  if (auth.ok) {
    redirect('/');
  }

  const initialDeniedEmail =
    params.denied === '1'
      ? params.email?.trim() || 'rahmat.eksternal@gmail.com'
      : null;

  const initialDeniedReason =
    params.denied === '1' && params.reason === 'not_admin' ? 'not_admin' : null;

  return (
    <LoginPortal
      agendaCount={auth.snapshot.agendas.length}
      googleOAuthEnabled={isGoogleOAuthConfigured()}
      devEmailLoginEnabled={isDevEmailLoginAllowed()}
      initialDeniedEmail={initialDeniedEmail}
      initialDeniedReason={initialDeniedReason}
      initialExpired={params.expired === '1'}
      initialError={params.error || null}
    />
  );
}
