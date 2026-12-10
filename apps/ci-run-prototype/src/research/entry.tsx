// LOOK272: the Research section of the Review app, its own small entry (the Prototype is the Themes as CSS console and
// loads a different stylesheet, so `main.tsx` of Themes as CSS imports this file only on a /research address). The
// Research area is drawn with @crsp/ui shared parts in the Radar look and has its own shell, outside any crsp frame.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import {
  KeyHintsProvider,
  LayoutProvider,
  Tabs,
  applyLookRoot,
  resolveLook,
} from '@crsp/ui';
import '@crsp/ui/ui.css';
import '@crsp/ui/radar-font.css';
import '@crsp/ui/mission-font.css';
import './research.css';
import { ResearchShell } from './research';

const look = resolveLook({ layout: 'radar', mode: 'dark' });
applyLookRoot(look, document.documentElement);
document.documentElement.setAttribute('data-theme-name', look.themeId);

function ReviewBar() {
  return (
    <div className="rs-switch">
      <span className="rs-switch__name">Review app</span>
      <Tabs
        label="Review app areas"
        tabs={[
          { id: 'prototype', label: 'Prototype' },
          { id: 'research', label: 'Research' },
        ]}
        current="research"
        onChange={(id) => {
          // The Prototype is another stylesheet world: a full page load, never a route of this page.
          if (id === 'prototype') window.location.assign('/');
        }}
      />
    </div>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('#root is missing');
createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <LayoutProvider layout={look.layout}>
        <KeyHintsProvider>
          <ReviewBar />
          <ResearchShell />
        </KeyHintsProvider>
      </LayoutProvider>
    </BrowserRouter>
  </StrictMode>,
);
