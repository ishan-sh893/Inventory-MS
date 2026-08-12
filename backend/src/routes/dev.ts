import express from 'express';
import { getDevToken } from '../controllers/devController';

const router = express.Router();

router.get('/token', getDevToken);

export default router;
