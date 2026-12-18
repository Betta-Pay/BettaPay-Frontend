import React from 'react';
import { render, screen } from '@testing-library/react';
import { CardGridSkeleton } from '../CardGridSkeleton';
import { DashboardSkeleton } from '../DashboardSkeleton';
import { TableSkeleton } from '../TableSkeleton';

describe('Shared skeleton presets', () => {
  describe('CardGridSkeleton', () => {
    it('renders the requested number of cards with responsive grid breakpoints', () => {
      const { container } = render(<CardGridSkeleton cards={4} />);

      const status = screen.getByRole('status', { name: /loading card data/i });
      expect(status).toHaveAttribute('aria-busy', 'true');
      expect(status).toHaveClass('grid-cols-1', 'sm:grid-cols-2', 'lg:grid-cols-3');

      const cards = container.querySelectorAll('.rounded-xl.border.border-border.bg-card');
      expect(cards).toHaveLength(4);
    });

    it('merges custom column and className overrides cleanly', () => {
      render(<CardGridSkeleton columns={2} className="lg:grid-cols-4" />);
      const status = screen.getByRole('status', { name: /loading card data/i });
      expect(status).toHaveClass('grid-cols-1', 'sm:grid-cols-2', 'lg:grid-cols-4');
    });
  });

  describe('DashboardSkeleton', () => {
    it('renders accessible status container with structured KPI and 7-col grid cards', () => {
      const { container } = render(<DashboardSkeleton />);

      const status = screen.getByRole('status', { name: /loading dashboard/i });
      expect(status).toHaveAttribute('aria-busy', 'true');

      const kpiGrid = container.querySelector('.grid-cols-2.lg\\:grid-cols-4');
      expect(kpiGrid).not.toBeNull();
      expect(kpiGrid?.children).toHaveLength(4);

      const sevenColRows = container.querySelectorAll('.lg\\:grid-cols-7');
      expect(sevenColRows).toHaveLength(2);
      sevenColRows.forEach((row) => {
        expect(row.children).toHaveLength(2);
      });
    });
  });

  describe('TableSkeleton', () => {
    it('renders header and requested rows/columns with responsive cell classes', () => {
      const { container } = render(<TableSkeleton rows={5} columns={6} />);

      const status = screen.getByRole('status', { name: /loading table data/i });
      expect(status).toHaveAttribute('aria-busy', 'true');
      expect(status).toHaveClass('rounded-xl', 'border', 'border-border', 'bg-card');

      const header = container.querySelector('.h-11');
      expect(header).not.toBeNull();
      expect(header?.children).toHaveLength(6);

      const bodyRows = container.querySelectorAll('.min-h-\\[48px\\]');
      expect(bodyRows).toHaveLength(5);
      bodyRows.forEach((row) => {
        expect(row.children).toHaveLength(6);
      });
    });

    it('omits the header when showHeader is false', () => {
      const { container } = render(<TableSkeleton rows={3} columns={4} showHeader={false} />);

      expect(container.querySelector('.h-11')).toBeNull();
      expect(container.querySelectorAll('.min-h-\\[48px\\]')).toHaveLength(3);
    });
  });
});
