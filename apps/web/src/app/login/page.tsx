import { AuthForm } from '../../components/auth-form';
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthForm
      initialError={
        params.error === 'oauth_failed'
          ? 'We couldn’t sign you in with Google. Please try again. If you already have an account, use the same way you signed in before.'
          : ''
      }
    />
  );
}
