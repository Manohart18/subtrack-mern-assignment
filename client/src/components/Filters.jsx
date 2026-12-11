import { CATEGORIES, STATUSES } from '../constants.js';
import { capitalize } from '../utils/format.js';

export default function Filters({ filters, onChange }) {
  const handleChange = (event) => onChange({ ...filters, [event.target.name]: event.target.value });

  return (
    <div className="filters">
      <input
        type="search"
        name="search"
        placeholder="Search by name"
        aria-label="Search by name"
        value={filters.search}
        onChange={handleChange}
      />
      <select name="category" aria-label="Filter by category" value={filters.category} onChange={handleChange}>
        <option value="">All categories</option>
        {CATEGORIES.map((category) => (
          <option key={category}>{category}</option>
        ))}
      </select>
      <select name="status" aria-label="Filter by status" value={filters.status} onChange={handleChange}>
        <option value="">All statuses</option>
        {STATUSES.map((status) => (
          <option key={status} value={status}>
            {capitalize(status)}
          </option>
        ))}
      </select>
      <select name="sort" aria-label="Sort by" value={filters.sort} onChange={handleChange}>
        <option value="">Sort by next renewal</option>
        <option value="cost">Sort by monthly cost</option>
        <option value="name">Sort by name</option>
      </select>
    </div>
  );
}
