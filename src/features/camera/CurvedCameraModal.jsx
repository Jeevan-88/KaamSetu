import React, { useEffect, useRef, useState } from 'react';
import { Box, Typography, CircularProgress } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import '../kaamsetu.css';

/**
 * Centered curved-edge live camera capture viewfinder inspired by mobile voice/vision assistants,
 * styled cleanly in KaamSetu #0F1B4C / #E6F0FF tokens with automatic gallery upload fallback.
 */
const CurvedCameraModal = ({ open, title = 'Point Camera at Issue or Step', onCapture, onClose }) => {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const [cameraError, setCameraError] = useState('');
  const [capturing, setCapturing] = useState(false);
  const [flashActive, setFlashActive] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);

  useEffect(() => {
    let active = true;
    const stopStream = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };

    if (!open) {
      stopStream();
      setCapturing(false);
      setCameraReady(false);
      setCameraError('');
      return () => {};
    }

    const startCamera = async () => {
      setCameraError('');
      setCameraReady(false);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Live webcam unavailable in this browser. Upload a photo instead.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraReady(true);
        }
      } catch (err) {
        if (!active) return;
        setCameraError('Camera access paused or unavailable — select a photo from device below.');
      }
    };

    startCamera();
    return () => {
      active = false;
      stopStream();
    };
  }, [open]);

  const stopTracksNow = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const handleShutterClick = () => {
    if (!videoRef.current || !cameraReady || capturing) {
      if (fileInputRef.current) fileInputRef.current.click();
      return;
    }
    setCapturing(true);
    setFlashActive(true);
    setTimeout(() => setFlashActive(false), 180);

    try {
      const video = videoRef.current;
      const vw = video.videoWidth || 640;
      const vh = video.videoHeight || 480;
      const scale = Math.min(1, 960 / vw);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(vw * scale);
      canvas.height = Math.round(vh * scale);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);

      stopTracksNow();
      setTimeout(() => {
        setCapturing(false);
        onCapture(dataUrl);
      }, 420);
    } catch {
      setCapturing(false);
      setCameraError('Could not capture frame. Try uploading an image instead.');
    }
  };

  const handleGalleryFile = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    e.target.value = '';
    setCapturing(true);
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = reader.result;
      const img = new Image();
      img.onload = () => {
        try {
          const maxW = 1024;
          const scale = Math.min(1, maxW / (img.width || maxW));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round((img.width || maxW) * scale);
          canvas.height = Math.round((img.height || maxW) * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const scaled = canvas.toDataURL('image/jpeg', 0.85);
          stopTracksNow();
          setTimeout(() => {
            setCapturing(false);
            onCapture(scaled);
          }, 260);
        } catch {
          stopTracksNow();
          setCapturing(false);
          onCapture(rawUrl);
        }
      };
      img.onerror = () => {
        stopTracksNow();
        setCapturing(false);
        onCapture(rawUrl);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  if (!open) return null;

  return (
    <Box className="ks-camera-overlay" role="dialog" aria-modal="true" aria-label="Live Camera Capture">
      <Box className="ks-camera-frame">
        {/* Top bar */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5, px: 0.5 }}>
          <button
            type="button"
            className="ks-camera-icon-pill"
            onClick={() => {
              stopTracksNow();
              onClose();
            }}
            title="Close Camera"
          >
            <ArrowBackIosNewIcon sx={{ fontSize: 16 }} />
          </button>
          <Box sx={{ backgroundColor: 'rgba(255,255,255,0.14)', px: 2, py: 0.6, borderRadius: 999 }}>
            <Typography variant="caption" sx={{ color: '#fff', fontWeight: 600 }}>
              {title}
            </Typography>
          </Box>
          <button
            type="button"
            className="ks-camera-icon-pill"
            onClick={() => fileInputRef.current && fileInputRef.current.click()}
            title="Upload photo from device"
          >
            <UploadFileIcon sx={{ fontSize: 18 }} />
          </button>
        </Box>

        {/* Centered curved live camera window */}
        <Box className="ks-camera-viewport">
          {flashActive && <Box className="ks-camera-flash" />}

          {!cameraError ? (
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          ) : (
            <Box sx={{ p: 4, textAlign: 'center', color: '#E6F0FF' }}>
              <Typography variant="body2" sx={{ mb: 2 }}>
                {cameraError}
              </Typography>
              <button
                type="button"
                className="ks-pill-choice active"
                onClick={() => fileInputRef.current && fileInputRef.current.click()}
              >
                <UploadFileIcon fontSize="small" /> Choose Image File
              </button>
            </Box>
          )}

          {capturing && (
            <Box className="ks-camera-wait-pill">
              <CircularProgress size={16} sx={{ color: '#0F1B4C' }} />
              <span>Please wait...</span>
            </Box>
          )}

          {/* Bottom controls: live camera shutter + obvious Browse Gallery / Computer upload */}
          <Box
            className="ks-camera-controls"
            sx={{ flexDirection: 'column', alignItems: 'center', gap: 1.2, px: 2 }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2.5 }}>
              <button
                type="button"
                className="ks-camera-shutter"
                onClick={handleShutterClick}
                disabled={capturing}
                aria-label="Capture photo"
                title="Capture live camera photo"
              >
                <span className="ks-camera-shutter-inner" />
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current && fileInputRef.current.click()}
                disabled={capturing}
                style={{
                  borderRadius: 999,
                  border: '1.5px solid rgba(255,255,255,0.6)',
                  background: 'rgba(15, 27, 76, 0.78)',
                  color: '#E6F0FF',
                  padding: '9px 16px',
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <UploadFileIcon sx={{ fontSize: 16 }} />
                Browse Gallery / Computer
              </button>
            </Box>
          </Box>
        </Box>

        <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={handleGalleryFile} />
      </Box>
    </Box>
  );
};

export default CurvedCameraModal;
