import { Router } from 'express';
import { googleLogin, demoLogin, getMe } from '../controllers/auth.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();

router.post('/google', googleLogin);
router.post('/demo', demoLogin);
router.get('/me', authMiddleware, getMe);

export default router;
