import React from 'react';
import { render, screen } from '@testing-library/react';
import { Dashboard } from './Dashboard';
import * as api from '../lib/api';

jest.mock('../lib/api', () => ({
  getDashboardStats: jest.fn(),
}));

jest.mock('recharts', () => ({
  ResponsiveContainer: ({ children }) => <div>{children}</div>,
  LineChart: ({ children }) => <div>{children}</div>,
  Line: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  BarChart: ({ children }) => <div>{children}</div>,
  Bar: () => null,
  Legend: () => null,
  PieChart: ({ children }) => <div>{children}</div>,
  Pie: ({ children }) => <div>{children}</div>,
  Cell: () => null,
  Label: () => null,
}));

describe('Dashboard', () => {
  it('shows skeleton placeholders while loading', () => {
    api.getDashboardStats.mockReturnValue(new Promise(() => {}));

    const { container } = render(<Dashboard />);
    const pulseElements = container.querySelectorAll('.animate-pulse');
    expect(pulseElements.length).toBeGreaterThan(0);
    expect(screen.getByText('Overview')).toBeInTheDocument();
  });
});
