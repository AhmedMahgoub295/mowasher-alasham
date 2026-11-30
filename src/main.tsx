import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { Bg3D } from './bg3d';
import './style.css';

createRoot(document.getElementById('root')!).render(<><Bg3D /><App /></>);
