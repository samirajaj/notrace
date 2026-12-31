import { useState } from 'react';
import { initial } from './SearchFilters';

export function useArchiveFilters() {
  const [query, setQuery] = useState('');
  const [options, edit] = useState(initial);
  const [filters, expand] = useState(false);
  const hasFilters = Boolean(
    options.source ||
      options.favorites ||
      options.from ||
      options.range !== 'anytime' ||
      options.sender ||
      options.content ||
      options.sort !== 'newest',
  );
  const filtered = !!query || hasFilters;
  const reset = () => {
    setQuery('');
    edit(initial);
  };

  return {
    query,
    setQuery,
    options,
    edit,
    filters,
    expand,
    hasFilters,
    filtered,
    reset,
  };
}
