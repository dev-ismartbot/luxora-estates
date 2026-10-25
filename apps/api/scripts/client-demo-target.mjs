import { hostedTarget } from './hosted-target.mjs';

export function clientDemoArguments(args) {
  const modes = ['validate-package', 'preflight', 'prepare-locations', 'import'];
  const positional = args.filter((arg) => !arg.startsWith('--'));
  const settings = args.filter((arg) => arg.startsWith('--settings-file='));
  if (
    positional.length > 1 ||
    !modes.includes(positional[0] ?? 'preflight') ||
    settings.length > 1 ||
    args.filter((arg) => arg === '--current-env').length > 1 ||
    args.some(
      (arg) =>
        arg.startsWith('--') && arg !== '--current-env' && !arg.startsWith('--settings-file='),
    )
  )
    throw new Error(
      'Choose validate-package, preflight, prepare-locations or import with supported options.',
    );
  const currentEnv = args.includes('--current-env');
  const settingsFile = settings[0]?.slice('--settings-file='.length);
  if (settingsFile !== undefined && (!currentEnv || !/^\.env\.[A-Za-z0-9.-]+$/.test(settingsFile)))
    throw new Error('Use a private .env filename with explicit --current-env.');
  return {
    mode: positional[0] ?? 'preflight',
    currentEnv,
    settingsFile: settingsFile ?? (currentEnv ? '.env.local' : '.env.demo.local'),
  };
}

export function clientDemoTarget(env, mode, currentEnv = false) {
  if (!['preflight', 'prepare-locations', 'import'].includes(mode))
    throw new Error('Invalid hosted operation.');
  if (mode === 'prepare-locations' && !currentEnv)
    throw new Error('prepare-locations requires explicit --current-env.');
  let target;
  if (currentEnv) {
    if (env.APP_ENV !== 'local' || env.NODE_ENV !== 'development')
      throw new Error('Current-env import requires the local development environment.');
    let ref;
    try {
      ref = new URL(env.SUPABASE_URL).hostname.match(/^([a-z0-9]{20})\.supabase\.co$/)?.[1];
    } catch {
      throw new Error('SUPABASE_URL must identify the intended current project.');
    }
    if (!ref) throw new Error('SUPABASE_URL must identify the intended current project.');
    target = hostedTarget({ ...env, APP_ENV: 'prod', RELEASE_SUPABASE_PROJECT_REF: ref });
    if (env.CLIENT_DEMO_CURRENT_PROJECT_REF !== ref)
      throw new Error('CLIENT_DEMO_CURRENT_PROJECT_REF must match the target project.');
  } else {
    target = hostedTarget(env);
    if (env.NODE_ENV !== 'production' || env.MEDIA_STORAGE_DRIVER !== 'supabase')
      throw new Error('Hosted demo import requires production mode and Supabase storage.');
    if (env.CLIENT_DEMO_ISOLATED !== 'true' || env.CLIENT_DEMO_TARGET_PROJECT_REF !== target.ref)
      throw new Error('Explicitly confirm the isolated demo project reference.');
    if (
      !/^[a-z0-9]{20}$/.test(env.CLIENT_DEMO_PRODUCTION_PROJECT_REF ?? '') ||
      env.CLIENT_DEMO_PRODUCTION_PROJECT_REF === target.ref
    )
      throw new Error('Use a demo project different from the configured production project.');
  }
  if (env.SUPABASE_URL?.replace(/\/$/, '') !== `https://${target.ref}.supabase.co`)
    throw new Error('SUPABASE_URL must match the selected project origin.');
  if (!env.SUPABASE_SERVICE_ROLE_KEY)
    throw new Error('The private environment must include SUPABASE_SERVICE_ROLE_KEY.');
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(env.SUPABASE_MEDIA_BUCKET ?? ''))
    throw new Error('Set SUPABASE_MEDIA_BUCKET to the existing private bucket.');
  if (mode !== 'preflight') {
    if (env.RELEASE_BACKUP_CONFIRMED !== target.ref)
      throw new Error('Verify backup/recovery readiness and confirm the target project reference.');
    const operation = currentEnv
      ? mode === 'import'
        ? 'client-demo-current'
        : 'client-demo-locations'
      : 'client-demo';
    if (env.RELEASE_CONFIRM !== `${operation}:${target.ref}`)
      throw new Error('RELEASE_CONFIRM must match the exact operation and target project.');
  }
  return target;
}
