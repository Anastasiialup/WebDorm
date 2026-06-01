const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('./dist/app.module');
const { EmailService } = require('./dist/notification/email.service');

async function bootstrap() {
  console.log('Starting Nest context...');
  const app = await NestFactory.createApplicationContext(AppModule);
  console.log('Context loaded.');
  const emailService = app.get(EmailService);
  console.log('Sending broadcast...');
  await emailService.broadcastAnnouncement('Test from Nest Context', 'Test Content', null, null);
  console.log('Done!');
  await app.close();
}
bootstrap().catch(console.error);
