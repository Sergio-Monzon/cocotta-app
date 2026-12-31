import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ArrivalHeard } from '../../../../src/shared/ui/screen/arrival-heard';

const heard = () => screen.getByRole('status').textContent;

function renderArrival(says?: string) {
  const page = (text?: string) => (
    <>
      <h1 tabIndex={-1}>Title</h1>
      <ArrivalHeard arrived {...(text !== undefined && { says: text })} />
    </>
  );
  const { rerender } = render(page(says));
  return {
    say: (text: string) => {
      rerender(page(text));
    },
  };
}

// The screens that wait for something test it with their own titles. Here, what a step of a recipe asks for.
describe('ArrivalHeard', () => {
  it('says the title of the page', () => {
    renderArrival();

    expect(heard()).toBe('Title');
  });

  it('says another text instead, and the new one each time that it changes', () => {
    const { say } = renderArrival('Step 1. Stir.');
    expect(heard()).toBe('Step 1. Stir.');

    say('Step 2. Serve.');
    expect(heard()).toBe('Step 2. Serve.');
  });

  it('says nothing while the title has the focus, so that the same text is heard again later', () => {
    const { say } = renderArrival('Step 2. Serve.');

    screen.getByRole('heading').focus();
    say('Step 1. Stir.');
    expect(heard()).toBe('');

    screen.getByRole('heading').blur();
    say('Step 2. Serve.');
    expect(heard()).toBe('Step 2. Serve.');
  });
});
