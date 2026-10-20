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
          ? 'External sign-in could not be completed. Please try again.'
          : ''
      }
    />
  );
}
