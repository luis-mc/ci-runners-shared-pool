// The route of Help (LOOK129). The shell's route table (`App.tsx`) places it as `{helpRoutes}`.
import { Loading, Page, PageHeader } from '@crsp/ui';
import { Suspense } from 'react';
import { Route } from 'react-router-dom';
import { later } from '../lazy';

// Help is not a first screen: its pictures load with the page, so the first JavaScript stays within its budget (R6.12).
const HelpScreen = later(() => import('./Help').then((m) => m.HelpScreen), {
  loading: 'Loading the page',
});

export const helpRoutes = (
  <>
    <Route
      path="help/*"
      element={
        <Suspense
          fallback={
            <Page>
              <PageHeader title="Help" />
              <Loading what="Loading Help" />
            </Page>
          }
        >
          <HelpScreen />
        </Suspense>
      }
    />
  </>
);
