import cors from 'cors';
import express from 'express';
import subscriptionRoutes from './routes/subscriptionRoutes.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

// Kept separate from server.js so tests can use the app without opening a port.
const app = express();

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/subscriptions', subscriptionRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
