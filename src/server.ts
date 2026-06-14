import { loadEnvFile } from './db/env.js';
import app from './app.js';

loadEnvFile();

export default app;

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => {
    console.log(`career-query listening on http://localhost:${port}`);
  });
}
