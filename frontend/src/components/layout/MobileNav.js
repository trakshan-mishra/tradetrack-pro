import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutGrid, ChartNoAxesCombined, Compass, Sparkles, Settings } from 'lucide-react';

const destinations = [
  ['/dashboard', LayoutGrid, 'Home'],
  ['/discover', Compass, 'Discover'],
  ['/markets', ChartNoAxesCombined, 'Markets'],
  ['/ai-chat', Sparkles, 'AI chat'],
  ['/settings', Settings, 'Settings'],
];

export default function MobileNav() {
  const { pathname } = useLocation();
  return (
    <nav className="mobile-dock lg:hidden" aria-label="Main navigation">
      {destinations.map(([path, Icon, label]) => {
        const active = pathname === path || pathname.startsWith(path + '/') ||
          (pathname === '/demo' && path === '/dashboard');
        return (
          <Link key={path} to={pathname === '/demo' && active ? '/demo' : path}
            aria-current={active ? 'page' : undefined}>
            <Icon size={21} strokeWidth={active ? 2.3 : 1.8} />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
