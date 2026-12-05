import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { AppProvider } from './store/AppContext';
import './styles.css';
import { loadRuntimeConfig } from './config';

// Runtime JSON must be loaded before the adapter singleton is constructed.
void loadRuntimeConfig().then(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode><AppProvider><App /></AppProvider></React.StrictMode>,
  );
});
