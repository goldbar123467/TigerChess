// Entry point: build the app (composition) and render it (ui).
// SPDX-License-Identifier: GPL-3.0-or-later
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserApp } from './composition/container';
import { App } from './ui/App';

const root = document.getElementById('root');
if (!root) throw new Error('No #root element');

void createBrowserApp().then(({ services }) => {
  createRoot(root).render(
    <StrictMode>
      <App services={services} />
    </StrictMode>,
  );
});
