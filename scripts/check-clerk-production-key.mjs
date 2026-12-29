const variableName = 'VITE_CLERK_PUBLISHABLE_KEY';
const publishableKey = process.env[variableName];

if (!publishableKey) {
  console.error(`Firebase deployment blocked: ${variableName} is missing. Set the production Clerk publishable key in the build environment.`);
  process.exit(1);
}

if (!publishableKey.startsWith('pk_live_')) {
  console.error(`Firebase deployment blocked: ${variableName} must be a production Clerk key. The value was not logged.`);
  process.exit(1);
}

console.log('Clerk production publishable-key check passed.');
