const MAX_YEARS_AHEAD = 5;

// YYYY-MM-DD, the same format as a date input, so the two can be compared as text.
function latestRenewalDate(now) {
  const date = new Date(Date.UTC(now.getUTCFullYear() + MAX_YEARS_AHEAD, now.getUTCMonth(), now.getUTCDate()));
  return date.toISOString().slice(0, 10);
}

// Gives instant feedback in the form. The server validates again before saving.
// savedDate is the date already stored when editing; leaving it unchanged is always allowed.
export function validateSubscription(values, savedDate, now = new Date()) {
  const errors = {};
  const name = values.name.trim();

  if (!name) errors.name = 'Name is required';
  else if (name.length > 60) errors.name = 'Name must be 60 characters or fewer';

  if (values.cost === '') errors.cost = 'Cost is required';
  else if (!(Number(values.cost) > 0)) errors.cost = 'Cost must be greater than 0';

  if (!values.nextRenewal) errors.nextRenewal = 'Next renewal date is required';
  else if (values.nextRenewal !== savedDate && values.nextRenewal > latestRenewalDate(now)) {
    errors.nextRenewal = 'Next renewal date must be within the next 5 years';
  }

  return errors;
}
