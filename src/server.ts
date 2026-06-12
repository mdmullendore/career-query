import { loadEnvFile } from './db/env.js';
import app from './app.js';

loadEnvFile();

const port = Number(process.env.PORT) || 3000;

app.listen(port, () => {
  console.log(`career-query listening on http://localhost:${port}`);
});
