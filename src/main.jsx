import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { setExplainProvider } from './api/interactions.js'
import { askGemini } from './api/gemini.js'
import { applyTextSize } from './utils/textSize.js'
import { startAutosave } from './utils/autosave.js'

// Bring back saved data first (see utils/autosave.js), but never keep the app waiting on it.
await Promise.race([startAutosave(), new Promise(done => setTimeout(done, 4000))]);

applyTextSize();

// Set up the plain language explanation provider for interaction check
setExplainProvider((prompt) => askGemini(prompt));

const root = createRoot(document.getElementById('root'));
root.render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>,
);

// Remove initial loader
const initialLoader = document.getElementById('initial-loader');
if (initialLoader) {
  initialLoader.remove();
}

