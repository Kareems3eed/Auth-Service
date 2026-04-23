import app from './app';
import { env } from './config/env';
import { connectDatabase } from './config/database';
import { connectRabbitMQ } from './config/rabbitmq';

/**
 * @description Main Entry Point for Auth Service
 * ! Alert: Startup sequence is critical
 */
const startServer = async () => {
  try {
    // 1. Database Connection
    await connectDatabase();

    // 2. Message Broker Connection (non-blocking — server starts regardless)
    connectRabbitMQ().catch((err) => {
      console.warn('⚠️ RabbitMQ unavailable at startup. Event publishing will be disabled until reconnected.', err?.message);
    });

    // 3. Start Listening
    const port = parseInt(env.PORT, 10);
    app.listen(port, () => {
      console.log(`
      --------------------------------------------------
      🛡️ Auth Service started successfully
      🚀 Port: ${port}
      📚 Docs: http://localhost:${port}/api/auth/docs
      📦 Environment: ${process.env.NODE_ENV || 'development'}
      --------------------------------------------------
      `);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
