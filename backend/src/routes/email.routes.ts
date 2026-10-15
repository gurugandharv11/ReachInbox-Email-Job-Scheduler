import { Router } from 'express';
import multer from 'multer';
import {
  scheduleEmailHandler,
  parseCsvHandler,
  getScheduledEmailsHandler,
  getSentEmailsHandler,
  searchEmailsHandler,
  getEmailByIdHandler,
  getStatsHandler,
  getSendersHandler,
} from '../controllers/email.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();
const upload = multer({ limits: { fileSize: 10 * 1024 * 1024 } }); // 10MB limit

// All email routes protected by authMiddleware (which has demo fallback in dev)
router.use(authMiddleware);

router.post('/schedule', upload.single('file'), scheduleEmailHandler);
router.post('/parse-csv', upload.single('file'), parseCsvHandler);
router.get('/scheduled', getScheduledEmailsHandler);
router.get('/sent', getSentEmailsHandler);
router.get('/search', searchEmailsHandler);
router.get('/stats', getStatsHandler);
router.get('/senders', getSendersHandler);
router.get('/:id', getEmailByIdHandler);

export default router;
