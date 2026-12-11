import mongoose from 'mongoose';
import HttpError from '../utils/HttpError.js';

// Used with router.param, so it runs for every route that contains :id.
function validateObjectId(req, res, next, id) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return next(new HttpError(400, 'Invalid subscription id'));
  }
  next();
}

export default validateObjectId;
