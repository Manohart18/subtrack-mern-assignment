import express from 'express';
import * as controller from '../controllers/subscriptionController.js';
import validateObjectId from '../middleware/validateObjectId.js';

const router = express.Router();
router.param('id', validateObjectId);

// /summary must be declared before /:id, otherwise "summary" is treated as an id.
router.get('/summary', controller.getSummary);

router.route('/').get(controller.listSubscriptions).post(controller.createSubscription);

router
  .route('/:id')
  .get(controller.getSubscription)
  .patch(controller.updateSubscription)
  .delete(controller.deleteSubscription);

router.post('/:id/renew', controller.renewSubscription);

export default router;
