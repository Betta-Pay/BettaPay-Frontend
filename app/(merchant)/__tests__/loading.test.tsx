import React from 'react';
import { render } from '@testing-library/react';
import MerchantLoading from '../loading';

describe('MerchantLoading', () => {
  it('renders both lg:grid-cols-7 sections with two cards and no stray duplicate skeletons', () => {
    const { container } = render(<MerchantLoading />);

    const sevenColGrids = container.querySelectorAll('.lg\\:grid-cols-7');
    expect(sevenColGrids).toHaveLength(2);

    sevenColGrids.forEach((grid) => {
      expect(grid.children).toHaveLength(2);
    });

    expect(container.querySelector('.h-\\[340px\\]')).toBeNull();
  });

  it('matches the responsive KPI stat grid layout', () => {
    const { container } = render(<MerchantLoading />);

    const kpiGrid = container.querySelector('.grid-cols-2.lg\\:grid-cols-4');
    expect(kpiGrid).not.toBeNull();
    expect(kpiGrid?.children).toHaveLength(4);
  });
});
