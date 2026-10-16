import { Router } from 'express';
import { googleLogin, emailPasswordLogin, demoLogin, getMe } from '../controllers/auth.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();

router.post('/google', googleLogin);
router.post('/login', emailPasswordLogin);
router.post('/demo', demoLogin);
router.get('/me', authMiddleware, getMe);

export default router;
