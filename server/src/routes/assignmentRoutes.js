import { Router } from 'express';
import * as controller from '../controllers/assignmentController.js';
import { validateId } from '../middleware/validateId.js';

const router = Router();
router.param('id', validateId);
router.param('itemId', validateId);

router.post('/parse', controller.parseAssignmentEmail);
router.route('/').get(controller.listAssignments).post(controller.createAssignment);
router
  .route('/:id')
  .get(controller.getAssignment)
  .patch(controller.updateAssignment)
  .delete(controller.deleteAssignment);
router.post('/:id/checklist', controller.addChecklistItem);
router.patch('/:id/checklist/:itemId', controller.updateChecklistItem);

export default router;
