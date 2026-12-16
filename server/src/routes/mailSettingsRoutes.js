import { Router } from 'express';
import * as controller from '../controllers/mailSettingsController.js';

const router = Router();

router.route('/keywords').get(controller.getKeywords).put(controller.saveKeywords);
router.route('/scan-logs').get(controller.listScanLogs).post(controller.createScanLog);

export default router;
