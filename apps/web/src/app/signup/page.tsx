import Link from 'next/link';
export default function SignupPage() {
  return (
    <main className="auth-panel">
      <p className="auth-eyebrow">Luxora Estates</p>
      <h1>How will you use Luxora?</h1>
      <p>Choose the account that fits you.</p>
      <div className="role-options">
        <Link href="/signup/individual">
          <h2>Individual</h2>
          <p>Explore properties and save your shortlist.</p>
        </Link>
        <Link href="/signup/builder">
          <h2>Builder</h2>
          <p>Share your properties with buyers.</p>
        </Link>
      </div>
      <p>
        Already registered? <Link href="/login">Sign in</Link>
      </p>
    </main>
  );
}
