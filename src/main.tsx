import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {installTauriDesktopBridge} from './utils/tauriBridge';

installTauriDesktopBridge();

createRoot(document.getElementById('root')!).render(<App />);
