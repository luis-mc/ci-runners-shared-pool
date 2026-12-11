// Mission Control's own small instrument (CRSP509, ported from the approved prototype): the segmented numerals, drawn by
// the Telemetry picture. LOOK261 deleted the frame-only parts (rail clock, caution, logo) with the Mission frame (D442).

// D477: `Seg` moved to the shared `components/Seg` (the frame's status line draws it); this keeps the picture's import path.
export { Seg } from '../../components/Seg';
