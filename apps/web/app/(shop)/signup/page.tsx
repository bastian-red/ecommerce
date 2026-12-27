import { AuthForm } from '@/components/auth-form';
import { signupAction } from '@/app/auth-actions';

export const metadata = { title: 'Create an account' };

export default function SignupPage() {
  return <AuthForm mode="signup" action={signupAction} />;
}
