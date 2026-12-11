import 'dotenv/config';
import app from './app.js';
import { connectDatabase } from './config/db.js';

const port = process.env.PORT || 5000;

connectDatabase(process.env.MONGODB_URI)
  .then(() => {
    app.listen(port, () => console.log(`API running on http://localhost:${port}`));
  })
  .catch((error) => {
    console.error(`Could not start the server: ${error.message}`);
    process.exit(1);
  });
