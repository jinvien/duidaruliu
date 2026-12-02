import HomePage from './pages/HomePage.tsx';
import GlassPlayground from './pages/GlassPlayground.tsx';

import type { RouteProps } from 'react-router-dom';

const routers: RouteProps[] = [
  {
    path: '/glass',
    element: <GlassPlayground />,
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
