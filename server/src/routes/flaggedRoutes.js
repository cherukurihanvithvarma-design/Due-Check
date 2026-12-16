import { Router } from 'express';
import * as controller from '../controllers/flaggedController.js';
import { validateId } from '../middleware/validateId.js';

const router = Router();
router.param('id', validateId);

router.route('/').get(controller.listFlagged).post(controller.createFlagged);
router.delete('/:id', controller.deleteFlagged);

export default router;
