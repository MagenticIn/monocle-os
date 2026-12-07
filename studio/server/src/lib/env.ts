function required(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`\n  Missing ${name}.\n  Copy studio/.env.example to .env and fill it in.\n`);
    process.exit(1);
  }
  return v;
}

export const env = {
  DATABASE_URL: required('DATABASE_URL'),
  PORT: Number(process.env.PORT || 8788),
  WEB_ORIGIN: process.env.WEB_ORIGIN || 'http://localhost:5174',
};
