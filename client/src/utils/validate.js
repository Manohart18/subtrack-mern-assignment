// Gives instant feedback in the form. The server validates again before saving.
export function validateSubscription(values) {
  const errors = {};
  const name = values.name.trim();

  if (!name) errors.name = 'Name is required';
  else if (name.length > 60) errors.name = 'Name must be 60 characters or fewer';

  if (values.cost === '') errors.cost = 'Cost is required';
  else if (!(Number(values.cost) > 0)) errors.cost = 'Cost must be greater than 0';

  if (!values.nextRenewal) errors.nextRenewal = 'Next renewal date is required';

  return errors;
}
