import React from 'react';
import { Box, Typography } from '@mui/material';
import '../features/kaamsetu.css';

const CATEGORIES = [
  { key: 'all', label: 'All Fixers' },
  { key: 'plumb', label: 'Plumber' },
  { key: 'electr', label: 'Electrician' },
  { key: 'applianc', label: 'AC & Appliance' },
  { key: 'carpent', label: 'Carpenter' },
  { key: 'mobile', label: 'Mobile & Tech' },
];

const SORT_OPTIONS = [
  { key: 'rating', label: 'Top Rated' },
  { key: 'jobs', label: 'Most Jobs' },
];

const Filter = ({
  searchTerm = '',
  onSearchChange,
  categoryFilter = 'all',
  onCategoryChange,
  sortBy = 'rating',
  onSortChange,
  onReset,
}) => {
  return (
    <Box className="ks-outline-panel" sx={{ p: 2.8 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Typography variant="h6" fontWeight={700} color="#0F1B4C">
          Find Verified Fixers
        </Typography>
        {onReset && (
          <button type="button" className="kaamsetu-chip" onClick={onReset}>
            Reset
          </button>
        )}
      </Box>

      <input
        type="text"
        placeholder="Search trade, name, or skill..."
        className="ks-oval-input"
        style={{ marginBottom: 18 }}
        value={searchTerm}
        onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
      />

      <Typography variant="caption" fontWeight={700} color="#0F1B4C" display="block" sx={{ mb: 1 }}>
        Trade Specialty
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.8, mb: 2.2 }}>
        {CATEGORIES.map((c) => (
          <button
            key={c.key}
            type="button"
            className={`ks-pill-choice ${categoryFilter === c.key ? 'active' : ''}`}
            style={{ padding: '6px 14px', fontSize: 12.5 }}
            onClick={() => onCategoryChange && onCategoryChange(c.key)}
          >
            {c.label}
          </button>
        ))}
      </Box>

      <Typography variant="caption" fontWeight={700} color="#0F1B4C" display="block" sx={{ mb: 1 }}>
        Sort By
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.8 }}>
        {SORT_OPTIONS.map((s) => (
          <button
            key={s.key}
            type="button"
            className={`ks-pill-choice ${sortBy === s.key ? 'active' : ''}`}
            style={{ padding: '6px 14px', fontSize: 12.5 }}
            onClick={() => onSortChange && onSortChange(s.key)}
          >
            {s.label}
          </button>
        ))}
      </Box>
    </Box>
  );
};

export default Filter;
