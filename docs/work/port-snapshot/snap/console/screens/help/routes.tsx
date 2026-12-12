// The routes of Help (LOOK129; CRSP740: `/help` opens the first topic, `/help/<topic>` opens one). The shell's route table (`App.tsx`) places it as `{helpRoutes}`.
import { Loading, Page, PageHeader } from '@snap/ui';
import { Suspense } from 'react';
import { Route } from 'react-router-dom';
import { later } from '../lazy';
import { HELP_WORDS } from './helpWords';

// Help is not a first screen: its topics load with the page, so the first JavaScript stays within its budget (R6.12).
const HelpScreen = later(() => import('./Help').then((m) => m.HelpScreen), {
  loading: HELP_WORDS.loadingPage,
});

const help = (
  <Suspense
    fallback={
      <Page>
        <PageHeader title={HELP_WORDS.title} />
        <Loading what={HELP_WORDS.loadingHelp} />
      </Page>
    }
  >
    <HelpScreen />
  </Suspense>
);

export const helpRoutes = (
  <>
    <Route path="help" element={help} />
    <Route path="help/:topic" element={help} />
  </>
);
