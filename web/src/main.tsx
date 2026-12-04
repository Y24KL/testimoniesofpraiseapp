import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './index.css';
import { referralHashFromLocation } from './referral';

// Invitation links are path-based (/r/{code}) but the app routes by hash: switch before the first render.
const inviteHash = referralHashFromLocation(window.location.pathname, window.location.search);
if (inviteHash) window.history.replaceState(null, '', `/${inviteHash}`);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
