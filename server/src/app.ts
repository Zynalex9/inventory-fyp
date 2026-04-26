import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/auth.routes';
import departmentRoutes from './routes/department.routes';
import categoryNestedRoutes from './routes/category.routes';
import categoryRoutes from './routes/category.standalone.routes';
import buildingRoutes from './routes/location.routes';
import itemRoutes from './routes/item.routes';
import requestRoutes from './routes/request.routes';
import userRoutes from './routes/user.routes';

const app = express();

app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());
app.use(morgan('dev'));

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
app.use('/api', limiter);

app.use('/api/auth', authRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/departments/:departmentId/categories', categoryNestedRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/buildings', buildingRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/users', userRoutes);

app.use(errorHandler);

export default app;
