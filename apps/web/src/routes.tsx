import { lazy, Suspense } from 'react';

import HomePage from './pages/HomePage.tsx';

import type { RouteProps } from 'react-router-dom';

const Gallery = lazy(() => import('./pages/gallery/Gallery.tsx'));

const routers: RouteProps[] = [
  {
    path: '/glass',
    element: (
      <Suspense fallback={<div className="chat-canvas min-h-screen" />}>
        <Gallery />
      </Suspense>
    ),
  },
  {
    path: '/',
    element: <HomePage />,
  },
  {
    path: '*',
    element: <HomePage />,
  },
];

export default routers;
