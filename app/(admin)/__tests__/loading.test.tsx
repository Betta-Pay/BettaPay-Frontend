import React from 'react';
import { render } from '@testing-library/react';
import AdminLoading from '../loading';

describe('AdminLoading', () => {
  it('prefixes chart and health card column spans with md: inside md:grid-cols-7', () => {
    const { container } = render(<AdminLoading />);

    const grid = container.querySelector('.md\\:grid-cols-7');
    expect(grid).not.toBeNull();
    expect(grid?.children).toHaveLength(2);

    const children = Array.from(grid?.children ?? []);
    expect(children[0]).toHaveClass('md:col-span-4');
    expect(children[1]).toHaveClass('md:col-span-3');

    const allClassTokens = Array.from(container.querySelectorAll('[class]')).flatMap(
      (el) => el.className.split(/\s+/)
    );
    expect(allClassTokens).not.toContain('col-span-4');
    expect(allClassTokens).not.toContain('col-span-3');
  });
});
