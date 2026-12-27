import { AuthForm } from '@/components/auth-form';
import { loginAction } from '@/app/auth-actions';
import { safeNext } from '@/lib/safe-next';

export const metadata = { title: 'Log in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { next } = await searchParams;
  // Only a same-site path is honoured. An absolute URL here would make the login
  // page an open redirect, which is how a phishing link gets a real domain.
  return <AuthForm mode="login" action={loginAction} next={safeNext(next) ?? undefined} />;
}
