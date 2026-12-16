import { Router } from 'express';
import * as controller from '../controllers/watchController.js';
import { validateId } from '../middleware/validateId.js';

const router = Router();
router.param('id', validateId);

router.route('/').get(controller.listWatches).post(controller.createWatch);
router.delete('/:id', controller.deleteWatch);

export default router;
