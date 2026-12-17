// The route of Doctor (LOOK129). The shell's route table (`App.tsx`) places it as `{doctorRoutes}`.
import { Route } from 'react-router-dom';
import { later } from '../lazy';

const DoctorScreen = later(() => import('./Doctor').then((m) => m.DoctorScreen), {
  heading: 'Doctor',
});

export const doctorRoutes = (
  <>
    <Route path="doctor" element={<DoctorScreen />} />
  </>
);
