import app from './app';
import { env } from './shared/config/env';
import logger from './shared/utils/logger';

app.listen(env.PORT, () => {
  logger.info(`🚀 Server running on http://localhost:${env.PORT}`);
  logger.info(`📚 Swagger docs at http://localhost:${env.PORT}/api/docs`);
});
