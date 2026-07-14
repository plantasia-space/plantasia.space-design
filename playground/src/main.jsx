import { createRoot } from 'react-dom/client';
// app.css pulls Tailwind + the package source CSS directly: edits to
// ../src/** hot-reload here.
import './app.css';
import { App } from './App.jsx';

// Dark is the platform default; set before first paint so there's no flash.
document.documentElement.classList.add('dark');

createRoot(document.getElementById('root')).render(<App />);
