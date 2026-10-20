import { notFound } from 'next/navigation';
import { SignupRoleSchema } from '@luxora/contracts';
import { AuthForm } from '../../../components/auth-form';
export default async function SignupRolePage({ params }: { params: Promise<{ role: string }> }) {
  const result = SignupRoleSchema.safeParse((await params).role);
  if (!result.success) notFound();
  return <AuthForm role={result.data} />;
}
