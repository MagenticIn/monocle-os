/* Environment. Bun loads .env from the workspace root automatically; this file
   is only here so a missing DATABASE_URL fails at boot with something a person
   can act on, rather than at the first query. */

function required(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`\n  Missing ${name}.\n  Copy dashboard-builder/.env.example to .env and fill it in.\n`);
    process.exit(1);
  }
  return v;
}

export const env = {
  DATABASE_URL: required('DATABASE_URL'),
  PORT: Number(process.env.PORT || 8787),
  WEB_ORIGIN: process.env.WEB_ORIGIN || 'http://localhost:5173',

  // Optional. The snapshot export is the only thing that reads these, and it
  // reports itself as unavailable rather than failing when they are absent.
  s3: process.env.AWS_ACCESS_KEY_ID
    ? {
        endpoint: process.env.AWS_ENDPOINT_URL_S3 || '',
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
        region: process.env.AWS_REGION || 'us-east-2',
        bucket: process.env.S3_BUCKET || 'dashboard-snapshots',
      }
    : null,
};
