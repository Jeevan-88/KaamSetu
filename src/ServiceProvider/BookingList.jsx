import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Box, Typography } from '@mui/material';
import EventNoteIcon from '@mui/icons-material/EventNote';
import PhoneIcon from '@mui/icons-material/Phone';
import { API_BASE_URL } from '../config';
import '../features/kaamsetu.css';

const BookingList = ({ usernameOverride }) => {
  const storedUsername = usernameOverride || localStorage.getItem('username') || 'demo_fixer';
  const [bookings, setBookings] = useState([]);

  useEffect(() => {
    axios
      .get(`${API_BASE_URL}/bookings?username=${storedUsername}`)
      .then((response) => {
        const formattedBookings = (response.data || []).map((booking) => ({
          ...booking,
          booking_date: booking.booking_date
            ? new Date(booking.booking_date).toLocaleDateString()
            : 'Scheduled',
        }));
        setBookings(formattedBookings);
      })
      .catch((error) => {
        console.error('Error fetching booking data:', error);
      });
  }, [storedUsername]);

  if (bookings.length === 0) {
    return (
      <Box className="ks-outline-panel" sx={{ p: 4, textAlign: 'center' }}>
        <Typography variant="subtitle1" fontWeight={700} color="#0F1B4C" sx={{ mb: 0.5 }}>
          No scheduled appointments yet
        </Typography>
        <Typography variant="body2" color="#17275F">
          Accepted customer requests and scheduled visits will appear here cleanly.
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.8 }}>
      {bookings.map((booking, idx) => (
        <Box key={`${booking.u_username}-${idx}`} className="ks-outline-panel" sx={{ p: 2.4 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1 }}>
            <span className="kaamsetu-badge-certified">
              <EventNoteIcon sx={{ fontSize: 14 }} /> {booking.booking_date} · {booking.booking_time}
            </span>
            <span className="kaamsetu-chip" style={{ cursor: 'default' }}>
              <PhoneIcon sx={{ fontSize: 13, verticalAlign: 'text-bottom', mr: 0.5 }} />
              {booking.contactnumber}
            </span>
          </Box>
          <Typography variant="subtitle1" fontWeight={700} color="#0F1B4C" sx={{ mb: 0.4 }}>
            Customer: {booking.u_username}
          </Typography>
          <Box className="ks-outline-subpanel" sx={{ p: 1.4 }}>
            <Typography variant="body2" color="#0F1B4C">
              {booking.message}
            </Typography>
          </Box>
        </Box>
      ))}
    </Box>
  );
};

export default BookingList;
