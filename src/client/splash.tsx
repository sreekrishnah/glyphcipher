import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Play } from './play';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Play />
  </StrictMode>
);
