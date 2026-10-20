export function hostedTarget(env) {
  const ref = env.RELEASE_SUPABASE_PROJECT_REF;
  if (env.APP_ENV !== 'prod' || !/^[a-z0-9]{20}$/.test(ref ?? '')) {
    throw new Error('Require APP_ENV=prod and the intended RELEASE_SUPABASE_PROJECT_REF.');
  }
  let url;
  try {
    url = new URL(env.DATABASE_URL);
  } catch {
    throw new Error('Require a valid DATABASE_URL.');
  }
  const direct = url.hostname === `db.${ref}.supabase.co` && url.username === 'postgres';
  const session =
    /^aws-[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname) &&
    url.username === `postgres.${ref}`;
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    (!direct && !session) ||
    (url.port && url.port !== '5432') ||
    url.pathname !== '/postgres' ||
    !url.password ||
    url.hash ||
    [...url.searchParams.keys()].some((key) => key !== 'sslmode') ||
    (url.searchParams.has('sslmode') && url.searchParams.get('sslmode') !== 'verify-full')
  ) {
    throw new Error(
      'Target must match the intended Supabase project, database postgres, port 5432, and verified TLS.',
    );
  }
  url.search = '';
  return { ref, connectionString: url.toString() };
}
