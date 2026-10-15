import { Router } from 'express';
import {
  connectSlack,
  disconnectSlack,
  testSlack,
  getSlackStatus,
} from '../controllers/slack.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();

router.use(authMiddleware);

router.post('/connect', connectSlack);
router.post('/disconnect', disconnectSlack);
router.post('/test', testSlack);
router.get('/status', getSlackStatus);

export default router;
