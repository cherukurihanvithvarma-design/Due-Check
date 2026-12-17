import { Router } from 'express';
import * as controller from '../controllers/mailController.js';
import { validateId } from '../middleware/validateId.js';

const router = Router();
router.param('id', validateId);
router.param('itemId', validateId);

router.post('/analyse', controller.analyseMail);
router.post('/ingest', controller.ingestMail);
router.get('/insights', controller.insights);
router.post('/unread', controller.syncUnread);
router.post('/opened', controller.markOpened);
router.route('/').get(controller.listMails).post(controller.createMail);
router.route('/:id').get(controller.getMail).patch(controller.updateMail).delete(controller.deleteMail);
router.put('/:id/seen', controller.markSeen);
router.post('/:id/checklist', controller.addChecklistItem);
router.patch('/:id/checklist/:itemId', controller.updateChecklistItem);

export default router;
