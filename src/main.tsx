import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import './ui/styles.css';
import { startTheme } from './ui/theme';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

startTheme();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
