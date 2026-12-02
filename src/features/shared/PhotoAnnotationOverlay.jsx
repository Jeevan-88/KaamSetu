import React from 'react';
import { Box, Typography } from '@mui/material';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import '../kaamsetu.css';

const PhotoAnnotationOverlay = ({
  imageSrc,
  annotations = [],
  onRetakeOrUpload,
  maxWidth = 380,
  compact = false,
}) => {
  if (!imageSrc) return null;
  const safeAnnotations = Array.isArray(annotations)
    ? annotations.filter((a) => a && Number.isFinite(Number(a.xPct)) && Number.isFinite(Number(a.yPct)))
    : [];

  return (
    <Box
      sx={{
        width: '100%',
        maxWidth,
        mx: 'auto',
        borderRadius: '16px',
        border: '1.5px solid #0F1B4C',
        backgroundColor: '#FFFFFF',
        overflow: 'hidden',
        boxShadow: '0 8px 24px rgba(15, 27, 76, 0.1)',
      }}
    >
      <Box sx={{ position: 'relative', width: '100%', backgroundColor: '#0B1437', lineHeight: 0 }}>
        <img
          src={imageSrc}
          alt="Device inspection preview"
          style={{
            width: '100%',
            maxHeight: compact ? 210 : 300,
            objectFit: 'contain',
            display: 'block',
          }}
        />

        {safeAnnotations.length > 0 && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
            }}
          >
            {safeAnnotations.map((ann, idx) => {
              const cx = Math.max(8, Math.min(92, Number(ann.xPct)));
              const cy = Math.max(8, Math.min(92, Number(ann.yPct)));
              const r = Math.max(5, Math.min(24, Number(ann.rPct) || 10));
              return (
                <g key={ann.id || idx}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r + 2.2}
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="0.9"
                    strokeDasharray="2.5 1.5"
                    className="ks-target-pulse"
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill="rgba(6, 137, 255, 0.16)"
                    stroke="#FFFFFF"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={1.1}
                    fill="#38BDF8"
                  />
                </g>
              );
            })}
          </svg>
        )}

        {safeAnnotations.map((ann, idx) => {
          const left = Math.max(12, Math.min(88, Number(ann.xPct)));
          const topPct = Number(ann.yPct) > 76 ? Number(ann.yPct) - 18 : Number(ann.yPct) + 12;
          const clampedTop = Math.max(8, Math.min(88, topPct));
          return (
            <Box
              key={`lbl-${ann.id || idx}`}
              sx={{
                position: 'absolute',
                left: `${left}%`,
                top: `${clampedTop}%`,
                transform: 'translate(-50%, -50%)',
                backgroundColor: '#0F1B4C',
                color: '#FFFFFF',
                border: '1.5px solid #60A5FA',
                borderRadius: '999px',
                px: 1.1,
                py: 0.35,
                fontSize: 11,
                fontWeight: 700,
                lineHeight: 1.2,
                whiteSpace: 'nowrap',
                maxWidth: '88%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.35)',
                pointerEvents: 'none',
              }}
            >
              {idx + 1}. {ann.label}
            </Box>
          );
        })}
      </Box>

      {(safeAnnotations.length > 0 || onRetakeOrUpload) && (
        <Box sx={{ p: 1.25, backgroundColor: '#F5FAFE', display: 'flex', flexDirection: 'column', gap: 0.8 }}>
          {safeAnnotations.map((ann, idx) => (
            <Typography key={`hint-${ann.id || idx}`} variant="caption" sx={{ color: '#0F1B4C', fontWeight: 600 }}>
              <strong>#{idx + 1} {ann.label}:</strong> {ann.actionHint || 'Inspect highlighted area carefully'}
            </Typography>
          ))}
          {onRetakeOrUpload && (
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="kaamsetu-chip"
                onClick={onRetakeOrUpload}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11 }}
              >
                <PhotoCameraIcon sx={{ fontSize: 14 }} />
                Change / Upload Another Photo
              </button>
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
};

export default PhotoAnnotationOverlay;
