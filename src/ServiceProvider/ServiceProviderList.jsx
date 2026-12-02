import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { Box, Container, Grid, Typography, CircularProgress } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import EngineeringIcon from '@mui/icons-material/Engineering';
import Filter from './Filter';
import CustomCard from './CustomCard';
import { API_BASE_URL } from '../config';
import '../features/kaamsetu.css';

const ServiceProviderList = () => {
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('rating');
  const navigate = useNavigate();

  useEffect(() => {
    const storedUsername = localStorage.getItem('u_username') || 'demo_user';
    const fetchTables = async () => {
      try {
        setLoading(true);
        const res = await axios.get(
          `${API_BASE_URL}/serviceproviderprofile?username=${encodeURIComponent(storedUsername)}`
        );
        setTables(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        setError(err);
      } finally {
        setLoading(false);
      }
    };
    fetchTables();
  }, []);

  const filteredTables = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return tables
      .filter((t) => {
        const hay = `${t.firstName || ''} ${t.lastName || ''} ${t.JobTitle || ''} ${t.Description || ''}`.toLowerCase();
        const matchesSearch = !q || hay.includes(q);
        const matchesCategory = categoryFilter === 'all' || hay.includes(categoryFilter.toLowerCase());
        return matchesSearch && matchesCategory;
      })
      .sort((a, b) => {
        if (sortBy === 'jobs') return (b.completedJobs || 0) - (a.completedJobs || 0);
        return (b.rating || 4.8) - (a.rating || 4.8);
      });
  }, [tables, searchTerm, categoryFilter, sortBy]);

  const handleTableSelect = (username) => {
    navigate(`/booking/${username}`);
  };

  return (
    <Box sx={{ backgroundColor: '#E6F0FF', color: '#0F1B4C', minHeight: '100vh', py: 3.5 }}>
      <Container maxWidth="lg">
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 3 }}>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="ks-pill-choice active"
              style={{ padding: '7px 18px', fontSize: 13 }}
              onClick={() => navigate('/assistant')}
            >
              <ArrowBackIcon fontSize="small" />
              <AutoAwesomeIcon fontSize="small" /> Back to AI Assistant
            </button>
            <button
              type="button"
              className="ks-pill-choice"
              style={{ padding: '7px 18px', fontSize: 13 }}
              onClick={() => navigate('/Servicedashboard')}
            >
              <EngineeringIcon fontSize="small" /> Fixer Portal
            </button>
          </Box>
          <span className="kaamsetu-badge-certified">
            Verified Cooperative Specialists ({filteredTables.length})
          </span>
        </Box>

        {loading ? (
          <Box sx={{ py: 8, textAlign: 'center' }}>
            <CircularProgress sx={{ color: '#0F1B4C' }} />
          </Box>
        ) : error ? (
          <Box className="ks-outline-panel" sx={{ p: 4, textAlign: 'center' }}>
            <Typography variant="body1" color="#b71c1c" fontWeight={600}>
              Could not load fixers: {error.message}
            </Typography>
          </Box>
        ) : (
          <Grid container spacing={3}>
            <Grid item xs={12} md={4}>
              <Filter
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                categoryFilter={categoryFilter}
                onCategoryChange={setCategoryFilter}
                sortBy={sortBy}
                onSortChange={setSortBy}
                onReset={() => {
                  setSearchTerm('');
                  setCategoryFilter('all');
                  setSortBy('rating');
                }}
              />
            </Grid>
            <Grid item xs={12} md={8}>
              {filteredTables.length === 0 ? (
                <Box className="ks-outline-panel" sx={{ p: 4, textAlign: 'center' }}>
                  <Typography variant="subtitle1" fontWeight={700} color="#0F1B4C">
                    No matching fixers found
                  </Typography>
                  <Typography variant="body2" color="#17275F">
                    Try clearing a filter pill or describe your issue in Voice AI for automatic dispatch.
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.2 }}>
                  {filteredTables.map((table, index) => (
                    <CustomCard
                      key={table.username || index}
                      table={table}
                      handleTableSelect={handleTableSelect}
                    />
                  ))}
                </Box>
              )}
            </Grid>
          </Grid>
        )}
      </Container>
    </Box>
  );
};

export default ServiceProviderList;
