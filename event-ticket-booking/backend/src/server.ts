import { createApp } from './app';
import { createDb } from './db';

const app = createApp(createDb(), {
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  adminSecret: process.env.ADMIN_SECRET,
});
const port = Number(process.env.PORT) || 4000;
app.listen(port, () => console.log(`API listening on http://localhost:${port}`));
