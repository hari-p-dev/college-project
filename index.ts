import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import superAdminRoutes from './routes/super-admin';
import adminRoutes from './routes/admin';
import studentRoutes from './routes/student';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Basic route
app.get('/', (req, res) => {
  res.json({
    message: 'Learn2Drive Academy API',
    status: 'running',
    version: '1.0.0'
  });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Super Admin routes
app.use('/api/super-admin', superAdminRoutes);

// Admin routes
app.use('/api/admin', adminRoutes);

// Student routes
app.use('/api/student', studentRoutes);

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📡 API endpoints:`);
  console.log(`\n   Super Admin:`);
  console.log(`   - POST /api/super-admin/login`);
  console.log(`   - GET  /api/super-admin/schools`);
  console.log(`   - GET  /api/super-admin/stats`);
  console.log(`   - POST /api/super-admin/schools/:id/approve`);
  console.log(`   - POST /api/super-admin/schools/:id/reject`);
  console.log(`\n   Admin:`);
  console.log(`   - POST /api/admin/register`);
  console.log(`   - POST /api/admin/login`);
  console.log(`   - GET  /api/admin/profile`);
  console.log(`\n   Student:`);
  console.log(`   - POST /api/student/register`);
  console.log(`   - POST /api/student/login`);
  console.log(`   - GET  /api/student/profile`);
});
