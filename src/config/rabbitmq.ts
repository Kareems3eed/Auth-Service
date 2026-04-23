import amqp from 'amqplib';
import { env } from './env';

let connection: any;
let channel: any;

const EXCHANGE_NAME = 'auth.events';
const MAX_RETRIES = 5;
let retryCount = 0;

/**
 * @description Connects to RabbitMQ with exponential backoff reconnection logic
 * ! Alert: Non-fatal on startup to allow HTTP service to run
 */
export const connectRabbitMQ = async (): Promise<void> => {
  try {
    connection = await amqp.connect(env.RABBITMQ_URL);
    channel = await connection.createChannel();

    await channel.assertExchange(EXCHANGE_NAME, 'topic', { durable: true });

    console.log('🚀 RabbitMQ connected successfully');
    retryCount = 0;

    connection.on('error', (err: any) => {
      console.error('❌ RabbitMQ connection error:', err.message);
      handleReconnect();
    });

    connection.on('close', () => {
      console.warn('⚠️ RabbitMQ connection closed');
      handleReconnect();
    });
  } catch (error: any) {
    const errorMsg = error.errors ? error.errors.map((e: any) => e.message).join(', ') : error.message;
    console.warn(`⚠️ RabbitMQ connection failed: ${errorMsg || error}`);
    handleReconnect();
  }
};


const handleReconnect = () => {
  if (retryCount < MAX_RETRIES) {
    retryCount++;
    const delay = Math.pow(2, retryCount) * 1000;
    console.log(`🔄 Retrying RabbitMQ connection in ${delay / 1000}s (Attempt ${retryCount}/${MAX_RETRIES})...`);
    setTimeout(connectRabbitMQ, delay);
  } else {
    console.warn('⚠️ Max RabbitMQ reconnection retries reached. Event publishing is disabled.');
    retryCount = 0;
  }
};

/**
 * @description Publishes an event to RabbitMQ (fire-and-forget)
 * @param {string} routingKey - The routing key for the event
 * @param {any} payload - The message payload
 */
export const publishEvent = (routingKey: string, payload: any): void => {
  try {
    if (!channel) {
      console.warn('⚠️ Cannot publish event: RabbitMQ channel not initialized');
      return;
    }

    const message = JSON.stringify(payload);
    channel.publish(EXCHANGE_NAME, routingKey, Buffer.from(message));
    console.log(`📡 Published event [${routingKey}]:`, message);
  } catch (error) {
    console.error(`❌ Failed to publish event [${routingKey}]:`, error);
  }
};
